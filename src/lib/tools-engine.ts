// Pure TypeScript functional engine for all 4 real DocForge AI tools
// Works 100% client-side with zero mandatory API cost!

// ============================================================================
// TOOL 1: ATS CV & RESUME SCORER
// ============================================================================
const STOP_WORDS = new Set([
  // English common words
  "the", "and", "for", "with", "that", "this", "from", "have", "will", "your", "you",
  "are", "was", "were", "been", "being", "into", "about", "more", "than", "also",
  "their", "there", "what", "when", "where", "which", "while", "should", "would",
  "could", "must", "can", "able", "work", "working", "team", "experience", "strong",
  "good", "skills", "skill", "role", "job", "company", "looking", "years", "year",
  "including", "such", "other", "using", "used", "across", "within", "through", "our",
  "all", "any", "both", "each", "not", "but", "who", "how", "why", "out", "new",
  // Vietnamese common words
  "của", "và", "các", "cho", "với", "trong", "được", "những", "nhiều", "người",
  "việc", "làm", "công", "tại", "theo", "trên", "dưới", "hoặc", "như", "khi",
  "này", "đó", "một", "hai", "năng", "kinh", "nghiệm", "yêu", "cầu", "ứng", "viên",
  "biết", "thành", "thạo", "khả", "tốt", "cao", "cần", "phải", "có", "không",
  "về", "đến", "từ", "để", "sau", "trước", "cùng", "nhằm", "gồm", "bao",
]);

function trimEdgePunct(token: string): string {
  let start = 0;
  let end = token.length;
  while (start < end && (token[start] === "." || token[start] === "-")) start++;
  while (end > start && (token[end - 1] === "." || token[end - 1] === "-")) end--;
  return token.slice(start, end);
}

function tokenizeKeywords(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}+#.\-\s]/gu, " ")
    .split(/\s+/)
    .map(trimEdgePunct)
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t) && !/^\d+$/.test(t));
}

export interface AtsAnalysisResult {
  score: number;
  keywordMatchPct: number;
  matchedKeywords: string[];
  missingKeywords: string[];
  totalMissingCount: number;
  metricsCount: number;
  actionVerbsCount: number;
  hasEmail: boolean;
  hasPhone: boolean;
  wordCount: number;
  suggestions: string[];
  proLockedExtras: boolean;
}

const MAX_TEXT_CHARS = 80_000;
const MAX_CSV_CHARS = 500_000;
const MAX_CSV_ROWS = 10_000;
const MAX_NOTES_LINES = 2_000;

function normalizeUnicode(text: unknown): string {
  return String(text ?? "").normalize("NFC");
}

const ACTION_VERBS_REGEX =
  /(?<![\p{L}\p{N}])(built|engineered|automated|automating|designed|architected|reduced|reducing|increased|increasing|improved|improving|led|launched|delivered|optimized|optimizing|deployed|developed|streamlined|saved|generated|xây dựng|tối ưu|tự động hóa|thiết kế|triển khai|giảm|tăng|phát triển|quản lý)(?![\p{L}\p{N}])/giu;

// Unicode-safe, strictly linear-time metrics detector: matches %, currency ($50K, 500.000₫, 200.000đ, €20K), plus-suffixed counts (15+ projects), and VN/EN units
const METRICS_REGEX =
  /(?<![\p{L}\p{N}])(?:[$€£]\s?\d{1,12}(?:[.,]\d{1,6}){0,4}(?:\s?[kmb])?|\d{1,12}(?:[.,]\d{1,6}){0,4}\+?\s?(?:%|₫|đ|x|k|m|b|triệu|tỷ|usd|vnđ|vnd|hours|hrs|days|weeks|months|projects|users|clients|giờ|ngày|dự án|khách hàng))(?![\p{L}\p{N}])/giu;

const YEAR_RANGE_REGEX = /^(?:19|20)\d{2}\s*[-–—/.]\s*(?:19|20)\d{2}$/;
const DATE_REGEX = /^\d{1,2}[./-]\d{1,2}[./-](?:19|20)\d{2}$/;

const EMAIL_DETECT_REGEX =
  /(?<![a-z0-9._%+-])[a-z0-9._%+-]{1,64}@(?:[a-z0-9-]{1,63}\.){1,5}[a-z]{2,24}(?![a-z0-9-])/i;

function detectEmailAddress(text: string): boolean {
  return text.includes("@") && EMAIL_DETECT_REGEX.test(text);
}
function detectPhoneNumber(text: string): boolean {
  const candidates = text.match(/(?<!\d)(?:\+?\d[\d\s\-().]{7,18}\d)(?!\d)/g) || [];
  for (const raw of candidates) {
    const trimmed = raw.trim();
    if (YEAR_RANGE_REGEX.test(trimmed) || DATE_REGEX.test(trimmed)) continue;
    const digits = trimmed.replace(/\D/g, "");
    if (digits.length >= 9 && digits.length <= 15) return true;
  }
  return false;
}

export function analyzeCvAgainstJd(
  rawCvText: string,
  rawJdText: string,
  isPro: boolean
): AtsAnalysisResult {
  const cvText = normalizeUnicode(rawCvText).slice(0, MAX_TEXT_CHARS);
  const jdText = normalizeUnicode(rawJdText).slice(0, MAX_TEXT_CHARS);
  const jdTokens = tokenizeKeywords(jdText);
  const cvTokens = new Set(tokenizeKeywords(cvText));
  const cvCompactTokens = new Set(
    Array.from(cvTokens)
      .map((t) => t.replace(/[.\-]/g, ""))
      .filter((t) => t.length >= 3)
  );

  // Count frequency in JD to prioritize key terms
  const freq = new Map<string, number>();
  for (const t of jdTokens) {
    freq.set(t, (freq.get(t) || 0) + 1);
  }
  const rankedJdTerms = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([term]) => term)
    .slice(0, 40);

  const matched: string[] = [];
  const missing: string[] = [];

  for (const term of rankedJdTerms) {
    const compactTerm = term.replace(/[.\-]/g, "");
    if (cvTokens.has(term) || (compactTerm.length >= 3 && cvCompactTokens.has(compactTerm))) {
      matched.push(term);
    } else {
      missing.push(term);
    }
  }

  const keywordMatchPct =
    rankedJdTerms.length > 0
      ? Math.round((matched.length / rankedJdTerms.length) * 100)
      : 0;

  const metricsMatches = cvText.match(METRICS_REGEX) || [];
  const metricsCount = metricsMatches.length;
  const actionVerbsCount = (cvText.match(ACTION_VERBS_REGEX) || []).length;
  const hasEmail = detectEmailAddress(cvText);
  const hasPhone = detectPhoneNumber(cvText);
  const wordCount = cvText.trim().split(/\s+/).filter(Boolean).length;

  // Weighted composite score (0-100); empty CV scores 0
  const keywordPart = keywordMatchPct * 0.62;
  const metricsPart = Math.min(metricsCount, 5) * 3; // max 15
  const verbPart = Math.min(actionVerbsCount, 4) * 1.5; // max 6
  const lengthPart = wordCount === 0 ? 0 : wordCount >= 180 && wordCount <= 950 ? 7 : 3;
  const hygienePart = (hasEmail ? 5 : 0) + (hasPhone ? 5 : 0) + lengthPart;
  const score = wordCount === 0 ? 0 : Math.min(100, Math.round(keywordPart + metricsPart + verbPart + hygienePart));

  const allSuggestions: string[] = [];
  if (missing.length > 0) {
    allSuggestions.push(
      `Add top missing JD keywords naturally in Skills & Experience: ${missing.slice(0, 6).join(", ")}.`
    );
  }
  if (metricsCount < 3) {
    allSuggestions.push(
      `Apply Google XYZ Formula ("Accomplished X as measured by Y, by doing Z"): found only ${metricsCount} numeric metric(s). Aim for 3+ quantified bullets.`
    );
  }
  if (actionVerbsCount < 3) {
    allSuggestions.push(
      `Strengthen bullets with strong action verbs (Built, Automated, Reduced, Optimized) — currently detected ${actionVerbsCount}.`
    );
  }
  if (!hasEmail || !hasPhone) {
    allSuggestions.push("Include a clear plain-text email address and phone number at the top of your resume.");
  }
  if (wordCount < 180) {
    allSuggestions.push(`Resume text is quite short (${wordCount} words). Expand project impact and technical stack.`);
  } else if (wordCount > 950) {
    allSuggestions.push(`Resume text is long (${wordCount} words). Tighten bullets to 1-2 pages for faster screening.`);
  }
  if (isPro && missing.length > 0) {
    allSuggestions.push(
      `Pro XYZ Rewrite Starter: "Automated core workflows using ${missing.slice(0, 3).join(", ")}, cutting manual effort by 35% across weekly team deliverables."`
    );
    allSuggestions.push(
      `Pro ATS Layout Check: Keep single-column headings (Summary, Experience, Projects, Skills, Education) and export as searchable PDF.`
    );
  }

  return {
    score,
    keywordMatchPct,
    matchedKeywords: matched,
    missingKeywords: isPro ? missing : missing.slice(0, 5),
    totalMissingCount: missing.length,
    metricsCount,
    actionVerbsCount,
    hasEmail,
    hasPhone,
    wordCount,
    suggestions: isPro ? allSuggestions : allSuggestions.slice(0, 2),
    proLockedExtras: !isPro && missing.length > 5,
  };
}

// ============================================================================
// TOOL 2: CSV / EXCEL DATA CLEANER (RFC-4180 + Tab-separated Excel paste)
// ============================================================================
export interface CsvCleanOptions {
  deduplicate: boolean;
  trimSpaces: boolean;
  normalizeVnPhone: boolean;
  lowercaseEmails: boolean;
  fixEmailTypos?: boolean;
  titleCaseNames: boolean;
}

export interface CsvCleanResult {
  headers: string[];
  rows: string[][];
  originalRowCount: number;
  cleanedRowCount: number;
  duplicatesRemoved: number;
  phonesFixed: number;
  emailsFixed: number;
  emailTyposFixed: number;
  formulasNeutralized: number;
  truncatedFreeLimit: boolean;
  csvOutputWithBom: string;
}

const COMMON_EMAIL_DOMAIN_TYPOS: Record<string, string> = {
  "gmial.com": "gmail.com",
  "gamil.com": "gmail.com",
  "gnail.com": "gmail.com",
  "gmaill.com": "gmail.com",
  "gmail.con": "gmail.com",
  "gmail.co": "gmail.com",
  "gmail.cm": "gmail.com",
  "yaho.com": "yahoo.com",
  "yahoo.con": "yahoo.com",
  "yahooo.com": "yahoo.com",
  "outlok.com": "outlook.com",
  "outlook.con": "outlook.com",
  "hotmial.com": "hotmail.com",
  "hotmal.com": "hotmail.com",
  "iclod.com": "icloud.com",
};

function fixCommonEmailTypo(lowerEmail: string): { value: string; fixedTypo: boolean } {
  const atIdx = lowerEmail.lastIndexOf("@");
  if (atIdx <= 0) return { value: lowerEmail, fixedTypo: false };
  const domain = lowerEmail.slice(atIdx + 1);
  const replacement = COMMON_EMAIL_DOMAIN_TYPOS[domain];
  if (!replacement) return { value: lowerEmail, fixedTypo: false };
  return { value: `${lowerEmail.slice(0, atIdx + 1)}${replacement}`, fixedTypo: true };
}

// Quote-aware delimiter detector that ignores delimiters & newlines inside RFC-4180 quoted headers
function detectDelimiter(text: string): string {
  const counts: Record<string, number> = { "\t": 0, ",": 0, ";": 0 };
  let inQuotes = false;
  let recordsScanned = 0;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          i++;
        } else {
          inQuotes = false;
        }
      }
      continue;
    }
    if (ch === '"') {
      inQuotes = true;
    } else if (ch === "\t" || ch === "," || ch === ";") {
      counts[ch]++;
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      recordsScanned++;
      const total = counts["\t"] + counts[","] + counts[";"];
      if (total > 0 || recordsScanned >= 3) break;
    }
  }

  // Fallback for malformed unclosed quote in header line
  if (inQuotes && counts["\t"] + counts[","] + counts[";"] === 0) {
    const firstLine = text.split(/\r?\n/).find((l) => l.trim().length > 0) || "";
    counts["\t"] = (firstLine.match(/\t/g) || []).length;
    counts[","] = (firstLine.match(/,/g) || []).length;
    counts[";"] = (firstLine.match(/;/g) || []).length;
  }

  if (counts["\t"] >= counts[","] && counts["\t"] >= counts[";"] && counts["\t"] > 0) return "\t";
  if (counts[";"] > counts[","]) return ";";
  return ",";
}

// RFC-4180 linear-time delimited parser supporting multi-line quoted cells, escaped quotes (""),
// whitespace before quoted fields, and bounded O(N) recovery on malformed unbalanced quotes
function parseDelimitedRows(text: string, delimiter: string, maxRows: number): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let current = "";
  let inQuotes = false;
  let quoteStartIdx = -1;
  let quoteStartRowLen = 0;
  let quoteStartCurrent = "";
  let recoveries = 0;
  const MAX_RECOVERIES = 5;

  const flushRow = () => {
    row.push(current);
    current = "";
    if (row.some((c) => c.trim().length > 0)) {
      rows.push(row);
    }
    row = [];
  };

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"' && current.trim().length === 0) {
      quoteStartIdx = i;
      quoteStartRowLen = row.length;
      quoteStartCurrent = current;
      current = "";
      inQuotes = true;
    } else if (ch === delimiter) {
      row.push(current);
      current = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      flushRow();
      if (rows.length >= maxRows) return rows;
    } else {
      current += ch;
    }

    if (i === text.length - 1 && inQuotes && quoteStartIdx >= 0 && recoveries < MAX_RECOVERIES) {
      recoveries++;
      inQuotes = false;
      row = row.slice(0, quoteStartRowLen);
      current = quoteStartCurrent + '"';
      i = quoteStartIdx;
      quoteStartIdx = -1;
    }
  }

  if (current.length > 0 || row.length > 0) {
    flushRow();
  }
  return rows;
}

const DOT_THOUSANDS_CURRENCY_REGEX = /^\d{1,3}(?:\.\d{3}){2,}$/;

function normalizeVietnamPhone(
  val: string,
  allowBareNineDigit: boolean
): { value: string; changed: boolean } {
  const trimmed = val.trim();
  if (!trimmed || DOT_THOUSANDS_CURRENCY_REGEX.test(trimmed)) {
    return { value: val, changed: false };
  }
  const compact = trimmed.replace(/[\s.\-()]/g, "");
  // Supports +849xxxxxxxx, 849xxxxxxxx, and common VN typo +84 09xxxxxxxx
  const intlMatch = compact.match(/^\+?840?([35789]\d{8}|2\d{9})$/);
  if (intlMatch) {
    const fixed = "0" + intlMatch[1];
    return { value: fixed, changed: fixed !== val };
  }
  if (allowBareNineDigit && /^[35789]\d{8}$/.test(compact)) {
    const fixed = "0" + compact;
    return { value: fixed, changed: true };
  }
  if (/^0[35789]\d{8}$/.test(compact) && compact !== val) {
    return { value: compact, changed: true };
  }
  return { value: val, changed: false };
}

function toTitleCase(val: string): string {
  return val
    .toLowerCase()
    .split(/\s+/)
    .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : ""))
    .join(" ");
}

// OWASP CSV Formula Injection Defense:
// Inspects NFKC-normalized text after stripping leading whitespace, C0/C1 control chars,
// and Unicode format/zero-width/BiDi chars (\p{Cf}) to block bypasses (" =CMD", "\t=1+1",
// "\n+1", "\u200B=CMD", "\u202A+1", "＝CMD"), while preserving pure ASCII negative numbers (-125.50).
function neutralizeFormulaCell(cell: string): { safe: string; neutralized: boolean } {
  if (!cell) return { safe: "", neutralized: false };
  const nfkc = cell.normalize("NFKC");
  const hasLeadingControl = /^[\t\r\n]/.test(cell);
  const stripped = nfkc.replace(/^[\s\u0000-\u001F\u007F-\u009F\p{Cf}]+/u, "");
  if (!hasLeadingControl && /^\s*-\d+(?:\.\d+)?\s*$/.test(cell)) {
    return { safe: cell, neutralized: false };
  }
  if (hasLeadingControl || /^[=+\-@]/.test(stripped)) {
    return { safe: `'${cell}`, neutralized: true };
  }
  return { safe: cell, neutralized: false };
}

function escapeCsvCell(cell: string): string {
  const { safe } = neutralizeFormulaCell(cell);
  if (/[",\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function cleanCsvData(
  rawInput: string,
  options: CsvCleanOptions,
  isPro: boolean
): CsvCleanResult {
  const normalized = normalizeUnicode(rawInput)
    .replace(/^\uFEFF/, "")
    .slice(0, MAX_CSV_CHARS);

  if (normalized.trim().length === 0) {
    return {
      headers: [],
      rows: [],
      originalRowCount: 0,
      cleanedRowCount: 0,
      duplicatesRemoved: 0,
      phonesFixed: 0,
      emailsFixed: 0,
      emailTyposFixed: 0,
      formulasNeutralized: 0,
      truncatedFreeLimit: false,
      csvOutputWithBom: "",
    };
  }

  const delimiter = detectDelimiter(normalized);
  const parsedRows = parseDelimitedRows(normalized, delimiter, MAX_CSV_ROWS + 1);
  if (parsedRows.length === 0) {
    return {
      headers: [],
      rows: [],
      originalRowCount: 0,
      cleanedRowCount: 0,
      duplicatesRemoved: 0,
      phonesFixed: 0,
      emailsFixed: 0,
      emailTyposFixed: 0,
      formulasNeutralized: 0,
      truncatedFreeLimit: false,
      csvOutputWithBom: "",
    };
  }

  const headers = parsedRows[0].map((h) => h.trim());
  const dataRows = parsedRows.slice(1);
  const originalRowCount = dataRows.length;

  const FREE_ROW_LIMIT = 50;
  const truncatedFreeLimit = !isPro && dataRows.length > FREE_ROW_LIMIT;
  const activeRows = isPro ? dataRows : dataRows.slice(0, FREE_ROW_LIMIT);

  const nameColIndexes = new Set<number>();
  const phoneColIndexes = new Set<number>();
  const nonPhoneColIndexes = new Set<number>();
  headers.forEach((h, idx) => {
    if (/name|tên|họ|khách/i.test(h)) nameColIndexes.add(idx);
    if (/phone|sđt|sdt|điện thoại|dien thoai|tel|mobile|hotline|zalo|contact/i.test(h)) {
      phoneColIndexes.add(idx);
    }
    if (/amount|price|balance|total|revenue|cost|vnd|vnđ|usd|tiền|giá|số lượng|qty|id|zip|postal|tax|mst/i.test(h)) {
      nonPhoneColIndexes.add(idx);
    }
  });

  const seen = new Set<string>();
  const cleanedRows: string[][] = [];
  let duplicatesRemoved = 0;
  let phonesFixed = 0;
  let emailsFixed = 0;
  let emailTyposFixed = 0;
  let formulasNeutralized = headers.filter((h) => neutralizeFormulaCell(h).neutralized).length;

  for (const rawCells of activeRows) {
    let rowPhonesFixed = 0;
    let rowEmailsFixed = 0;
    let rowEmailTyposFixed = 0;
    let rowFormulasNeutralized = 0;

    const cells = headers.map((_, idx) => {
      let cell = rawCells[idx] ?? "";
      if (options.trimSpaces) {
        // Collapse horizontal whitespace only so Windows CRLF / multi-line quoted cells stay intact
        cell = cell.trim().replace(/[ \t]{2,}/g, " ");
      }
      if (
        (options.lowercaseEmails || options.fixEmailTypos !== false) &&
        cell.length <= 254 &&
        cell.includes("@") &&
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cell)
      ) {
        let updated = options.lowercaseEmails ? cell.toLowerCase() : cell;
        if (options.fixEmailTypos !== false) {
          const typoFix = fixCommonEmailTypo(updated.toLowerCase());
          if (typoFix.fixedTypo) {
            rowEmailTyposFixed++;
            updated = typoFix.value;
          }
        }
        if (updated !== cell) rowEmailsFixed++;
        cell = updated;
      }
      const shouldCheckPhone =
        options.normalizeVnPhone &&
        (phoneColIndexes.size > 0
          ? phoneColIndexes.has(idx)
          : !nonPhoneColIndexes.has(idx));
      if (shouldCheckPhone) {
        const ph = normalizeVietnamPhone(cell, phoneColIndexes.has(idx));
        if (ph.changed) rowPhonesFixed++;
        cell = ph.value;
      }
      if (options.titleCaseNames && nameColIndexes.has(idx) && cell.length > 1) {
        cell = toTitleCase(cell);
      }
      const formulaCheck = neutralizeFormulaCell(cell);
      if (formulaCheck.neutralized) {
        rowFormulasNeutralized++;
      }
      return cell;
    });

    if (cells.every((c) => c.trim() === "")) continue;

    const fingerprint = JSON.stringify(cells.map((c) => c.toLowerCase()));
    if (options.deduplicate) {
      if (seen.has(fingerprint)) {
        duplicatesRemoved++;
        continue;
      }
      seen.add(fingerprint);
    }

    phonesFixed += rowPhonesFixed;
    emailsFixed += rowEmailsFixed;
    emailTyposFixed += rowEmailTyposFixed;
    formulasNeutralized += rowFormulasNeutralized;
    cleanedRows.push(cells);
  }

  const csvBody = [
    headers.map(escapeCsvCell).join(","),
    ...cleanedRows.map((r) => r.map(escapeCsvCell).join(",")),
  ].join("\r\n");

  return {
    headers,
    rows: cleanedRows,
    originalRowCount,
    cleanedRowCount: cleanedRows.length,
    duplicatesRemoved,
    phonesFixed,
    emailsFixed,
    emailTyposFixed,
    formulasNeutralized,
    truncatedFreeLimit,
    csvOutputWithBom: `\uFEFF${csvBody}`,
  };
}

// ============================================================================
// TOOL 3: NOTES TO STUDY QUIZ & ANKI FLASHCARD GENERATOR (BASIC + CLOZE)
// ============================================================================
export interface QuizGenOptions {
  deckTag?: string;
}

export interface QuizQuestion {
  id: number;
  prompt: string;
  options: string[];
  answerIndex: number;
  concept: string;
  explanation: string;
  clozeText: string;
  tags: string;
}

export interface QuizGenResult {
  questions: QuizQuestion[];
  totalConceptsDetected: number;
  truncatedFreeLimit: boolean;
  deckTagsNormalized: string;
  clozeTagsNormalized: string;
  ankiCsvWithBom: string;
  ankiClozeCsvWithBom: string;
}

function sanitizeAnkiTags(rawTagInput?: string): string {
  const cleaned = normalizeUnicode(rawTagInput)
    .slice(0, 500)
    .split(/[\s,;]+/)
    .map((t) =>
      t
        .slice(0, 80)
        .replace(/[^\p{L}\p{N}_:\-]/gu, "_")
        .replace(/^[_:\-]+|[_:\-]+$/g, "")
        .slice(0, 40)
    )
    .filter(Boolean);
  const unique = Array.from(new Set(cleaned)).slice(0, 6);
  return unique.length > 0 ? unique.join(" ") : "docforge study_quiz";
}

function sanitizeClozeFragment(text: string): string {
  return text
    .replace(/:{2,}/g, ":")
    .replace(/\{(?=\{)/g, "{ ")
    .replace(/\}(?=\})/g, "} ")
    .trim();
}

function buildAnkiClozeText(term: string, definition: string): string {
  const safeTerm = sanitizeClozeFragment(term);
  const safeDef = sanitizeClozeFragment(definition);
  const paddedTerm = safeTerm.endsWith("}") ? `${safeTerm} ` : safeTerm;
  return `{{c1::${paddedTerm}}}: ${safeDef}`;
}

export function generateStudyQuiz(
  notesText: string,
  isPro: boolean,
  options: QuizGenOptions = {}
): QuizGenResult {
  const safeNotes = normalizeUnicode(notesText).slice(0, MAX_TEXT_CHARS);
  const deckTagsNormalized = sanitizeAnkiTags(options.deckTag);
  const clozeTagsNormalized = deckTagsNormalized.split(" ").includes("cloze")
    ? deckTagsNormalized
    : `${deckTagsNormalized} cloze`;

  const lines = safeNotes
    .split(/\r?\n/)
    .slice(0, MAX_NOTES_LINES)
    // Strip bullet/numbered list prefixes only (preserve numeric concepts like 2FA, 404 Not Found, 3-Way Handshake)
    .map((l) => l.trim().replace(/^(?:[-*•]\s+|\d+[.)]\s+)/, "").trim())
    .filter((l) => l.length >= 12);

  const pairs: Array<{ term: string; definition: string }> = [];

  for (const line of lines) {
    let rawTerm = "";
    let rawDef = "";
    // Pattern 1: "Term: Definition" or "Term – Definition" or "Term — Definition" (allows :: in C++/CSS/Rust terms)
    const colonMatch = line.match(/^(.{2,70}?)(?::|[–—])\s+(.{8,})$/);
    if (colonMatch) {
      rawTerm = colonMatch[1].trim();
      rawDef = colonMatch[2].trim();
    } else {
      const dashMatch = line.match(/^(.{2,60})\s+-\s+(.{8,})$/);
      if (dashMatch) {
        rawTerm = dashMatch[1].trim();
        rawDef = dashMatch[2].trim();
      } else {
        const laMatch = line.match(/^(.{3,50})\s+(?:là|is|means)\s+(.{8,})$/i);
        if (laMatch) {
          rawTerm = laMatch[1].trim();
          rawDef = laMatch[2].trim();
        }
      }
    }
    // Skip empty/punctuation-only terms (e.g. "{{}}") so Cloze {{c1::...}} is never blank
    if (rawTerm && rawDef && /[\p{L}\p{N}]/u.test(rawTerm)) {
      pairs.push({ term: rawTerm, definition: rawDef });
    }
  }

  const FREE_LIMIT = 5;
  const totalConceptsDetected = pairs.length;
  const truncatedFreeLimit = !isPro && pairs.length > FREE_LIMIT;
  const selected = isPro ? pairs : pairs.slice(0, FREE_LIMIT);

  const fallbackDistractors = [
    "A temporary cache value with no direct functional role",
    "An unrelated presentation styling rule only",
    "A deprecated manual override method",
  ];

  const questions: QuizQuestion[] = selected.map((pair, idx) => {
    const otherDefs = Array.from(
      new Set(
        pairs
          .filter((_, i) => i !== idx)
          .map((p) => p.definition)
          .filter((def) => def !== pair.definition)
      )
    ).slice(0, 6);

    const distractors: string[] = [];
    for (let offset = 0; offset < 3; offset++) {
      if (otherDefs.length > offset) {
        distractors.push(otherDefs[(idx + offset) % otherDefs.length]);
      } else {
        distractors.push(fallbackDistractors[offset]);
      }
    }

    const answerIndex = idx % 4;
    const optionsList = [...distractors];
    optionsList.splice(answerIndex, 0, pair.definition);

    return {
      id: idx + 1,
      prompt: `What accurately describes "${pair.term}"?`,
      options: optionsList,
      answerIndex,
      concept: pair.term,
      explanation: `${pair.term}: ${pair.definition}`,
      clozeText: buildAnkiClozeText(pair.term, pair.definition),
      tags: deckTagsNormalized,
    };
  });

  // Basic Anki CSV (UTF-8 BOM + Front,Back,Tags) — OWASP formula-injection safe
  const ankiBasicRows = selected.map(
    (p) => `${escapeCsvCell(p.term)},${escapeCsvCell(p.definition)},${escapeCsvCell(deckTagsNormalized)}`
  );
  const ankiCsvWithBom = `\uFEFFFront,Back,Tags\r\n${ankiBasicRows.join("\r\n")}`;

  // Official Anki 2.1.54+ Cloze CSV with auto-import file headers (#separator, #notetype, #tags column)
  const ankiClozeRows = selected.map((p) => {
    const clozeField = buildAnkiClozeText(p.term, p.definition);
    const extraField = `Concept: ${p.term}`;
    return `${escapeCsvCell(clozeField)},${escapeCsvCell(extraField)},${escapeCsvCell(clozeTagsNormalized)}`;
  });
  const ankiClozeCsvWithBom = [
    "\uFEFF#separator:comma",
    "#html:false",
    "#notetype:Cloze",
    "#tags column:3",
    ...ankiClozeRows,
  ].join("\r\n");

  return {
    questions,
    totalConceptsDetected,
    truncatedFreeLimit,
    deckTagsNormalized,
    clozeTagsNormalized,
    ankiCsvWithBom,
    ankiClozeCsvWithBom,
  };
}

// ============================================================================
// TOOL 4: FREELANCE INVOICE / QUOTATION CALCULATOR
// ============================================================================
export interface InvoiceItem {
  description: string;
  qty: number;
  unitPrice: number;
}

export interface NormalizedInvoiceItem extends InvoiceItem {
  lineTotal: number;
}

const MAX_SAFE_INVOICE_VND = 1e13; // 10 trillion VND — guarantees exact IEEE-754 safe integers even after *100 percentage math

function safePositiveNumber(v: unknown, max = MAX_SAFE_INVOICE_VND): number {
  const n = Number(v);
  if (!Number.isFinite(n) || n < 0) return 0;
  return Math.min(n, max);
}

export function calculateInvoiceTotals(
  items: InvoiceItem[],
  taxPct: number,
  discountPct: number
) {
  const safeTaxPct = safePositiveNumber(taxPct, 100);
  const safeDiscountPct = safePositiveNumber(discountPct, 100);
  const normalizedItems: NormalizedInvoiceItem[] = (Array.isArray(items) ? items : []).map((item) => {
    const qty = safePositiveNumber(item?.qty, 1e6);
    const unitPrice = safePositiveNumber(item?.unitPrice, MAX_SAFE_INVOICE_VND);
    const lineTotal = Math.min(MAX_SAFE_INVOICE_VND, Math.round(qty * unitPrice));
    return {
      description: String(item?.description ?? ""),
      qty,
      unitPrice,
      lineTotal,
    };
  });
  const rawSubtotal = normalizedItems.reduce((sum, item) => sum + item.lineTotal, 0);
  const subtotal = Math.min(MAX_SAFE_INVOICE_VND, Math.round(rawSubtotal));
  const discountAmount = Math.round((subtotal * safeDiscountPct) / 100);
  const taxable = Math.max(0, subtotal - discountAmount);
  const taxAmount = Math.round((taxable * safeTaxPct) / 100);
  const grandTotal = Math.round(taxable + taxAmount);
  return {
    subtotal,
    discountAmount,
    taxAmount,
    grandTotal,
    safeTaxPct,
    safeDiscountPct,
    normalizedItems,
  };
}
