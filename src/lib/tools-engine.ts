// Pure TypeScript functional engine for all 4 real DocForge AI tools
// Works 100% client-side with zero mandatory API cost and strict 4-tier entitlement gating (FREE -> PRO -> KIT -> ALL)

import { hasTierAccess, normalizeTier, type PlanTier } from "./entitlements";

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

export interface AtsSectionAuditItem {
  section: string;
  detected: boolean;
  tip: string;
}

export interface AtsWeakPhraseHit {
  phrase: string;
  replacement: string;
}

export interface AtsAnalysisResult {
  tier: PlanTier;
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
  // KIT+ structural audit & bullet rewrites
  sectionAudit: AtsSectionAuditItem[];
  sectionCoveragePct: number | null;
  weakPhrases: AtsWeakPhraseHit[];
  xyzBulletTemplates: string[];
  markdownReport: string | null;
  // ALL exclusive recruiter pitch & structured JSON export
  recruiterPitch: string | null;
  jsonReport: string | null;
}

export interface AtsBatchJdItem {
  index: number;
  label: string;
  score: number;
  keywordMatchPct: number;
  matchedCount: number;
  missingCount: number;
  topMatched: string[];
  topMissing: string[];
}

export interface AtsBatchJdResult {
  unlocked: boolean;
  tier: PlanTier;
  results: AtsBatchJdItem[];
  bestMatchIndex: number;
  sharedMissingKeywords: string[];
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

const WEAK_PHRASE_PATTERNS: Array<{ pattern: RegExp; phrase: string; replacement: string }> = [
  { pattern: /\bresponsible for\b/i, phrase: "responsible for", replacement: "Led / Owned / Delivered" },
  { pattern: /\bhelped with\b/i, phrase: "helped with", replacement: "Collaborated to ship / Built" },
  { pattern: /\bassisted with\b/i, phrase: "assisted with", replacement: "Implemented / Streamlined" },
  { pattern: /\bworked on\b/i, phrase: "worked on", replacement: "Engineered / Developed" },
  { pattern: /\bduties included\b/i, phrase: "duties included", replacement: "Executed / Achieved" },
  { pattern: /\btasked with\b/i, phrase: "tasked with", replacement: "Architected / Automated" },
  { pattern: /phụ trách/i, phrase: "phụ trách", replacement: "Trực tiếp triển khai / Điều phối" },
  { pattern: /hỗ trợ làm/i, phrase: "hỗ trợ làm", replacement: "Phối hợp xây dựng / Tối ưu hóa" },
  { pattern: /tham gia vào/i, phrase: "tham gia vào", replacement: "Đóng góp triển khai / Phát triển" },
];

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

function runAtsSectionAudit(cvText: string, hasEmail: boolean, hasPhone: boolean): AtsSectionAuditItem[] {
  const lower = cvText.toLowerCase();
  // Prefix allows optional Markdown heading/emphasis/bullet markers (###, ##, **, -, •) and Unicode-safe end boundary
  const H = String.raw`(?:^|\n)\s*(?:[#*_\-•>]+\s*)*`;
  const END = String.raw`(?![\p{L}\p{N}])`;
  return [
    {
      section: "Contact Info",
      detected: hasEmail && hasPhone,
      tip: hasEmail && hasPhone
        ? "Plain-text email and phone detected cleanly."
        : "Add plain-text email and phone directly in the top body (not inside header/footer).",
    },
    {
      section: "Professional Summary",
      detected: new RegExp(
        `${H}(?:professional\\s+|career\\s+)?(?:summary|profile|objective|value\\s+proposition|tóm\\s+tắt|giới\\s+thiệu|mục\\s+tiêu)${END}`,
        "iu"
      ).test(cvText),
      tip: "Include a 2-3 line Summary mirroring the target job title and top 3 hard skills.",
    },
    {
      section: "Skills / Core Stack",
      detected: new RegExp(
        `${H}(?:technical\\s+|core\\s+|key\\s+)?(?:skills|competencies|technologies|tech\\s+stack|kỹ\\s+năng)${END}`,
        "iu"
      ).test(cvText),
      tip: "Group Skills by category (Languages, Tools, Domain) using exact JD keyword spelling.",
    },
    {
      section: "Work Experience",
      detected: new RegExp(
        `${H}(?:work\\s+|professional\\s+|relevant\\s+|selected\\s+)?(?:experience|employment|client\\s+engagements|kinh\\s+nghiệm)${END}`,
        "iu"
      ).test(cvText),
      tip: "Use standard 'Experience' heading with reverse-chronological roles and quantified XYZ bullets.",
    },
    {
      section: "Projects / Portfolio",
      detected:
        new RegExp(
          `${H}(?:selected\\s+|key\\s+|featured\\s+)?(?:projects|portfolio|dự\\s+án)${END}`,
          "iu"
        ).test(cvText) || /github\.com|gitlab\.com|vercel\.app|portfolio\./i.test(lower),
      tip: "Add 1-2 shipped projects with live links or measurable outcomes to prove hands-on impact.",
    },
    {
      section: "Education / Certifications",
      detected:
        new RegExp(
          `${H}(?:education|certifications|học\\s+vấn|chứng\\s+chỉ|đại\\s+học)${END}`,
          "iu"
        ).test(cvText) ||
        /(?<![\p{L}\p{N}])(?:b\.sc|b\.eng|m\.sc|university|gpa|bachelor|master|đại\s+học|cử\s+nhân|kỹ\s+sư)(?![\p{L}\p{N}])/iu.test(
          lower
        ),
      tip: "List degree, institution, graduation year, and relevant certifications cleanly.",
    },
  ];
}

function buildDynamicXyzBullets(missing: string[], matched: string[]): string[] {
  const bullets: string[] = [];
  if (missing.length >= 2) {
    bullets.push(
      `Automated [process/pipeline] using ${missing[0]} and ${missing[1]}, reducing weekly manual effort by [35%] across [N] deliverables.`
    );
  }
  if (missing.length >= 4) {
    bullets.push(
      `Architected and deployed ${missing[2]} workflow integrated with ${missing[3]}, improving turnaround speed from [X hours] to [Y minutes] with zero critical defects.`
    );
  }
  if (missing.length >= 1 && matched.length >= 1) {
    bullets.push(
      `Combined existing ${matched[0]} expertise with ${missing[0]} to deliver [business outcome], generating [quantified % or $ impact] for [team/client].`
    );
  }
  if (bullets.length === 0 && matched.length > 0) {
    bullets.push(
      `Delivered measurable results leveraging ${matched.slice(0, 3).join(", ")}, cutting cycle time by [30%] and maintaining [99.9%] reliability.`
    );
  }
  return bullets.slice(0, 4);
}

export function analyzeCvAgainstJd(
  rawCvText: string,
  rawJdText: string,
  tierOrIsPro: boolean | PlanTier
): AtsAnalysisResult {
  const tier = normalizeTier(tierOrIsPro);
  const isPro = hasTierAccess(tier, "PRO");
  const isKit = hasTierAccess(tier, "KIT");
  const isAll = hasTierAccess(tier, "ALL");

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

  // KIT+ structural audit, weak phrases & tailored XYZ bullet templates
  let sectionAudit: AtsSectionAuditItem[] = [];
  let sectionCoveragePct: number | null = null;
  let weakPhrases: AtsWeakPhraseHit[] = [];
  let xyzBulletTemplates: string[] = [];
  let markdownReport: string | null = null;

  if (isKit && wordCount > 0) {
    sectionAudit = runAtsSectionAudit(cvText, hasEmail, hasPhone);
    const detectedSections = sectionAudit.filter((s) => s.detected).length;
    sectionCoveragePct = Math.round((detectedSections / sectionAudit.length) * 100);
    weakPhrases = WEAK_PHRASE_PATTERNS.filter((w) => w.pattern.test(cvText)).map((w) => ({
      phrase: w.phrase,
      replacement: w.replacement,
    }));
    xyzBulletTemplates = buildDynamicXyzBullets(missing, matched);

    const sectionLines = sectionAudit
      .map((s) => `- [${s.detected ? "x" : " "}] **${s.section}**: ${s.tip}`)
      .join("\n");
    const weakLines =
      weakPhrases.length > 0
        ? weakPhrases.map((w) => `- Replace "${w.phrase}" -> **${w.replacement}**`).join("\n")
        : "- None detected (clean active ownership phrasing).";
    const xyzLines = xyzBulletTemplates.map((b, idx) => `${idx + 1}. ${b}`).join("\n");

    markdownReport = [
      `# DocForge AI — ATS Optimization Action Plan (${tier})`,
      "",
      `- **ATS Match Score:** ${score}/100`,
      `- **JD Keyword Match:** ${keywordMatchPct}% (${matched.length}/${rankedJdTerms.length})`,
      `- **Section Coverage:** ${sectionCoveragePct}% (${detectedSections}/${sectionAudit.length})`,
      `- **Quantified Metrics:** ${metricsCount} | **Strong Action Verbs:** ${actionVerbsCount} | **Word Count:** ${wordCount}`,
      "",
      "## 1. 6-Section Structural ATS Audit",
      sectionLines,
      "",
      "## 2. Keyword Gap Analysis",
      `- **Matched Keywords:** ${matched.length > 0 ? matched.join(", ") : "(none)"}`,
      `- **Missing JD Keywords:** ${missing.length > 0 ? missing.join(", ") : "(none — 100% matched)"}`,
      "",
      "## 3. Weak Passive Phrases to Replace",
      weakLines,
      "",
      "## 4. Tailored Google XYZ Rewrite Starters",
      xyzLines,
      "",
      "## 5. Priority Recommendations",
      ...allSuggestions.map((s) => `- ${s}`),
      "",
    ].join("\n");
  }

  // ALL exclusive recruiter pitch + structured JSON API report
  let recruiterPitch: string | null = null;
  let jsonReport: string | null = null;

  if (isAll && wordCount > 0) {
    const topMatchedStr =
      matched.length > 0 ? matched.slice(0, 4).join(", ") : "core role requirements";
    const metricNote =
      metricsCount > 0
        ? `backed by ${metricsCount} quantified project outcomes`
        : "focused on measurable delivery and clean execution";
    const gapNote =
      missing.length > 0
        ? ` Actively strengthening hands-on depth in ${missing.slice(0, 2).join(" and ")} to ramp up fast in week 1.`
        : " Ready to contribute immediately across the full required stack.";

    recruiterPitch = `Hi Hiring Team — I'm reaching out regarding your role (current ATS alignment: ${score}/100). My hands-on experience directly covers ${topMatchedStr}, ${metricNote}.${gapNote} I'd welcome a brief 15-minute call to walk through live work samples.`;

    jsonReport = JSON.stringify(
      {
        engine: "docforge-ats-v2",
        tier,
        score,
        keywordMatchPct,
        sectionCoveragePct,
        wordCount,
        metricsCount,
        actionVerbsCount,
        hasEmail,
        hasPhone,
        matchedKeywords: matched,
        missingKeywords: missing,
        sectionAudit,
        weakPhrases,
        xyzBulletTemplates,
        suggestions: allSuggestions,
        recruiterPitch,
      },
      null,
      2
    );
  }

  return {
    tier,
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
    proLockedExtras: !isPro && (missing.length > 5 || allSuggestions.length > 2),
    sectionAudit,
    sectionCoveragePct,
    weakPhrases,
    xyzBulletTemplates,
    markdownReport,
    recruiterPitch,
    jsonReport,
  };
}

export function splitBatchJdsInput(raw: string): string[] {
  return normalizeUnicode(raw)
    .split(/\r?\n[ \t]*---+[ \t]*\r?\n/)
    .map((s) => s.trim())
    .filter((s) => s.length >= 10)
    .slice(0, 5);
}

export function analyzeCvBatchJds(
  rawCvText: string,
  rawJds: string[],
  tierOrIsPro: boolean | PlanTier
): AtsBatchJdResult {
  const tier = normalizeTier(tierOrIsPro);
  if (!hasTierAccess(tier, "ALL")) {
    return {
      unlocked: false,
      tier,
      results: [],
      bestMatchIndex: -1,
      sharedMissingKeywords: [],
    };
  }

  const cleanedJds = (Array.isArray(rawJds) ? rawJds : [])
    .map((j) => normalizeUnicode(j).trim())
    .filter((j) => j.length >= 10)
    .slice(0, 5);

  if (cleanedJds.length === 0) {
    return {
      unlocked: true,
      tier,
      results: [],
      bestMatchIndex: -1,
      sharedMissingKeywords: [],
    };
  }

  const missingFreq = new Map<string, number>();
  const results: AtsBatchJdItem[] = cleanedJds.map((jd, index) => {
    const res = analyzeCvAgainstJd(rawCvText, jd, "ALL");
    const firstLine = jd.split(/\r?\n/).find((l) => l.trim().length > 0) || `Job Description #${index + 1}`;
    const label = firstLine.trim().slice(0, 68);
    for (const kw of res.missingKeywords) {
      missingFreq.set(kw, (missingFreq.get(kw) || 0) + 1);
    }
    return {
      index,
      label,
      score: res.score,
      keywordMatchPct: res.keywordMatchPct,
      matchedCount: res.matchedKeywords.length,
      missingCount: res.totalMissingCount,
      topMatched: res.matchedKeywords.slice(0, 5),
      topMissing: res.missingKeywords.slice(0, 5),
    };
  });

  let bestMatchIndex = -1;
  let bestScore = 0;
  for (let i = 0; i < results.length; i++) {
    if (results[i].score > bestScore) {
      bestScore = results[i].score;
      bestMatchIndex = i;
    }
  }

  const minAppearances = results.length >= 2 ? 2 : 1;
  const sharedMissingKeywords = Array.from(missingFreq.entries())
    .filter(([, count]) => count >= minAppearances)
    .sort((a, b) => b[1] - a[1])
    .map(([kw]) => kw)
    .slice(0, 12);

  return {
    unlocked: true,
    tier,
    results,
    bestMatchIndex,
    sharedMissingKeywords,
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
  // KIT+: Deduplicate on a specific key column (e.g. Email or Phone)
  dedupKeyColumn?: string;
  // ALL: Row filter query & isolate modified/anomaly rows only
  filterQuery?: string;
  onlyModifiedRows?: boolean;
}

export interface CsvColumnProfile {
  index: number;
  header: string;
  inferredType: "Email" | "Phone" | "Number" | "Text" | "Empty";
  nonEmptyCount: number;
  emptyCount: number;
  fillRatePct: number;
  uniqueCount: number;
  sampleValue: string;
}

export interface CsvCleanResult {
  tier: PlanTier;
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
  // KIT+ profiling, key-column dedup & extra formats
  dedupKeyUsed: string | null;
  columnProfiles: CsvColumnProfile[];
  jsonOutput: string | null;
  auditMarkdown: string | null;
  // ALL exclusive filtering, modified-row split & automation pipeline bundle
  modifiedRowCount: number;
  filteredOutCount: number;
  automationBundleJson: string | null;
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

function buildUniqueHeaderKeys(headers: string[]): string[] {
  const counts = new Map<string, number>();
  return headers.map((raw, idx) => {
    const base = raw.trim() || `column_${idx + 1}`;
    const n = counts.get(base) || 0;
    counts.set(base, n + 1);
    return n === 0 ? base : `${base}_${n + 1}`;
  });
}

function buildColumnProfiles(headers: string[], rows: string[][]): CsvColumnProfile[] {
  const total = rows.length;
  return headers.map((header, idx) => {
    let nonEmpty = 0;
    let emailHits = 0;
    let phoneHits = 0;
    let numberHits = 0;
    const uniques = new Set<string>();
    let sampleValue = "";

    for (const row of rows) {
      const val = (row[idx] ?? "").trim();
      if (!val) continue;
      nonEmpty++;
      if (!sampleValue) sampleValue = val.slice(0, 60);
      uniques.add(val.toLowerCase());
      if (val.includes("@") && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
        emailHits++;
      } else if (/^0[235789]\d{8,9}$/.test(val.replace(/[\s.-]/g, ""))) {
        phoneHits++;
      } else if (/^-?\d{1,3}(?:[.,]\d{3})*(?:[.,]\d+)?$|^-?\d+(?:\.\d+)?$/.test(val)) {
        numberHits++;
      }
    }

    let inferredType: CsvColumnProfile["inferredType"] = "Text";
    if (nonEmpty === 0) inferredType = "Empty";
    else if (emailHits / nonEmpty >= 0.6) inferredType = "Email";
    else if (phoneHits / nonEmpty >= 0.6) inferredType = "Phone";
    else if (numberHits / nonEmpty >= 0.7) inferredType = "Number";

    return {
      index: idx,
      header: header || `Column ${idx + 1}`,
      inferredType,
      nonEmptyCount: nonEmpty,
      emptyCount: total - nonEmpty,
      fillRatePct: total > 0 ? Math.round((nonEmpty / total) * 100) : 0,
      uniqueCount: uniques.size,
      sampleValue,
    };
  });
}

export function cleanCsvData(
  rawInput: string,
  options: CsvCleanOptions,
  tierOrIsPro: boolean | PlanTier
): CsvCleanResult {
  const tier = normalizeTier(tierOrIsPro);
  const isPro = hasTierAccess(tier, "PRO");
  const isKit = hasTierAccess(tier, "KIT");
  const isAll = hasTierAccess(tier, "ALL");

  const emptyResult: CsvCleanResult = {
    tier,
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
    dedupKeyUsed: null,
    columnProfiles: [],
    jsonOutput: null,
    auditMarkdown: null,
    modifiedRowCount: 0,
    filteredOutCount: 0,
    automationBundleJson: null,
  };

  const normalized = normalizeUnicode(rawInput)
    .replace(/^\uFEFF/, "")
    .slice(0, MAX_CSV_CHARS);

  if (normalized.trim().length === 0) {
    return emptyResult;
  }

  const delimiter = detectDelimiter(normalized);
  const parsedRows = parseDelimitedRows(normalized, delimiter, MAX_CSV_ROWS + 1);
  if (parsedRows.length === 0) {
    return emptyResult;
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

  // KIT+: Optional custom key-column deduplication (e.g. Email or Phone)
  let dedupKeyColIndex = -1;
  let dedupKeyUsed: string | null = null;
  if (isKit && options.deduplicate && typeof options.dedupKeyColumn === "string" && options.dedupKeyColumn.trim()) {
    const targetCol = options.dedupKeyColumn.trim().toLowerCase();
    const foundIdx = headers.findIndex((h) => h.toLowerCase() === targetCol);
    if (foundIdx >= 0) {
      dedupKeyColIndex = foundIdx;
      dedupKeyUsed = headers[foundIdx];
    }
  }

  const seen = new Set<string>();
  const survivingEntries: Array<{ cells: string[]; modified: boolean }> = [];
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

    let fingerprint: string;
    if (dedupKeyColIndex >= 0 && cells[dedupKeyColIndex]?.trim()) {
      fingerprint = `col:${dedupKeyColIndex}:${cells[dedupKeyColIndex].trim().toLowerCase()}`;
    } else {
      fingerprint = JSON.stringify(cells.map((c) => c.toLowerCase()));
    }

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
    const rowModified =
      rowPhonesFixed > 0 || rowEmailsFixed > 0 || rowEmailTyposFixed > 0 || rowFormulasNeutralized > 0;
    survivingEntries.push({ cells, modified: rowModified });
  }

  const modifiedRowCount = survivingEntries.filter((e) => e.modified).length;

  // ALL exclusive: live row filter & isolate modified/anomaly rows only
  let finalEntries = survivingEntries;
  let filteredOutCount = 0;
  if (isAll) {
    const filterQ = typeof options.filterQuery === "string" ? options.filterQuery.trim().toLowerCase() : "";
    if (filterQ || options.onlyModifiedRows) {
      finalEntries = survivingEntries.filter((entry) => {
        if (options.onlyModifiedRows && !entry.modified) return false;
        if (filterQ && !entry.cells.some((c) => c.toLowerCase().includes(filterQ))) return false;
        return true;
      });
      filteredOutCount = survivingEntries.length - finalEntries.length;
    }
  }

  const cleanedRows = finalEntries.map((e) => e.cells);
  const csvBody = [
    headers.map(escapeCsvCell).join(","),
    ...cleanedRows.map((r) => r.map(escapeCsvCell).join(",")),
  ].join("\r\n");

  // KIT+ column quality profiling, JSON & Audit Markdown export
  let columnProfiles: CsvColumnProfile[] = [];
  let jsonOutput: string | null = null;
  let auditMarkdown: string | null = null;
  let automationBundleJson: string | null = null;

  if (isKit) {
    columnProfiles = buildColumnProfiles(headers, cleanedRows);
    const uniqueKeys = buildUniqueHeaderKeys(headers);
    const records = cleanedRows.map((row) => {
      const obj: Record<string, string> = {};
      uniqueKeys.forEach((key, idx) => {
        obj[key] = row[idx] ?? "";
      });
      return obj;
    });
    jsonOutput = JSON.stringify(records, null, 2);

    const sanitizeMdCell = (val: string) =>
      val.replace(/[\r\n]+/g, " ").replace(/\|/g, "/").trim();
    const profileRows = columnProfiles
      .map(
        (p) =>
          `| ${sanitizeMdCell(p.header)} | ${p.inferredType} | ${p.fillRatePct}% | ${p.emptyCount} | ${p.uniqueCount} | ${sanitizeMdCell(p.sampleValue) || "—"} |`
      )
      .join("\n");

    auditMarkdown = [
      `# DocForge AI — CSV Data Quality Audit (${tier})`,
      "",
      `- **Original Rows:** ${originalRowCount}`,
      `- **Cleaned Output Rows:** ${cleanedRows.length}`,
      `- **Duplicates Removed:** ${duplicatesRemoved}${dedupKeyUsed ? ` (Key Column: ${dedupKeyUsed})` : " (Full Row)"}`,
      `- **VN Phones Normalized:** ${phonesFixed}`,
      `- **Emails Standardized:** ${emailsFixed} (Domain Typos Fixed: ${emailTyposFixed})`,
      `- **OWASP Formulas Neutralized:** ${formulasNeutralized}`,
      "",
      "## Column Schema & Completeness Profile",
      "| Column | Inferred Type | Fill Rate | Empty Cells | Unique Values | Sample |",
      "| --- | --- | ---: | ---: | ---: | --- |",
      profileRows,
      "",
    ].join("\n");

    if (isAll) {
      automationBundleJson = JSON.stringify(
        {
          generator: "docforge-csv-cleaner-v2",
          tier,
          dedupKeyUsed: dedupKeyUsed || "FULL_ROW",
          filterQuery: options.filterQuery?.trim() || null,
          onlyModifiedRows: Boolean(options.onlyModifiedRows),
          stats: {
            originalRowCount,
            cleanedRowCount: cleanedRows.length,
            duplicatesRemoved,
            phonesFixed,
            emailsFixed,
            emailTyposFixed,
            formulasNeutralized,
            modifiedRowCount,
            filteredOutCount,
          },
          schema: columnProfiles,
          records,
        },
        null,
        2
      );
    }
  }

  return {
    tier,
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
    dedupKeyUsed,
    columnProfiles,
    jsonOutput,
    auditMarkdown,
    modifiedRowCount,
    filteredOutCount,
    automationBundleJson,
  };
}

// ============================================================================
// TOOL 3: NOTES TO STUDY QUIZ & ANKI FLASHCARD GENERATOR (BASIC + CLOZE + KIT/ALL)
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
  tier: PlanTier;
  questions: QuizQuestion[];
  totalConceptsDetected: number;
  truncatedFreeLimit: boolean;
  deckTagsNormalized: string;
  clozeTagsNormalized: string;
  ankiCsvWithBom: string;
  ankiClozeCsvWithBom: string;
  // KIT+ Reversed Anki CSV & Printable Study Sheet
  ankiReversedCsvWithBom: string;
  studySheetMarkdown: string;
  // ALL exclusive Formal Exam + Answer Key & LMS JSON Deck
  examWithAnswerKeyMarkdown: string;
  lmsJsonOutput: string;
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
  tierOrIsPro: boolean | PlanTier,
  options: QuizGenOptions = {}
): QuizGenResult {
  const tier = normalizeTier(tierOrIsPro);
  const isPro = hasTierAccess(tier, "PRO");
  const isKit = hasTierAccess(tier, "KIT");
  const isAll = hasTierAccess(tier, "ALL");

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

  // KIT+: Reversed Active-Recall Anki CSV + Printable Study Sheet Markdown
  let ankiReversedCsvWithBom = "";
  let studySheetMarkdown = "";
  if (isKit && selected.length > 0) {
    const reversedTags = deckTagsNormalized.split(" ").includes("reversed")
      ? deckTagsNormalized
      : `${deckTagsNormalized} reversed`;
    const reversedRows = selected.map(
      (p) =>
        `${escapeCsvCell(`Identify concept: ${p.definition}`)},${escapeCsvCell(p.term)},${escapeCsvCell(reversedTags)}`
    );
    ankiReversedCsvWithBom = `\uFEFFFront,Back,Tags\r\n${reversedRows.join("\r\n")}`;

    studySheetMarkdown = [
      `# DocForge Study Revision Sheet (${selected.length} Concepts)`,
      `Tags: \`${deckTagsNormalized}\``,
      "",
      ...selected.map(
        (p, i) => `### ${i + 1}. ${p.term}\n- **Definition:** ${p.definition}\n- **Active Recall Cue:** ${buildAnkiClozeText(p.term, p.definition)}\n`
      ),
    ].join("\n");
  }

  // ALL exclusive: Formal Printable Exam Paper + Separated Answer Key + LMS JSON Deck
  let examWithAnswerKeyMarkdown = "";
  let lmsJsonOutput = "";
  if (isAll && questions.length > 0) {
    const letters = ["A", "B", "C", "D"];
    const examBody = questions
      .map((q) => {
        const opts = q.options.map((o, i) => `   ${letters[i]}. ${o}`).join("\n");
        return `${q.id}. ${q.prompt}\n${opts}`;
      })
      .join("\n\n");
    const answerKey = questions
      .map((q) => `- **Q${q.id}:** ${letters[q.answerIndex]} — ${q.explanation}`)
      .join("\n");

    examWithAnswerKeyMarkdown = [
      `# Mock Practice Exam (${questions.length} Questions)`,
      `Deck Tags: \`${deckTagsNormalized}\` | Recommended Time: ${Math.max(5, questions.length * 1)} minutes`,
      "",
      "## Section 1: Questions",
      "",
      examBody,
      "",
      "---",
      "",
      "## Section 2: Answer Key & Explanations",
      "",
      answerKey,
      "",
    ].join("\n");

    lmsJsonOutput = JSON.stringify(
      {
        generator: "docforge-quiz-lms-v2",
        tier,
        tags: deckTagsNormalized.split(" "),
        totalQuestions: questions.length,
        questions: questions.map((q) => ({
          id: q.id,
          concept: q.concept,
          prompt: q.prompt,
          options: q.options,
          correctIndex: q.answerIndex,
          correctAnswer: q.options[q.answerIndex],
          explanation: q.explanation,
          cloze: q.clozeText,
        })),
      },
      null,
      2
    );
  }

  return {
    tier,
    questions,
    totalConceptsDetected,
    truncatedFreeLimit,
    deckTagsNormalized,
    clozeTagsNormalized,
    ankiCsvWithBom,
    ankiClozeCsvWithBom,
    ankiReversedCsvWithBom,
    studySheetMarkdown,
    examWithAnswerKeyMarkdown,
    lmsJsonOutput,
  };
}

// ============================================================================
// TOOL 4: FREELANCE INVOICE / QUOTATION CALCULATOR & TIER EXPORTS
// ============================================================================
export type InvoiceCurrency = "VND" | "USD" | "EUR";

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

function roundForCurrency(value: number, currency: InvoiceCurrency): number {
  if (currency === "VND") return Math.round(value);
  return Math.round(Number((value * 100).toPrecision(12))) / 100;
}

export function formatInvoiceMoney(amount: number, currency: InvoiceCurrency): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  if (currency === "USD") {
    return `$${safe.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} USD`;
  }
  if (currency === "EUR") {
    return `€${safe.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} EUR`;
  }
  return `${Math.round(safe).toLocaleString("vi-VN")} VNĐ`;
}

export function calculateInvoiceTotals(
  items: InvoiceItem[],
  taxPct: number,
  discountPct: number,
  currency: InvoiceCurrency = "VND"
) {
  const safeTaxPct = safePositiveNumber(taxPct, 100);
  const safeDiscountPct = safePositiveNumber(discountPct, 100);
  const normalizedItems: NormalizedInvoiceItem[] = (Array.isArray(items) ? items : []).map((item) => {
    const qty = safePositiveNumber(item?.qty, 1e6);
    const unitPrice = safePositiveNumber(item?.unitPrice, MAX_SAFE_INVOICE_VND);
    const lineTotal = Math.min(MAX_SAFE_INVOICE_VND, roundForCurrency(qty * unitPrice, currency));
    return {
      description: String(item?.description ?? ""),
      qty,
      unitPrice,
      lineTotal,
    };
  });
  const rawSubtotal = normalizedItems.reduce((sum, item) => sum + item.lineTotal, 0);
  const subtotal = Math.min(MAX_SAFE_INVOICE_VND, roundForCurrency(rawSubtotal, currency));
  const discountAmount = roundForCurrency((subtotal * safeDiscountPct) / 100, currency);
  const taxable = Math.max(0, roundForCurrency(subtotal - discountAmount, currency));
  const taxAmount = roundForCurrency((taxable * safeTaxPct) / 100, currency);
  const grandTotal = roundForCurrency(taxable + taxAmount, currency);
  return {
    currency,
    subtotal,
    discountAmount,
    taxAmount,
    grandTotal,
    safeTaxPct,
    safeDiscountPct,
    normalizedItems,
  };
}

export function calculateMilestoneSplit(
  grandTotal: number,
  depositPct: number,
  currency: InvoiceCurrency = "VND"
): { depositPct: number; depositAmount: number; balanceAmount: number } {
  const safeTotal = safePositiveNumber(grandTotal, MAX_SAFE_INVOICE_VND);
  const safePct = safePositiveNumber(depositPct, 100);
  const depositAmount = roundForCurrency((safeTotal * safePct) / 100, currency);
  const balanceAmount = roundForCurrency(Math.max(0, safeTotal - depositAmount), currency);
  return {
    depositPct: safePct,
    depositAmount,
    balanceAmount,
  };
}

export interface InvoiceExportPayload {
  sellerName: string;
  clientName: string;
  invoiceNo: string;
  issueDate?: string;
  dueDate?: string;
  currency: InvoiceCurrency;
  items: NormalizedInvoiceItem[];
  subtotal: number;
  discountPct: number;
  discountAmount: number;
  taxPct: number;
  taxAmount: number;
  grandTotal: number;
  depositPct?: number;
  paymentNotes?: string;
  paymentRail: "vietqr" | "solana";
  bankId?: string;
  bankAcc?: string;
  bankHolder?: string;
  solanaWallet?: string;
  usdcAmount?: number;
  accentColor?: string;
  qrImageDataUrl?: string;
}

// KIT+: OWASP-safe UTF-8 BOM Invoice Bookkeeping CSV
export function buildInvoiceCsv(payload: InvoiceExportPayload): string {
  const rows: string[][] = [
    ["InvoiceNo", "IssueDate", "DueDate", "Seller", "Client", "Currency", "Description", "Qty", "UnitPrice", "LineTotal"],
    ...payload.items.map((it) => [
      payload.invoiceNo,
      payload.issueDate || "",
      payload.dueDate || "",
      payload.sellerName,
      payload.clientName,
      payload.currency,
      it.description,
      String(it.qty),
      String(it.unitPrice),
      String(it.lineTotal),
    ]),
    [payload.invoiceNo, "", "", "", "", payload.currency, "SUBTOTAL", "", "", String(payload.subtotal)],
    [payload.invoiceNo, "", "", "", "", payload.currency, `DISCOUNT (${payload.discountPct}%)`, "", "", String(-payload.discountAmount)],
    [payload.invoiceNo, "", "", "", "", payload.currency, `VAT (${payload.taxPct}%)`, "", "", String(payload.taxAmount)],
    [payload.invoiceNo, "", "", "", "", payload.currency, "GRAND_TOTAL", "", "", String(payload.grandTotal)],
  ];
  if (payload.depositPct && payload.depositPct > 0 && payload.depositPct < 100) {
    const split = calculateMilestoneSplit(payload.grandTotal, payload.depositPct, payload.currency);
    rows.push([
      payload.invoiceNo,
      "",
      "",
      "",
      "",
      payload.currency,
      `DEPOSIT_DUE (${split.depositPct}%)`,
      "",
      "",
      String(split.depositAmount),
    ]);
    rows.push([
      payload.invoiceNo,
      "",
      "",
      "",
      "",
      payload.currency,
      `BALANCE_ON_HANDOFF (${100 - split.depositPct}%)`,
      "",
      "",
      String(split.balanceAmount),
    ]);
  }
  return `\uFEFF${rows.map((r) => r.map(escapeCsvCell).join(",")).join("\r\n")}\r\n`;
}

function escapeHtml(raw: unknown): string {
  return String(raw ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// ALL exclusive: Client-ready standalone print-safe HTML invoice (zero XSS — strict escapeHtml on every field)
export function buildStandaloneInvoiceHtml(payload: InvoiceExportPayload): string {
  const accent =
    typeof payload.accentColor === "string" && /^#[0-9a-fA-F]{6}$/.test(payload.accentColor.trim())
      ? payload.accentColor.trim()
      : "#0f172a";
  const split =
    payload.depositPct && payload.depositPct > 0 && payload.depositPct < 100
      ? calculateMilestoneSplit(payload.grandTotal, payload.depositPct, payload.currency)
      : null;

  const itemRowsHtml = payload.items
    .map(
      (it) => `<tr>
        <td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;">${escapeHtml(it.description)}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;text-align:right;">${escapeHtml(it.qty)}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;text-align:right;">${escapeHtml(formatInvoiceMoney(it.unitPrice, payload.currency))}</td>
        <td style="padding:10px 8px;border-bottom:1px solid #e2e8f0;text-align:right;font-weight:600;">${escapeHtml(formatInvoiceMoney(it.lineTotal, payload.currency))}</td>
      </tr>`
    )
    .join("\n");

  const safeQrDataUrl =
    typeof payload.qrImageDataUrl === "string" &&
    /^data:image\/png;base64,[A-Za-z0-9+/=]{20,200000}$/.test(payload.qrImageDataUrl.trim())
      ? payload.qrImageDataUrl.trim()
      : "";
  const qrApplicable =
    Boolean(safeQrDataUrl) && (payload.paymentRail === "solana" || payload.currency === "VND");

  const payInfoHtml =
    payload.paymentRail === "solana"
      ? `<p style="margin:4px 0;"><strong>Solana Pay Devnet (USDC):</strong> ${escapeHtml(payload.solanaWallet || "")}</p>
         <p style="margin:4px 0;"><strong>Amount:</strong> ${escapeHtml((payload.usdcAmount ?? 0).toFixed(2))} USDC | <strong>SPL Memo:</strong> ${escapeHtml(payload.invoiceNo)}</p>`
      : payload.currency === "VND"
      ? `<p style="margin:4px 0;"><strong>Bank Transfer / VietQR:</strong> ${escapeHtml(payload.bankId || "")} — ${escapeHtml(payload.bankAcc || "")}</p>
         <p style="margin:4px 0;"><strong>Account Holder:</strong> ${escapeHtml(payload.bankHolder || "")} | <strong>Memo:</strong> ${escapeHtml(payload.invoiceNo)}</p>`
      : `<p style="margin:4px 0;"><strong>International Payment (${escapeHtml(payload.currency)}):</strong> Pay via PayPal / Wise / Wire Transfer per Terms &amp; Notes below.</p>
         <p style="margin:4px 0;"><strong>Reference Memo:</strong> ${escapeHtml(payload.invoiceNo)}</p>`;

  const qrImgHtml = qrApplicable
    ? `<img src="${safeQrDataUrl}" alt="Payment QR" style="width:118px;height:118px;border:1px solid #cbd5e1;border-radius:8px;padding:4px;background:#ffffff;flex-shrink:0;" />`
    : "";

  const milestoneHtml = split
    ? `<div style="margin-top:16px;padding:12px 16px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;">
         <strong>Milestone Payment Split:</strong>
         Deposit (${escapeHtml(split.depositPct)}% upfront): <strong>${escapeHtml(formatInvoiceMoney(split.depositAmount, payload.currency))}</strong>
         &nbsp;|&nbsp;
         Final Balance (${escapeHtml(100 - split.depositPct)}% on handoff): <strong>${escapeHtml(formatInvoiceMoney(split.balanceAmount, payload.currency))}</strong>
       </div>`
    : "";

  const notesHtml = payload.paymentNotes?.trim()
    ? `<div style="margin-top:16px;font-size:12px;color:#475569;white-space:pre-wrap;"><strong>Terms &amp; Notes:</strong>\n${escapeHtml(payload.paymentNotes.trim())}</div>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Invoice ${escapeHtml(payload.invoiceNo)}</title>
<style>
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif; color: #0f172a; background: #f8fafc; margin: 0; padding: 32px 16px; }
  .sheet { max-width: 780px; margin: 0 auto; background: #ffffff; border: 1px solid #cbd5e1; border-radius: 12px; overflow: hidden; }
  .banner { background: ${accent}; color: #ffffff; padding: 24px 28px; display: flex; justify-content: space-between; align-items: flex-start; gap: 16px; }
  .content { padding: 24px 28px; }
  table { width: 100%; border-collapse: collapse; font-size: 14px; }
  th { text-align: left; font-size: 11px; text-transform: uppercase; letter-spacing: 0.05em; color: #64748b; padding: 10px 8px; border-bottom: 2px solid #cbd5e1; }
  @media print { body { background: #ffffff; padding: 0; } .sheet { border: none; border-radius: 0; } }
</style>
</head>
<body>
  <div class="sheet">
    <div class="banner">
      <div>
        <div style="font-size:22px;font-weight:800;">${escapeHtml(payload.sellerName)}</div>
        <div style="font-size:13px;opacity:0.9;margin-top:6px;">Billed to: <strong>${escapeHtml(payload.clientName)}</strong></div>
      </div>
      <div style="text-align:right;">
        <div style="font-size:14px;font-weight:700;letter-spacing:0.08em;">INVOICE / QUOTATION</div>
        <div style="font-family:monospace;font-size:14px;margin-top:4px;">${escapeHtml(payload.invoiceNo)}</div>
        ${payload.issueDate ? `<div style="font-size:12px;opacity:0.85;margin-top:4px;">Issued: ${escapeHtml(payload.issueDate)}</div>` : ""}
        ${payload.dueDate ? `<div style="font-size:12px;opacity:0.85;">Due: ${escapeHtml(payload.dueDate)}</div>` : ""}
      </div>
    </div>
    <div class="content">
      <table>
        <thead>
          <tr>
            <th>Description</th>
            <th style="text-align:right;">Qty</th>
            <th style="text-align:right;">Unit Price</th>
            <th style="text-align:right;">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${itemRowsHtml}
        </tbody>
      </table>
      <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:24px;margin-top:24px;flex-wrap:wrap;">
        <div style="display:flex;align-items:flex-start;gap:14px;font-size:13px;color:#334155;max-width:460px;">
          ${qrImgHtml}
          <div>
            <div style="font-weight:700;color:#0f172a;margin-bottom:6px;">Payment Instructions</div>
            ${payInfoHtml}
          </div>
        </div>
        <div style="min-width:240px;font-size:14px;">
          <div style="display:flex;justify-content:space-between;padding:4px 0;color:#475569;"><span>Subtotal</span><span>${escapeHtml(formatInvoiceMoney(payload.subtotal, payload.currency))}</span></div>
          ${payload.discountAmount > 0 ? `<div style="display:flex;justify-content:space-between;padding:4px 0;color:#475569;"><span>Discount (${escapeHtml(payload.discountPct)}%)</span><span>-${escapeHtml(formatInvoiceMoney(payload.discountAmount, payload.currency))}</span></div>` : ""}
          ${payload.taxAmount > 0 ? `<div style="display:flex;justify-content:space-between;padding:4px 0;color:#475569;"><span>VAT (${escapeHtml(payload.taxPct)}%)</span><span>${escapeHtml(formatInvoiceMoney(payload.taxAmount, payload.currency))}</span></div>` : ""}
          <div style="display:flex;justify-content:space-between;padding:10px 0 0;margin-top:6px;border-top:2px solid ${accent};font-size:16px;font-weight:800;"><span>TOTAL</span><span>${escapeHtml(formatInvoiceMoney(payload.grandTotal, payload.currency))}</span></div>
        </div>
      </div>
      ${milestoneHtml}
      ${notesHtml}
    </div>
  </div>
</body>
</html>
`;
}

// ALL exclusive: Structured Accounting JSON for P&L / ERP / Webhook sync
export function buildInvoiceAccountingJson(payload: InvoiceExportPayload): string {
  const split =
    payload.depositPct && payload.depositPct > 0 && payload.depositPct < 100
      ? calculateMilestoneSplit(payload.grandTotal, payload.depositPct, payload.currency)
      : null;
  return JSON.stringify(
    {
      schema: "docforge.invoice.v2",
      invoiceNo: payload.invoiceNo,
      issueDate: payload.issueDate || null,
      dueDate: payload.dueDate || null,
      sellerName: payload.sellerName,
      clientName: payload.clientName,
      currency: payload.currency,
      paymentRail: payload.paymentRail,
      totals: {
        subtotal: payload.subtotal,
        discountPct: payload.discountPct,
        discountAmount: payload.discountAmount,
        taxPct: payload.taxPct,
        taxAmount: payload.taxAmount,
        grandTotal: payload.grandTotal,
      },
      milestoneSplit: split,
      items: payload.items,
      paymentNotes: payload.paymentNotes?.trim() || null,
    },
    null,
    2
  );
}
