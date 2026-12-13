export interface DeliverableFile {
  id: string;
  filename: string;
  contentType: string;
  minTier: "PRO" | "KIT" | "ALL";
  titleVi: string;
  titleEn: string;
  content: string;
}

const DELIVERABLES: DeliverableFile[] = [
  {
    id: "ats-resume-checklist",
    filename: "DocForge-ATS-Resume-Checklist-VI-EN.md",
    contentType: "text/markdown; charset=utf-8",
    minTier: "PRO",
    titleVi: "Bộ Checklist & Mẫu CV Chuẩn ATS (Việt + Anh)",
    titleEn: "ATS Resume Template & 35-Point Checklist (EN + VI)",
    content: `# DocForge AI — ATS Resume Template & Checklist (EN + VI)

## 1. ATS-Safe Clean Resume Skeleton (Copy to Word / Google Docs)

**FULL NAME**
City, Country | email@domain.com | +84-xxx-xxx-xxx | linkedin.com/in/yourname | github.com/yourname

### PROFESSIONAL SUMMARY
Results-driven [Job Title] with [X]+ years of experience in [Core Skill 1], [Core Skill 2], and [Core Skill 3]. Proven track record of delivering [Key Metric, e.g., 30% faster turnaround / $50K cost savings].

### TECHNICAL & CORE SKILLS
- **Core Stack:** [Exact keywords from JD]
- **Tools & Workflow:** [Excel, Python, SQL, Revit, AutoCAD, Git, ...]
- **Languages:** Vietnamese (Native), English (Professional Working Proficiency)

### EXPERIENCE
**[Job Title] — [Company Name]** *(MM/YYYY – Present)*
- [Action Verb] [What you built/improved] using [JD Keyword], resulting in [Quantified Result % or $].
- Automated [Manual Process], reducing weekly effort from [X] hours to [Y] hours.
- Collaborated with [Team/Stakeholders] to ship [Deliverable] on schedule with zero critical defects.

### PROJECTS & EDUCATION
**[University / Degree]** — Expected/Graduated [YYYY] | GPA: [X.X/4.0]

---

## 2. 35-Point Pre-Submit ATS Resume & Proposal Verification Checklist

### A. ATS Parsing & Document Hygiene (Items 1–8)
1. Use a clean single-column layout only — no sidebars, multi-column tables, or floating text boxes that scramble ATS reading order.
2. Stick to standard section headings: Summary, Experience, Projects, Skills, Education, Certifications.
3. Export as a text-selectable PDF (verify by pressing Ctrl+A -> Ctrl+C into Notepad to confirm clean linear text extraction).
4. Avoid placing email, phone, or LinkedIn exclusively inside Word/Google Docs Header/Footer zones (some ATS parsers skip them).
5. Use standard system/Unicode fonts (Inter, Calibri, Arial, Times New Roman) with clean UTF-8 Vietnamese diacritics (NFC normalized).
6. Remove decorative skill-bar graphics, star ratings, charts, and icon-only labels that ATS software parses as blank strings.
7. Keep page length tight: 1 page for 0–4 years experience, max 2 pages for senior/lead engineering or management roles.
8. Save the file with a clean recruiter-friendly filename: \`FullName_TargetRole_Resume.pdf\`.

### B. Keyword Alignment & Role Targeting (Items 9–15)
9. Match at least 70–80% of hard skills and tool names from the target Job Description verbatim (e.g., \`PostgreSQL\`, \`TypeScript\`, \`Revit\`).
10. Include both the full phrase and common acronym on first mention (e.g., \`Applicant Tracking System (ATS)\`, \`Extract, Transform, Load (ETL)\`).
11. Mirror the exact target job title (or closest accurate equivalent) in your headline and Professional Summary.
12. Group the Skills section by logical domain (Languages, Frameworks, Data/Cloud, Domain Tools) instead of one unstructured wall of comma-separated tags.
13. Remove obsolete or irrelevant buzzwords that dilute keyword density for the specific role you are applying to.
14. Spell technical stack versions accurately (\`Node.js\`, \`C#\`, \`Next.js\`, \`AutoCAD\`, \`ASHRAE 90.1\`) without typos.
15. Tailor the top 3 bullets of your most recent role directly to the top 3 requirements listed in the JD.

### C. Google XYZ Formula & Quantified Impact (Items 16–22)
16. Start every experience bullet with a strong past-tense action verb (Built, Automated, Reduced, Architected, Delivered, Optimized) — present tense only for your current role.
17. Apply Google's XYZ structure ("Accomplished X as measured by Y, by doing Z") to at least 60% of experience bullets.
18. Quantify outcomes with real numbers: %, VNĐ/USD cost saved, latency cut (ms/s), hours/week saved, dataset rows, or active users/clients.
19. Replace passive duty phrases ("Responsible for...", "Helped with...") with direct ownership and shipped deliverables.
20. Keep each bullet concise (1–2 lines, ~15–28 words) so a recruiter can scan it in under 6 seconds.
21. Highlight measurable reliability/quality outcomes (e.g., "0 critical production bugs", "99.9% uptime", "cut manual QA from 4h to 15m").
22. Include clickable plain-text URLs to live proof of work (GitHub repos, deployed demos, portfolio, technical blog) without broken links.

### D. Bilingual (EN + VI) & International Standards (Items 23–28)
23. Remove portrait photos, date of birth, marital status, and full home address when applying to US/EU/remote international roles.
24. Use an international phone format (\`+84 9xx xxx xxx\`) and a professional plain-text email address.
25. Use consistent date formatting across all entries (\`MM/YYYY – MM/YYYY\` or \`MMM YYYY – Present\`) with zero unexplained overlaps.
26. Keep language 100% consistent inside a single resume (do not mix Vietnamese headings with English bullets unless applying to a bilingual VN role that expects it).
27. Convert GPA or local honors clearly for international readers (e.g., \`GPA: 3.6/4.0\`, \`Top 10% of cohort\`).
28. Proofread for Vietnamese NFD/NFC font glitches, double spaces, and mismatched punctuation before final export.

### E. Freelance Proposal & Quotation Error Check (Items 29–35)
29. Define explicit "In-Scope" AND "Out-of-Scope" deliverables so scope creep cannot stall final sign-off.
30. Cap included revision rounds (e.g., 2 rounds included; additional changes billed hourly or via change-order).
31. Tie delivery dates to business days AFTER deposit payment and client source assets are received — never fixed calendar dates before deposit.
32. Structure milestone payments (e.g., 50% deposit upfront, 50% upon preview sign-off before raw source handoff).
33. Verify every line-item quantity, unit price, VAT %, discount %, and grand total sums to exact integer VND (or exact 2-decimal USD).
34. Double-check VietQR bank code, account number, account holder name, and exact invoice reference code before sending to client.
35. Set an explicit quotation validity window (7–14 days) and clear ownership/IP transfer terms upon full payment.
`,
  },
  {
    id: "pnl-spreadsheet-template",
    filename: "DocForge-Monthly-PnL-And-Funnel-Tracker.csv",
    contentType: "text/csv; charset=utf-8",
    minTier: "KIT",
    titleVi: "Mẫu Bảng Tính P&L & Theo Dõi Phễu Doanh Thu (Excel UTF-8)",
    titleEn: "Monthly P&L & Conversion Funnel Excel CSV Template",
    content: `\uFEFFMonth,Channel,Traffic_Visitors,Tool_Runs,Checkout_Opens,Paid_Orders,Revenue_VND,Revenue_USD,API_Cost_VND,Cloud_Cost_VND,Marketing_Cost_VND,Net_Profit_VND,Notes\r\n2026-12,Organic SEO,0,0,0,0,0,0,0,0,0,0,Replace with actual exported metrics from /dashboard\r\n2026-12,Telegram Channel,0,0,0,0,0,0,0,0,0,0,Track via ?utm_source=telegram\r\n2026-12,Dev.to / Blog,0,0,0,0,0,0,0,0,0,0,Track via ?utm_source=devto\r\n2026-12,Warm Leads Radar,0,0,0,0,0,0,0,0,0,0,Track via ?utm_source=community\r\n`,
  },
  {
    id: "freelance-invoice-pack",
    filename: "DocForge-Freelance-Proposal-And-Payment-Checklist.md",
    contentType: "text/markdown; charset=utf-8",
    minTier: "PRO",
    titleVi: "Checklist Báo Giá & Thu Tiền An Toàn Cho Freelancer",
    titleEn: "Freelance Quotation & Fast-Payment Checklist",
    content: `# Freelance Quotation & Fast-Payment Playbook

## 1. Standard Payment Milestones (Avoid Bad Debt)
- **50% Deposit** before starting work (locks client commitment).
- **50% Final Payment** upon watermarked preview approval, prior to raw source delivery.

## 2. Mandatory Quotation Fields
1. Exact Scope of Work (what IS included and what is explicitly OUT of scope).
2. Revision Limit (e.g., max 2 rounds of revisions included; extra rounds billed per hour).
3. Delivery Timeline (business days counted AFTER deposit and client assets are received).
4. Payment Instructions (VietQR dynamic code with exact Invoice ID for VN; Gumroad/PayPal invoice for Global).
5. Quote Validity Window (valid for 7-14 days).
`,
  },
  {
    id: "ai-automation-prompts",
    filename: "DocForge-50-Production-AI-Automation-Prompts.md",
    contentType: "text/markdown; charset=utf-8",
    minTier: "ALL",
    titleVi: "Bộ 50 Prompt Thực Chiến SEO, Dữ Liệu & Tự Động Hóa",
    titleEn: "50 Production Prompts for SEO, Data Ops & Growth Automation",
    content: `# DocForge AI — 50 Production AI Automation Prompts (SEO, Data Ops & Growth)

## Category A: Programmatic SEO & Search Content (1–10)
1. **Pain-Point Guide Prompt:** Write a concise, zero-fluff how-to guide solving [SPECIFIC PAIN POINT] for [TARGET AUDIENCE]. Include 3 concrete steps, 1 realistic worked example, and a natural CTA linking to [TOOL URL].
2. **Comparison Article Prompt:** Compare [MANUAL WORKFLOW] vs [AUTOMATED WORKFLOW] with a structured markdown table covering time spent, error rate, skill requirement, and monthly cost.
3. **FAQ Schema Builder:** Generate 5 high-intent Google "People Also Ask" questions and crisp 40-word direct answers for [KEYWORD] suitable for JSON-LD FAQPage schema.
4. **Search Intent Clustering:** Group these [N] raw keywords into clusters by intent (Informational, Commercial, Transactional) and recommend 1 primary pillar URL per cluster.
5. **Title & Meta CTR Optimizer:** Propose 5 SEO title tags (<=60 chars) and meta descriptions (<=155 chars) for [PAGE TOPIC] that highlight concrete utility without clickbait.
6. **Internal Linking Audit:** Given our site sitemap [URL LIST] and a new article on [TOPIC], suggest 5 contextual anchor-text internal links that improve crawl depth and tool discovery.
7. **Bilingual EN/VI Localization:** Adapt this English technical guide on [TOPIC] into natural Vietnamese for working engineers/freelancers without literal word-for-word translation.
8. **Checklist Lead-Magnet Outline:** Convert [LONG GUIDE] into a 1-page printable markdown checklist with clear pass/fail criteria readers can apply in 5 minutes.
9. **Content Freshness Refresh:** Audit this published article [TEXT] against current [YEAR] tool interfaces and highlight outdated steps, missing edge cases, and 2 new examples to add.
10. **Programmatic Landing Page Template:** Design a reusable JSON schema + copy template for [N] niche use-case pages (e.g., "CSV Cleaner for [INDUSTRY]") ensuring >=40% unique domain-specific guidance per page.

## Category B: Data Cleanup, Spreadsheet & DataOps (11–20)
11. **CSV Schema Validator:** Inspect these sample CSV headers and 5 rows [DATA]; identify inconsistent data types, missing required fields, delimiter issues, and write a strict validation checklist.
12. **Formula Injection Security Review:** Audit this CSV export function [CODE] against OWASP CSV Formula Injection rules (=, +, -, @, tab, CR/LF, full-width Unicode) and output minimal test payloads.
13. **Fuzzy Deduplication Ruleset:** Given a CRM customer table with [COLUMNS], define deterministic normalization rules (Unicode NFC, phone E.164/09x, lowercased email) and a safe composite deduplication key.
14. **Excel UTF-8 Troubleshooting Script:** Explain step-by-step why Vietnamese diacritics break in Excel CSV imports and write a lightweight utility that prepends UTF-8 BOM without corrupting RFC-4180 quotes.
15. **Regex ReDoS Audit:** Inspect these regular expressions [REGEX LIST] for catastrophic backtracking risks; rewrite each vulnerable pattern into guaranteed linear-time O(n) form with adversarial test strings.
16. **Dirty Phone & Address Normalizer:** Write pure TypeScript unit tests and normalization logic for Vietnamese mobile/landline formats (+84, 84, +840, dot/dash separators) without mutating VND price columns.
17. **SQL Cohort Aggregation:** Write a clean PostgreSQL/Supabase query grouping paid orders by week, market (VN vs GLOBAL), and \`utm_source\`, computing net revenue in VND and USD.
18. **Data Quality Scorecard:** Given before/after cleaning counts [METRICS], generate a concise 4-line executive summary quantifying duplicate removal rate, fixed contacts, and blocked formula risks.
19. **Anki Spaced-Repetition Formatter:** Transform these raw lecture notes [NOTES] into Anki 2.1.54+ Cloze CSV (\`#notetype:Cloze\`, \`{{c1::...}}\`) keeping each card atomic (one fact per deletion).
20. **JSON-to-CSV Flattening Spec:** Design a lossless flattening map for nested webhook payloads [SAMPLE JSON] so finance teams can inspect orders in Excel without losing nested metadata.

## Category C: Customer Onboarding, Documentation & Support (21–30)
21. **3-Step Quickstart Guide:** Rewrite this product README [TEXT] into a 60-second Quickstart showing exact inputs, expected output, and the 1 click required to export results.
22. **License Activation Troubleshooting:** Draft a calm, concise bilingual (VI/EN) troubleshooting response for a customer whose license key failed verification (covering typo, wrong tier, revoked key, and 503 retry).
23. **Checkout Friction Microcopy:** Review our checkout form labels [COPY] and tighten microcopy around VietQR memo accuracy, 3–10s webhook polling, and instant browser Pro activation.
24. **Post-Purchase Welcome Email:** Write a short, plain-text receipt & onboarding email delivering [LICENSE KEY], direct link to \`/store\`, and 3 immediate quick-win workflows for Pro users.
25. **Bug Report Triage Template:** Convert raw user feedback [MESSAGE] into a structured reproduction ticket: Environment, Input, Expected, Actual, Severity, and Proposed Regression Test.
26. **Changelog Release Notes:** Summarize these committed engineering fixes [DIFF/LOG] into clear user-facing release notes grouped by Security Fixes, Bug Fixes, and Pro Upgrades.
27. **API Error Message Clarity:** Rewrite these raw HTTP error payloads [JSON LIST] so each error returns an accurate HTTP status (400/403/404/503) and actionable recovery guidance without leaking internals.
28. **Refund-Prevention Clarity FAQ:** Identify the top 5 pre-purchase doubts for a one-time digital Pro Pass ($4.99 / 49k VND) and draft transparent, zero-hype answers.
29. **In-App Empty State Copy:** Write helpful empty-state instructions and a 1-click "Load Sample Data" prompt for [TOOL NAME] when a user clears the input editor.
30. **Accessibility & Mobile Audit Prompt:** Review this React component [JSX] for keyboard navigation, clear disabled states, contrast, and small-screen layout ergonomics.

## Category D: Ethical Lead Qualification & Community Growth (31–40)
31. **Intent Classifier:** Given a public forum question [POST], score genuine tool-fit intent from 1–10 and flag whether a free browser utility actually solves their problem without spam.
32. **Helpful Non-Spammy Reply Draft:** Draft a 3-sentence reply that fully answers the user's question directly first, then transparently discloses a free tool link only if directly relevant.
33. **Community Case Study Post:** Outline a genuine "How we fixed [REAL BUG] in our browser CSV cleaner" engineering post for Dev.to / Reddit with real code snippets and zero sales pitch.
34. **B2B Cold Outreach Personalization:** Draft a 4-sentence email to a [ROLE, e.g. Freelance Agency / HR Recruiter] referencing one observable workflow bottleneck and offering a free zero-signup tool to test.
35. **UTM Attribution Taxonomy:** Design a clean, consistent \`utm_source\` / \`utm_medium\` / \`utm_campaign\` naming table across SEO blog, Telegram, Dev.to, GitHub, and community replies.
36. **Social Thread Repurposer:** Turn this technical tutorial [ARTICLE] into a 5-post concise thread (1 hook with real takeaway, 3 concrete steps, 1 resource link) with zero fake stats.
37. **Partnership Pitch for Educators:** Draft a short pitch offering free Pro educational keys to university student clubs / IELTS study groups in exchange for honest product feedback.
38. **Objection Handling Matrix:** List the 5 most common objections to buying a small digital toolkit ("Why not use free ChatGPT?") and provide factual speed/privacy/deterministic-output answers.
39. **Testimonial Request Trigger:** Draft a respectful 2-line prompt asking satisfied Pro users (only after a successful export) for honest feedback or a bug report to improve the next release.
40. **Weekly Content Distribution Calendar:** Build a lightweight 3-hours/week solo-founder schedule balancing 1 SEO guide, 2 helpful community answers, and 1 product improvement cycle.

## Category E: P&L Analytics, CRO & Self-Evolution Engineering (41–50)
41. **Weekly Conversion Funnel Audit:** Analyze funnel counts (pageviews -> tool runs -> checkout opens -> paid orders); pinpoint the single largest drop-off step and propose 2 measurable experiments.
42. **Pricing Tier Experiment Matrix:** Compare observed conversion rate and total revenue across 3 candidate price points (29k, 49k, 79k VND / $4.99, $7.99, $12.99) using real checkout logs.
43. **Free-to-Pro Paywall Placement Review:** Evaluate where Pro limits trigger across Tools 1–4; ensure Free users get unmistakable real value before encountering a clear, contextual upgrade CTA.
44. **Webhook Reliability & Idempotency Audit:** Inspect this payment webhook handler [CODE] for duplicate delivery idempotency, signature verification (\`timingSafeEqual\`), amount verification, and race conditions.
45. **Unit Economics & Margin Calculator:** Given monthly infra cost, API cost, payment gateway fees, and order volume [NUMBERS], calculate breakeven order count and net margin per tier.
46. **Security Regression Test Generator:** For every security fix in [CHANGELOG], write a minimal standalone Node regression assertion that fails if the vulnerability is ever reintroduced.
47. **Client Error Telemetry Summarizer:** Cluster incoming \`AUTO_ERROR\` logs from \`data/feedback.json\` by tool, frequency, and stack signature, ranking the top P0 fix to ship first.
48. **Zero-Idle Evolution Prioritizer:** Given 0 open bugs and 4 candidate High-ROI Pro upgrades [LIST], score each by Engineering Effort (1–5), User Value (1–5), and Conversion Lift (1–5), selecting exactly 1.
49. **Performance Budget Check:** Audit bundle size, client-side \`useMemo\` recomputation on large pastes, and API \`Cache-Control\` / \`Referrer-Policy\` / \`nosniff\` headers across all routes.
50. **Monthly Solo-Founder P&L Retrospective:** Generate a structured 1-page monthly review covering Realized Revenue (VND/USD), Direct Costs, Net Profit, Top Converting Tool, and Top 3 Priorities for next month.
`,
  },
];

const TIER_RANK: Record<string, number> = { PRO: 1, KIT: 2, ALL: 3 };

export function getDeliverablesForTier(tier: string): DeliverableFile[] {
  const rank = TIER_RANK[tier] || 0;
  return DELIVERABLES.filter((d) => rank >= TIER_RANK[d.minTier]);
}

export function getDeliverableById(id: string): DeliverableFile | null {
  return DELIVERABLES.find((d) => d.id === id) || null;
}
