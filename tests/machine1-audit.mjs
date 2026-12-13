// Machine 1 Automated Security, Edge-Case & Unit Audit Suite (Gate G2)
// Runs on Node 22+ (--experimental-strip-types) & Node 24+ (native TS support)

import fs from "fs";
import path from "path";
import * as nodeModule from "node:module";
import { fileURLToPath, pathToFileURL } from "url";

// Allow direct Node execution of extensionless TypeScript imports (e.g. "./config" inside license.ts)
// Namespace import avoids parse-time SyntaxError on Node 22.0-22.14 where registerHooks does not exist
if (typeof nodeModule.registerHooks === "function") {
  nodeModule.registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier.startsWith(".") && !path.extname(specifier) && context.parentURL) {
        const parentDir = path.dirname(fileURLToPath(context.parentURL));
        const tsCandidate = path.join(parentDir, `${specifier}.ts`);
        if (fs.existsSync(tsCandidate)) {
          return { url: pathToFileURL(tsCandidate).href, shortCircuit: true };
        }
      }
      return nextResolve(specifier, context);
    },
  });
}

const ROOT = process.cwd();
const findings = [];
let passed = 0;

function check(condition, label) {
  if (condition) {
    passed++;
    console.log(`  [PASS] ${label}`);
  } else {
    findings.push(label);
    console.error(`  [FAIL] ${label}`);
  }
}

async function runAudit() {
  console.log("=== Machine 1 Security & Unit Self-Audit (Gate G2) ===");

  // 1. Live Behavioral & Security Tests on src/lib/tools-engine.ts
  const engineUrl = pathToFileURL(path.join(ROOT, "src", "lib", "tools-engine.ts")).href;
  const engine = await import(engineUrl);

  // Test 1A: ATS CV Scorer accuracy, action verbs, and large-input guard
  const ats = engine.analyzeCvAgainstJd(
    "Built Python ETL pipelines reducing latency by 45%. Contact: dev@test.vn, 0912345678.",
    "Looking for Python ETL SQL Docker Kubernetes engineer",
    true
  );
  check(ats.score > 20 && ats.score <= 100, "ATS scorer produces bounded 0-100 score");
  check(ats.matchedKeywords.includes("python") && ats.matchedKeywords.includes("etl"), "ATS scorer matches core JD keywords");
  check(ats.missingKeywords.includes("docker") && ats.missingKeywords.includes("sql"), "ATS scorer identifies missing keywords");
  check(ats.actionVerbsCount >= 2, "ATS scorer detects Google XYZ action verbs");

  const hugeStr = "python ".repeat(30000);
  const t0 = Date.now();
  const atsHuge = engine.analyzeCvAgainstJd(hugeStr, "python sql", false);
  check(Date.now() - t0 < 1500 && atsHuge.score >= 0, "ATS scorer handles 200KB+ input safely without ReDoS hang");

  // Regression 1A-2: % & Vietnamese metric units, NFD Vietnamese Unicode, no substring false positives, ReDoS whitespace
  const atsMetrics = engine.analyzeCvAgainstJd(
    "Built Python ETL pipelines reducing latency by 45%, saving 500 triệu vnđ, 5 tỷ revenue, and $50K across 12 projects.",
    "Python ETL Node.js",
    true
  );
  check(atsMetrics.metricsCount >= 5, "ATS scorer accurately counts %, Vietnamese (triệu/tỷ/vnđ) and $ currency metrics");

  const atsNfd = engine.analyzeCvAgainstJd(
    "Kỹ sư xây dựng và tối ưu dữ liệu Python 45%".normalize("NFD"),
    "Tuyển kỹ sư tối ưu dữ liệu Python".normalize("NFC"),
    true
  );
  check(
    atsNfd.matchedKeywords.includes("kỹ") &&
      atsNfd.matchedKeywords.includes("tối") &&
      atsNfd.actionVerbsCount >= 2,
    "ATS scorer normalizes decomposed NFD Vietnamese text for keywords & action verbs"
  );

  const atsNoFalsePos = engine.analyzeCvAgainstJd(
    "Built mobile email projects with ability to grow using nodejs.",
    "Looking for AI BI TS Go UI Git Node.js skills",
    true
  );
  check(
    !atsNoFalsePos.matchedKeywords.includes("ai") &&
      !atsNoFalsePos.matchedKeywords.includes("bi") &&
      !atsNoFalsePos.matchedKeywords.includes("ts") &&
      !atsNoFalsePos.matchedKeywords.includes("ui") &&
      atsNoFalsePos.matchedKeywords.includes("node.js"),
    "ATS scorer blocks short-token substring false positives while matching Node.js/nodejs"
  );

  const tReDos = Date.now();
  engine.analyzeCvAgainstJd("1" + " ".repeat(40000) + "a", "python", false);
  check(Date.now() - tReDos < 500, "ATS metrics regex completes in linear time on pathological whitespace");

  // Regression 1A-3: Empty CV=0, year-range not phone, VN currency/plus metrics, dotted-digits ReDoS
  const atsEmpty = engine.analyzeCvAgainstJd("   ", "Python SQL", true);
  const atsYearRange = engine.analyzeCvAgainstJd("Software Engineer 2020 - 2024 built APIs.", "Python", true);
  const atsVnCurrency = engine.analyzeCvAgainstJd(
    "Saved 500.000₫ and 200.000đ across 15+ projects for 30+ clients (€25K).",
    "Python",
    true
  );
  check(atsEmpty.score === 0, "ATS scorer returns 0 for empty/whitespace-only resumes");
  check(atsYearRange.hasPhone === false, "ATS scorer does not misclassify year ranges (2020 - 2024) as phone numbers");
  check(atsVnCurrency.metricsCount >= 5, "ATS scorer counts ₫/đ/€ currency and 15+ plus-suffixed metrics");
  const tDotsReDos = Date.now();
  engine.analyzeCvAgainstJd("1.".repeat(20000) + "a", "python", false);
  engine.analyzeCvAgainstJd("a@" + "a.".repeat(20000) + "1", "python", false);
  engine.analyzeCvAgainstJd("a" + ".".repeat(40000) + "b", "python", false);
  check(
    Date.now() - tDotsReDos < 500,
    "ATS scorer (metrics, email detector, tokenizer) completes in linear time on pathological dotted/email inputs"
  );

  // Test 1B: OWASP CSV Formula Injection Defense + UTF-8 BOM + VN Phone
  const maliciousCsv = [
    "Full Name,Email,Phone,Balance,Note",
    "nguyen van a,A@TEST.COM,+84 912 345 678,-125.50,=CMD|' /C calc'!A0",
    "nguyen van a,a@test.com,0912345678,-125.50,=CMD|' /C calc'!A0",
    "tran thi b,B@TEST.COM,987654321,500,+HYPERLINK(\"http://evil\")",
  ].join("\n");

  const cleaned = engine.cleanCsvData(
    maliciousCsv,
    {
      deduplicate: true,
      trimSpaces: true,
      normalizeVnPhone: true,
      lowercaseEmails: true,
      titleCaseNames: true,
    },
    true
  );

  check(cleaned.csvOutputWithBom.startsWith("\uFEFF"), "CSV export starts with UTF-8 BOM for Vietnamese Excel safety");
  check(cleaned.duplicatesRemoved === 1, "CSV cleaner deduplicates identical normalized rows");
  check(cleaned.phonesFixed >= 2 && cleaned.rows[0][2] === "0912345678", "CSV cleaner normalizes +84 / missing-zero VN phones");
  check(cleaned.formulasNeutralized >= 2, "OWASP CSV Injection guard detects formula payloads (=, +)");
  check(
    cleaned.csvOutputWithBom.includes("'=CMD|") && cleaned.csvOutputWithBom.includes("'+HYPERLINK"),
    "OWASP CSV Injection guard prefixes dangerous formulas with single quote"
  );
  check(cleaned.csvOutputWithBom.includes(",-125.50,"), "CSV cleaner preserves legitimate negative numbers (-125.50)");
  check(cleaned.formulasNeutralized === 2, "CSV cleaner counts neutralized formulas on surviving rows without double-counting duplicates");

  // Regression 1B-2: OWASP leading-space / control-char / full-width / header formula bypasses
  const bypassCsv = [
    "=HEADER_EVIL,Note,Extra",
    "Alice, =CMD|' /C calc'!A0,\"\t=1+1\"",
    "Bob,\"\n+HYPERLINK(1)\",\"＝SUM(1,2)\"",
  ].join("\n");
  const cleanedBypass = engine.cleanCsvData(
    bypassCsv,
    {
      deduplicate: false,
      trimSpaces: false,
      normalizeVnPhone: false,
      lowercaseEmails: false,
      titleCaseNames: false,
    },
    true
  );
  check(
    cleanedBypass.csvOutputWithBom.includes("'=HEADER_EVIL") &&
      cleanedBypass.csvOutputWithBom.includes("' =CMD|") &&
      cleanedBypass.csvOutputWithBom.includes("'\t=1+1") &&
      cleanedBypass.csvOutputWithBom.includes("'\n+HYPERLINK") &&
      cleanedBypass.csvOutputWithBom.includes("'＝SUM(1,2)") &&
      cleanedBypass.formulasNeutralized === 5,
    "OWASP CSV Injection guard blocks leading-space, control-char, full-width Unicode & header formula payloads"
  );

  // Regression 1B-3: RFC-4180 multi-line quoted CSV + NFD/NFC Vietnamese dedup & name title-casing
  const multilineCsv = `Họ tên,Note\n"nguyễn văn an","Line 1\nLine 2"\n`.normalize("NFD") +
    `"Nguyễn Văn An","Line 1\nLine 2"`.normalize("NFC");
  const cleanedVn = engine.cleanCsvData(
    multilineCsv,
    {
      deduplicate: true,
      trimSpaces: true,
      normalizeVnPhone: true,
      lowercaseEmails: true,
      titleCaseNames: true,
    },
    true
  );
  check(
    cleanedVn.originalRowCount === 2 &&
      cleanedVn.cleanedRowCount === 1 &&
      cleanedVn.duplicatesRemoved === 1 &&
      cleanedVn.rows[0][0] === "Nguyễn Văn An" &&
      cleanedVn.rows[0][1] === "Line 1\nLine 2" &&
      cleanedVn.csvOutputWithBom.includes('"Line 1\nLine 2"'),
    "CSV cleaner parses RFC-4180 multi-line cells and deduplicates mixed NFC/NFD Vietnamese rows"
  );

  const hugeCsv = "Name,Email\n" + "Alice,a@test.com\n".repeat(15000);
  const tCsv = Date.now();
  const cleanedHuge = engine.cleanCsvData(
    hugeCsv,
    { deduplicate: true, trimSpaces: true, normalizeVnPhone: true, lowercaseEmails: true, titleCaseNames: true },
    true
  );
  check(Date.now() - tCsv < 1500 && cleanedHuge.cleanedRowCount === 1, "CSV cleaner caps huge 250KB+ datasets without hang");

  // Regression 1B-4: Invisible Unicode (\u200B/\u202A) OWASP bypass, quoted delimiter/newline detection, space before quote,
  // unbalanced quote recovery, Windows CRLF multi-line preservation, VND price protection, +84 09xx fix, || dedup collision
  const invisCsv = "Name,Formula\nAlice,\u200B=CMD|calc!A0\nBob,\u202A+HYPERLINK(1)";
  const cleanedInvis = engine.cleanCsvData(
    invisCsv,
    { deduplicate: false, trimSpaces: false, normalizeVnPhone: false, lowercaseEmails: false, titleCaseNames: false },
    true
  );
  check(
    cleanedInvis.formulasNeutralized === 2 &&
      cleanedInvis.csvOutputWithBom.includes("'\u200B=CMD|") &&
      cleanedInvis.csvOutputWithBom.includes("'\u202A+HYPERLINK"),
    "OWASP CSV Injection guard blocks zero-width space (U+200B) and BiDi (U+202A) formula prefixes"
  );

  const semiQuoted = '"Last, First, Middle";Email;Phone\n"An, Nguyen";a@test.com;0912345678';
  const semiHeaderNl = '"Full\nName";Email;Phone\nAn;a@test.com;0912345678';
  const cleanedSemiQ = engine.cleanCsvData(
    semiQuoted,
    { deduplicate: true, trimSpaces: true, normalizeVnPhone: true, lowercaseEmails: true, titleCaseNames: true },
    true
  );
  const cleanedSemiNl = engine.cleanCsvData(
    semiHeaderNl,
    { deduplicate: true, trimSpaces: true, normalizeVnPhone: true, lowercaseEmails: true, titleCaseNames: true },
    true
  );
  check(
    cleanedSemiQ.headers.length === 3 &&
      cleanedSemiQ.rows[0][1] === "a@test.com" &&
      cleanedSemiNl.headers.length === 3 &&
      cleanedSemiNl.rows[0][2] === "0912345678",
    "CSV delimiter detector ignores commas and newlines inside RFC-4180 quoted headers"
  );

  const spaceBeforeQuote = 'Name,Note\nAlice, "Hello, World"';
  const cleanedSpaceQ = engine.cleanCsvData(
    spaceBeforeQuote,
    { deduplicate: true, trimSpaces: true, normalizeVnPhone: false, lowercaseEmails: false, titleCaseNames: false },
    true
  );
  check(
    cleanedSpaceQ.rows[0]?.[1] === "Hello, World",
    "CSV parser handles whitespace before quoted fields without splitting columns"
  );

  const unbalancedCsv = 'Name,Email\n"Alice,a@test.com\nBob,b@test.com\nCarol,c@test.com';
  const cleanedUnbal = engine.cleanCsvData(
    unbalancedCsv,
    { deduplicate: true, trimSpaces: true, normalizeVnPhone: false, lowercaseEmails: true, titleCaseNames: false },
    true
  );
  check(
    cleanedUnbal.cleanedRowCount === 3 && cleanedUnbal.rows[1][0] === "Bob" && cleanedUnbal.rows[2][0] === "Carol",
    "CSV parser recovers gracefully from malformed unbalanced quotes without swallowing subsequent rows"
  );

  const winMultiline = 'Name,Note\nAlice,"Line 1\r\nLine 2"';
  const cleanedWinNl = engine.cleanCsvData(
    winMultiline,
    { deduplicate: true, trimSpaces: true, normalizeVnPhone: false, lowercaseEmails: false, titleCaseNames: false },
    true
  );
  check(
    cleanedWinNl.rows[0]?.[1] === "Line 1\r\nLine 2",
    "CSV trimSpaces collapses horizontal spaces without destroying Windows CRLF inside quoted cells"
  );

  const moneyPhoneCsv = "Customer,Amount_VND,Phone\nAn,300.000.000,+84 0912 345 678\nBinh,500000000,0912-345-678";
  const cleanedMoneyPhone = engine.cleanCsvData(
    moneyPhoneCsv,
    { deduplicate: true, trimSpaces: true, normalizeVnPhone: true, lowercaseEmails: true, titleCaseNames: true },
    true
  );
  check(
    cleanedMoneyPhone.rows[0][1] === "300.000.000" &&
      cleanedMoneyPhone.rows[1][1] === "500000000" &&
      cleanedMoneyPhone.rows[0][2] === "0912345678" &&
      cleanedMoneyPhone.rows[1][2] === "0912345678" &&
      cleanedMoneyPhone.phonesFixed === 2,
    "CSV VN phone normalizer preserves VND currency columns while normalizing +84 09xx numbers"
  );

  const pipeCollisionCsv = "A,B\na||b,c\na,b||c";
  const cleanedPipe = engine.cleanCsvData(
    pipeCollisionCsv,
    { deduplicate: true, trimSpaces: true, normalizeVnPhone: false, lowercaseEmails: false, titleCaseNames: false },
    true
  );
  check(
    cleanedPipe.cleanedRowCount === 2 && cleanedPipe.duplicatesRemoved === 0,
    "CSV deduplication avoids delimiter collision on cells containing '||'"
  );

  const emailTypoCsv = "Name,Email\nAn,AN@GMIAL.COM\nBinh,binh@yaho.com\nChi,chi@outlok.com";
  const cleanedTypo = engine.cleanCsvData(
    emailTypoCsv,
    { deduplicate: true, trimSpaces: true, normalizeVnPhone: false, lowercaseEmails: true, fixEmailTypos: true, titleCaseNames: true },
    true
  );
  check(
    cleanedTypo.emailTyposFixed === 3 &&
      cleanedTypo.rows[0][1] === "an@gmail.com" &&
      cleanedTypo.rows[1][1] === "binh@yahoo.com" &&
      cleanedTypo.rows[2][1] === "chi@outlook.com",
    "CSV CRM email typo auto-fixer corrects gmial.com, yaho.com & outlok.com cleanly"
  );

  // Test 1C: Quiz & Anki Flashcard Maker (Free cap vs Pro unlimited + Anki Cloze & Tags)
  const sampleNotes = Array.from({ length: 8 }, (_, i) => `Concept ${i + 1}: Detailed definition number ${i + 1} for study`).join("\n");
  const quizFree = engine.generateStudyQuiz(sampleNotes, false);
  const quizPro = engine.generateStudyQuiz(sampleNotes, true, { deckTag: "IELTS, Exam 1" });
  check(quizFree.questions.length === 5 && quizFree.truncatedFreeLimit === true, "Quiz Maker enforces Free 5-question cap cleanly");
  check(quizPro.questions.length === 8 && quizPro.ankiCsvWithBom.startsWith("\uFEFFFront,Back"), "Quiz Maker unlocks full Anki UTF-8 BOM CSV for Pro");
  check(
    quizPro.ankiCsvWithBom.startsWith("\uFEFFFront,Back,Tags\r\n") &&
      quizPro.deckTagsNormalized === "IELTS Exam 1",
    "Quiz Maker emits spaced-repetition Tags column on Basic Anki CSV"
  );
  check(
    quizPro.ankiClozeCsvWithBom.startsWith("\uFEFF#separator:comma\r\n#html:false\r\n#notetype:Cloze\r\n#tags column:3\r\n") &&
      quizPro.ankiClozeCsvWithBom.includes("{{c1::Concept 1}}: Detailed definition number 1 for study") &&
      quizPro.ankiClozeCsvWithBom.includes("IELTS Exam 1 cloze"),
    "Quiz Maker generates official Anki 2.1.54+ Cloze CSV ({{c1::...}}) with auto-import headers & tags"
  );

  const quizNull = engine.generateStudyQuiz(null, true);
  check(quizNull.questions.length === 0, "Quiz Maker handles null/empty notes safely without crashing");

  const quizInjection = engine.generateStudyQuiz(
    "=CMD|calc::{{bad}}: =HYPERLINK(\"http://evil\") description here\n" +
      "Quang hợp là quá trình cây xanh chuyển hóa ánh sáng mặt trời.".normalize("NFD"),
    true,
    { deckTag: "=evil_tag, biology" }
  );
  check(
    quizInjection.questions.length === 2 &&
      !quizInjection.ankiClozeCsvWithBom.includes("{{c1::=CMD|calc::{{bad}}}}") &&
      quizInjection.ankiCsvWithBom.includes("'=CMD|") &&
      quizInjection.ankiCsvWithBom.includes("'=HYPERLINK"),
    "Quiz Maker sanitizes Cloze delimiters, NFD Vietnamese 'là', and OWASP CSV formula payloads"
  );

  const tQuiz = Date.now();
  engine.generateStudyQuiz("Term: A valid definition string for load testing.\n".repeat(5000), true);
  check(Date.now() - tQuiz < 1500, "Quiz Maker handles 200KB+ notes safely without ReDoS hang");

  // Regression 1C-2: Cloze syntax safety (:::, {x}, {{template}}, blank {{}}) & numeric-prefix terms (2FA, 404)
  const quizEdge = engine.generateStudyQuiz(
    [
      "1. DNS: Domain Name System resolves domain names to IP addresses.",
      "std:::vector: C++ vector with {{template}} syntax",
      "Set {x}: Mathematical set notation with braces",
      "{{}}: Empty braces concept definition here",
      "2FA: Two-Factor Authentication adds extra security layer",
      "404 Not Found: HTTP status when requested resource does not exist",
    ].join("\n"),
    true,
    { deckTag: "cs101" }
  );
  const concepts = quizEdge.questions.map((q) => q.concept);
  const stdQ = quizEdge.questions.find((q) => q.concept === "std:::vector");
  const setQ = quizEdge.questions.find((q) => q.concept === "Set {x}");
  check(
    concepts.includes("DNS") &&
      concepts.includes("2FA") &&
      concepts.includes("404 Not Found") &&
      !concepts.includes("{{}}") &&
      quizEdge.clozeTagsNormalized === "cs101 cloze",
    "Quiz Maker preserves numeric-prefix concepts (2FA, 404), skips blank punctuation terms, and exposes clozeTagsNormalized"
  );
  check(
    Boolean(stdQ) &&
      !stdQ.clozeText.includes("std::vector") &&
      !stdQ.clozeText.includes("{{template}}") &&
      Boolean(setQ) &&
      !setQ.clozeText.includes("}}}") &&
      setQ.clozeText.includes("{{c1::Set {x} }}"),
    "Quiz Maker sanitizes ::: runs, trailing '}' braces, and definition '{{...}}' placeholders for valid Anki Cloze import"
  );

  // Test 1D: Invoice Calculator Numeric Guard (NaN / negative / >100% VAT / fractional rounding)
  const invBad = engine.calculateInvoiceTotals(
    [
      { description: "Bad negative", qty: -5, unitPrice: 100000 },
      { description: "Bad NaN", qty: Number.NaN, unitPrice: Number.POSITIVE_INFINITY },
      { description: "Valid item", qty: 2, unitPrice: 500000 },
    ],
    999,
    -20
  );
  check(invBad.subtotal === 1000000 && invBad.discountAmount === 0 && invBad.taxAmount === 1000000 && invBad.grandTotal === 2000000, "Invoice calculator clamps NaN/Infinity/negative inputs & >100% tax safely");
  check(
    invBad.safeTaxPct === 100 &&
      invBad.safeDiscountPct === 0 &&
      invBad.normalizedItems[0].qty === 0 &&
      invBad.normalizedItems[0].lineTotal === 0,
    "Invoice calculator exposes clamped percentages & normalizedItems for PDF preview consistency"
  );

  const invFrac = engine.calculateInvoiceTotals(
    [{ description: "Fractional hours", qty: 1.5, unitPrice: 333333.33 }],
    10,
    0
  );
  check(
    Number.isInteger(invFrac.subtotal) && Number.isInteger(invFrac.grandTotal),
    "Invoice calculator produces exact integer VND totals safe for VietQR amount parameter"
  );

  const invExtreme = engine.calculateInvoiceTotals(
    [
      { description: "Huge", qty: 1e6, unitPrice: 1e11 },
      { description: "Tiny", qty: 1, unitPrice: 1 },
    ],
    10,
    5
  );
  check(
    Number.isSafeInteger(invExtreme.subtotal) && Number.isSafeInteger(invExtreme.grandTotal),
    "Invoice calculator bounds extreme inputs within IEEE-754 safe integer precision"
  );

  // Test 1E: Live Cryptographic License & Deliverables Tier Enforcement
  const licenseMod = await import(pathToFileURL(path.join(ROOT, "src", "lib", "license.ts")).href);
  const deliverablesMod = await import(pathToFileURL(path.join(ROOT, "src", "lib", "deliverables.ts")).href);

  const proKey = licenseMod.generateLicenseKey("pro-pass", "DFORDER01");
  const allKey = licenseMod.generateLicenseKey("automation-blueprint", "DFORDER02");
  const verifiedPro = licenseMod.verifyLicenseKeyCrypto(proKey);
  const verifiedAll = licenseMod.verifyLicenseKeyCrypto(allKey);
  const tamperedSig = proKey.slice(0, -1) + (proKey.endsWith("A") ? "B" : "A");
  const tamperedTier = proKey.replace("DFPRO-PRO-", "DFPRO-ALL-");

  check(verifiedPro.valid && verifiedPro.tier === "PRO" && verifiedPro.productId === "pro-pass", "License verifier accepts authentic HMAC-SHA256 PRO key");
  check(verifiedAll.valid && verifiedAll.tier === "ALL" && verifiedAll.productId === "automation-blueprint", "License verifier accepts authentic HMAC-SHA256 ALL key");
  check(!licenseMod.verifyLicenseKeyCrypto(tamperedSig).valid, "License verifier rejects 1-char tampered HMAC signature");
  check(!licenseMod.verifyLicenseKeyCrypto(tamperedTier).valid, "License verifier rejects tier escalation tampering (PRO -> ALL)");
  check(!licenseMod.verifyLicenseKeyCrypto(null).valid && !licenseMod.verifyLicenseKeyCrypto("").valid, "License verifier handles null/empty keys without throwing");

  const proDeliverables = deliverablesMod.getDeliverablesForTier("PRO").map((d) => d.id);
  const allDeliverables = deliverablesMod.getDeliverablesForTier("ALL").map((d) => d.id);
  check(
    proDeliverables.includes("ats-resume-checklist") &&
      !proDeliverables.includes("pnl-spreadsheet-template") &&
      !proDeliverables.includes("ai-automation-prompts") &&
      allDeliverables.includes("ai-automation-prompts"),
    "Deliverables tier gating isolates KIT/ALL bundles from PRO tier keys"
  );

  // Deliverable honesty check: actual numbered items match marketed counts (35-Point Checklist & 50 Prompts)
  const atsDoc = deliverablesMod.getDeliverableById("ats-resume-checklist");
  const promptsDoc = deliverablesMod.getDeliverableById("ai-automation-prompts");
  const atsItemCount = (atsDoc?.content.match(/^\d+\.\s/gm) || []).length;
  const promptItemCount = (promptsDoc?.content.match(/^\d+\.\s/gm) || []).length;
  check(
    atsItemCount >= 35 && promptItemCount >= 50,
    "Deliverables content matches advertised counts (35-point checklist & 50 production prompts)"
  );

  // 2. Static Vulnerability Scan on Machine 1 Files
  const m1Files = [
    "src/app/components/ToolsWorkspace.tsx",
    "src/lib/tools-engine.ts",
    "src/app/store/page.tsx",
    "src/lib/deliverables.ts",
    "src/app/api/download/route.ts",
    "src/app/api/license/verify/route.ts",
    "src/lib/license.ts",
  ];

  for (const rel of m1Files) {
    const full = path.join(ROOT, rel);
    const exists = fs.existsSync(full);
    check(exists, `Required Machine 1 file exists: ${rel}`);
    if (!exists) continue;
    const src = fs.readFileSync(full, "utf8");
    check(!/\beval\s*\(|new Function\s*\(/.test(src), `No eval/new Function in ${rel}`);
    check(!/dangerouslySetInnerHTML|\.innerHTML\s*=/.test(src), `No unsafe innerHTML/XSS sink in ${rel}`);
  }

  const licenseSrc = fs.readFileSync(path.join(ROOT, "src", "lib", "license.ts"), "utf8");
  check(licenseSrc.includes("timingSafeEqual"), "License verifier uses crypto.timingSafeEqual against timing attacks");

  const downloadSrc = fs.readFileSync(path.join(ROOT, "src", "app", "api", "download", "route.ts"), "utf8");
  check(downloadSrc.includes("status: 403") && downloadSrc.includes("verifyLicenseKeyCrypto"), "Digital download API enforces cryptographic license check (HTTP 403)");
  check(
    downloadSrc.includes("getLicense") &&
      downloadSrc.includes("!dbRecord.active") &&
      downloadSrc.includes("status: 503"),
    "Digital download API enforces license revocation check & fails closed (HTTP 403/503)"
  );
  check(
    downloadSrc.includes("private, no-store") &&
      downloadSrc.includes("nosniff") &&
      downloadSrc.includes("no-referrer"),
    "Digital download API sets Cache-Control: private, no-store and X-Content-Type-Options: nosniff"
  );
  check(
    downloadSrc.indexOf("getDeliverableById(id)") < downloadSrc.indexOf("getDeliverablesForTier(verified.tier)") &&
      downloadSrc.includes("status: 400") &&
      downloadSrc.includes("status: 404"),
    "Digital download API checks missing/nonexistent deliverable (400/404) before tier isolation check"
  );

  const verifySrc = fs.readFileSync(path.join(ROOT, "src", "app", "api", "license", "verify", "route.ts"), "utf8");
  check(
    verifySrc.includes("!dbRecord.active") && verifySrc.includes("no-store") && verifySrc.includes("no-referrer"),
    "License verify API enforces revocation check and sets Cache-Control: no-store"
  );

  const langProviderSrc = fs.readFileSync(
    path.join(ROOT, "src", "app", "components", "LanguageProvider.tsx"),
    "utf8"
  );
  check(
    langProviderSrc.includes("ok && data.valid === false") && langProviderSrc.includes("res.status >= 500"),
    "LanguageProvider preserves saved license key in localStorage during transient HTTP 503 outages"
  );

  console.log(`\nAudit Summary: ${passed} passed, ${findings.length} failed.`);
  if (findings.length > 0) {
    console.error("Findings:", findings);
    process.exit(1);
  }
}

runAudit().catch((err) => {
  console.error("Audit runner crashed:", err);
  process.exit(1);
});
