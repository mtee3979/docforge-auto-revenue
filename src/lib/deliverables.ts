import { TIER_RANK, normalizeTier, type PaidTier } from "./entitlements";

export interface DeliverableFile {
  id: string;
  filename: string;
  contentType: string;
  minTier: PaidTier;
  category: "career" | "finance" | "freelance" | "automation";
  format: "MD" | "CSV";
  titleVi: string;
  titleEn: string;
  summaryVi: string;
  summaryEn: string;
  content: string;
}

export interface DeliverableMeta {
  id: string;
  filename: string;
  contentType: string;
  minTier: PaidTier;
  category: "career" | "finance" | "freelance" | "automation";
  format: "MD" | "CSV";
  titleVi: string;
  titleEn: string;
  summaryVi: string;
  summaryEn: string;
  byteSize: number;
}

const DELIVERABLES: DeliverableFile[] = [
  // ==========================================================================
  // TIER 1: PRO (2 Production-Grade Files)
  // ==========================================================================
  {
    id: "ats-resume-checklist",
    filename: "DocForge-ATS-Resume-Checklist-VI-EN.md",
    contentType: "text/markdown; charset=utf-8",
    minTier: "PRO",
    category: "career",
    format: "MD",
    titleVi: "Checklist 35 Điểm CV Chuẩn ATS & Báo Giá (Việt + Anh)",
    titleEn: "35-Point ATS Resume & Proposal Verification Checklist (EN + VI)",
    summaryVi: "Khung CV 1 cột sạch chuẩn ATS kèm đủ 35 tiêu chí kiểm tra trước khi nộp hồ sơ hoặc gửi báo giá.",
    summaryEn: "Clean single-column ATS skeleton plus the complete 35-point pre-submit resume & quotation audit.",
    content: `# DocForge AI — ATS Resume Skeleton & 35-Point Checklist (EN + VI)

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
**[Job Title] — [Company Name]** (MM/YYYY – Present)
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
    id: "freelance-invoice-pack",
    filename: "DocForge-Freelance-Proposal-And-Payment-Checklist.md",
    contentType: "text/markdown; charset=utf-8",
    minTier: "PRO",
    category: "freelance",
    format: "MD",
    titleVi: "Cẩm Nang Báo Giá, Hợp Đồng Ngắn & Thu Tiền An Toàn (VN + Global)",
    titleEn: "Freelance Quotation, Scope Defense & Fast-Payment Playbook",
    summaryVi: "Mẫu điều khoản In-Scope/Out-of-Scope, chia đợt 50/50, kịch bản nhắc thanh toán lịch sự và checklist chống quỵt tiền.",
    summaryEn: "Complete milestone billing guide, scope-creep defense clauses, VietQR/PayPal/Solana checks, and polite follow-up scripts.",
    content: `# DocForge AI — Freelance Quotation, Scope Defense & Fast-Payment Playbook (VI + EN)

## 1. Standard Payment Milestones (Zero Bad-Debt Structure)
- **Projects under 5,000,000 VND / $250 USD:** 100% upfront OR 50% deposit before kickoff + 50% before final source handoff.
- **Projects 5,000,000–30,000,000 VND / $250–$1,500 USD:** 50% deposit to lock calendar -> 30% upon staging/preview approval -> 20% prior to raw files / repo transfer.
- **Retainer / Monthly Maintenance:** 100% prepaid on the 1st business day of each billing cycle.
- **Golden Rule:** Always demo on a staging link or watermarked preview BEFORE requesting final balance; deliver editable source files immediately AFTER confirmed clearing.

## 2. Mandatory Quotation Fields (Copy-Paste Clause Block)
1. **In-Scope Deliverables:** Exact file formats, page/screen counts, features, and measurable acceptance criteria.
2. **Explicit Out-of-Scope:** Third-party paid licenses, stock assets, hosting fees, copywriting, and post-handoff feature requests.
3. **Revision Cap:** Maximum 2 consolidated rounds of revisions included; additional rounds billed at [Rate]/hour or fixed change-order.
4. **Dependency-Linked Timeline:** "Estimated delivery is [X] business days starting from the date BOTH the 50% deposit AND all required client materials are received."
5. **Payment Details:** Exact VietQR (Bank ID, Account No, Holder Name, Invoice Memo) for Vietnam OR PayPal/Wise/Solana USDC instructions for International clients.
6. **Quote Validity & IP Transfer:** Quotation valid for 14 calendar days. Full commercial IP transfers upon receipt of 100% cleared payment.

## 3. Scope-Creep Change Order Script (VI + EN)

### Tiếng Việt (Lịch sự, dứt khoát)
> Chào anh/chị [Tên], hạng mục [Mô tả yêu cầu mới] rất hợp lý để tăng hiệu quả dự án. Vì phần này nằm ngoài phạm vi báo giá gốc #[Mã báo giá], em xin gửi phụ lục bổ sung:
> - **Phạm vi thêm:** [Chi tiết]
> - **Chi phí phát sinh:** [Số tiền] VNĐ
> - **Thời gian cộng thêm:** +[X] ngày làm việc
> Anh/chị xác nhận "Đồng ý" giúp em để em triển khai song song ngay nhé!

### English (Firm & Professional)
> Hi [Client Name], adding [New Requirement] makes total sense. Because this falls outside the original scope of Quotation #[InvoiceNo], here is a quick change order so we keep the main timeline on track:
> - **Additional Scope:** [Specific deliverable]
> - **Fee:** $[Amount] USD
> - **Timeline Adjustment:** +[X] business days
> Reply "Approved" and I will slot it into the sprint right away.

## 4. Invoice Verification Checklist Before Sending PDF
- [ ] Seller name, contact email, and client legal/company name spelled accurately.
- [ ] Unique sequential invoice number (e.g., \`INV-2026-014\`) matches the VietQR / PayPal / Solana Memo verbatim.
- [ ] Every line item shows Quantity * Unit Price = exact Subtotal; Discount % and VAT % reconcile to the final Grand Total.
- [ ] Test-scan the embedded VietQR / Solana Pay QR with your own banking/wallet app to verify recipient account, amount, and memo pre-fill correctly.
- [ ] Export watermark-free PDF (Pro) and send with a clear 3-line payment summary in the email body.

## 5. Polite Overdue Payment Follow-Up Cadence
- **Day +1 after due date (Friendly Reminder):** "Hi [Name], quick reminder that Invoice #[No] ([Amount]) was due yesterday. Re-attaching the PDF + VietQR for convenience. Let me know if you need anything else!"
- **Day +5 (Firm Confirmation):** "Hi [Name], checking in on Invoice #[No] (5 days overdue). Could you confirm the scheduled transfer date so I can update our accounting sheet?"
- **Day +10 (Work Pause Notice):** "Hi [Name], per our quotation terms, work on the next milestone / source transfer is paused until Invoice #[No] is settled. Once cleared, we will resume immediately."
`,
  },

  // ==========================================================================
  // TIER 2: KIT (+3 Production-Grade Files -> 5 Total Files)
  // ==========================================================================
  {
    id: "bilingual-ats-resume-pack",
    filename: "DocForge-Bilingual-ATS-Resume-Templates-EN-VI.md",
    contentType: "text/markdown; charset=utf-8",
    minTier: "KIT",
    category: "career",
    format: "MD",
    titleVi: "Bộ 3 Mẫu CV Chuẩn ATS Song Ngữ (Anh + Việt) & Ngân Hàng 60 Động Từ XYZ",
    titleEn: "3 Bilingual ATS Resume Templates (EN + VI) & 60 Google XYZ Action Verbs",
    summaryVi: "3 bộ mẫu CV hoàn chỉnh theo nhóm ngành (Kỹ sư/IT, Dữ liệu/Phân tích, Freelance/Sản phẩm) bản Anh & Việt + mẫu Cover Letter.",
    summaryEn: "3 complete role-tailored ATS resumes in English & Vietnamese (Engineering, Data/BI, Product/Freelance) + 60 XYZ verbs & cover letters.",
    content: `# DocForge AI — Bilingual ATS Resume Templates (EN + VI) & Action Verb Bank

## Template 1A (English): Software / Automation / Full-Stack Engineer

**NGUYEN VAN MINH**
Ho Chi Minh City, Vietnam | minh.engineer@domain.com | +84 912 345 678 | github.com/yourhandle | linkedin.com/in/yourhandle

### PROFESSIONAL SUMMARY
Software & Automation Engineer with [X]+ years building TypeScript/Next.js web applications, Python ETL pipelines, and automated webhook/API systems. Focused on deterministic testing, security hardening, and measurable cycle-time reduction.

### TECHNICAL SKILLS
- **Languages:** TypeScript, JavaScript (ES2023), Python, SQL, C#
- **Frameworks & Web:** Next.js 15, React 19, Node.js, REST APIs, JSON-RPC 2.0, Tailwind CSS
- **Data & Cloud:** PostgreSQL, Supabase, GitHub Actions CI/CD, Vercel, Docker, Git
- **Quality & Security:** Unit & E2E Testing, OWASP Input Sanitization, HMAC-SHA256 Auth, Idempotent Webhooks

### EXPERIENCE
**Full-Stack Automation Engineer — [Company / Studio Name]** (MM/YYYY – Present)
- Architected an automated payment & license fulfillment pipeline (VietQR, PayPal, Webhooks), reducing manual order verification from 15 minutes to under 5 seconds with zero replay defects.
- Built a browser-side CSV/Excel data cleaner processing 10,000+ rows with RFC-4180 parsing and OWASP formula neutralization, cutting client data prep time by 65%.
- Authored 80+ automated regression tests integrated into GitHub Actions CI, blocking 100% of schema and security regressions prior to deployment.

**Junior Software Developer — [Previous Company]** (MM/YYYY – MM/YYYY)
- Developed RESTful reporting endpoints and PostgreSQL queries supporting 1,200+ weekly active users with 99.9% uptime.
- Refactored legacy export scripts into UTF-8 BOM Excel-safe CSV modules, eliminating Vietnamese diacritic support tickets by 100%.

### PROJECTS
**DocForge Productivity & Payment Automation Suite** — github.com/yourhandle/project
- Engineered 4 client-side productivity tools and an MCP JSON-RPC 2.0 server with zero recurring cloud cost on Vercel + GitHub Actions.

### EDUCATION
**B.Eng. in [Major] — [University Name]** (YYYY – YYYY) | GPA: [X.X/4.0]

---

## Template 1B (Tiếng Việt): Kỹ Sư Phần Mềm / Tự Động Hóa

**NGUYỄN VĂN MINH**
TP. Hồ Chí Minh | minh.engineer@domain.com | 0912 345 678 | github.com/yourhandle | linkedin.com/in/yourhandle

### TÓM TẮT NGHỀ NGHIỆP
Kỹ sư Phần mềm & Tự động hóa với [X]+ năm kinh nghiệm xây dựng hệ thống Web (TypeScript/Next.js), luồng xử lý dữ liệu (Python/SQL) và tích hợp Webhook/API tự động. Thế mạnh về kiểm thử tự động, bảo mật dữ liệu và tối ưu chi phí vận hành.

### KỸ NĂNG CHUYÊN MÔN
- **Ngôn ngữ lập trình:** TypeScript, JavaScript, Python, SQL, C#
- **Nền tảng & API:** Next.js, React, Node.js, REST API, Webhook, JSON-RPC
- **Cơ sở dữ liệu & Cloud:** PostgreSQL, Supabase, Vercel, GitHub Actions CI/CD, Git
- **Kiểm thử & Bảo mật:** Kiểm thử E2E, Phòng chống OWASP CSV/XSS, Xác thực HMAC-SHA256

### KINH NGHIỆM LÀM VIỆC
**Kỹ sư Tự động hóa & Full-Stack — [Tên Công Ty]** (MM/YYYY – Hiện tại)
- Thiết kế hệ thống đối soát thanh toán VietQR/PayPal tự động qua Webhook, giảm thời gian xử lý đơn hàng từ 15 phút xuống dưới 5 giây với 0 lỗi trùng lặp.
- Xây dựng công cụ làm sạch dữ liệu Excel/CSV xử lý 10.000+ dòng chuẩn UTF-8 BOM không lỗi font tiếng Việt, tiết kiệm 65% thời gian chuẩn bị dữ liệu mỗi tuần.
- Triển khai bộ 80+ bài kiểm thử hồi quy tự động trên GitHub Actions, đảm bảo 0 lỗi nghiêm trọng khi phát hành bản cập nhật mới.

### DỰ ÁN NỔI BẬT
**Bộ Công Cụ Tự Động Hóa DocForge AI** — github.com/yourhandle/project
- Xây dựng 4 công cụ trình duyệt và máy chủ MCP JSON-RPC 2.0 vận hành 0đ hạ tầng trên Vercel + GitHub Actions.

### HỌC VẤN & CHỨNG CHỈ
**Đại học [Tên Trường]** — Ngành [Chuyên ngành] (YYYY – YYYY) | GPA: [X.X/4.0]

---

## Template 2 (EN + VI): Data Analyst / Business Operations / Excel Automation

**TRAN THI LINH**
Ha Noi, Vietnam | linh.analyst@domain.com | +84 988 123 456 | linkedin.com/in/linh-data

### PROFESSIONAL SUMMARY / TÓM TẮT
Data & Operations Analyst specializing in SQL, Power BI, Python, and automated Excel P&L/KPI reporting. Experienced in turning raw CRM/ERP exports into clean executive dashboards that improve conversion rates and forecast accuracy.

### CORE COMPETENCIES
- **Analytics & BI:** SQL (PostgreSQL/BigQuery), Power BI (DAX), Excel (Power Query, Pivot, Dynamic Arrays), Python (pandas)
- **Business Ops:** P&L Modeling, Conversion Funnel Analytics, Cohort Retention, CRM Data Hygiene, Forecasting

### EXPERIENCE HIGHLIGHTS (GOOGLE XYZ FORMAT)
- Automated weekly P&L and sales funnel reconciliation across 4 channels using SQL and Power Query, saving 8 hours/week and cutting reporting discrepancies by 92%.
- Audited and deduplicated a 45,000-row CRM contact database (normalizing +84 phones and fixing domain typos), lifting email campaign deliverability from 84% to 97.5%.
- Built a pricing-tier sensitivity dashboard comparing 3 SKU tiers, identifying an upsell bundle strategy that increased average order value by 28%.

---

## Template 3 (EN + VI): Freelance Consultant / Product & Growth Generalist

**LE HOANG NAM**
Da Nang, Vietnam (Remote Worldwide) | nam.studio@domain.com | +84 909 222 333 | portfolio.yourdomain.com

### VALUE PROPOSITION
Independent Product & Growth Consultant helping B2B/SaaS founders ship high-converting landing pages, automated lead-capture funnels, and clean operational dashboards on tight budgets.

### SELECTED CLIENT ENGAGEMENTS
- **SaaS Checkout & Funnel Optimization:** Redesigned a 3-tier pricing matrix and automated VietQR/PayPal fulfillment flow, raising checkout completion rate by 31%.
- **Programmatic SEO & Inbound Growth:** Published 25 search-intent bilingual technical guides with JSON-LD schema, growing non-paid organic visits by 3.4x in 90 days.
- **Operations & P&L Telemetry:** Delivered an automated monthly P&L + KPI workbook with zero manual copy-paste, giving founders real-time unit margin visibility.

---

## 60 Google XYZ Strong Action Verbs Bank (Categorized EN + VI)

### Build & Engineering (Xây dựng & Kỹ thuật)
1. Architected (Kiến trúc) | 2. Built (Xây dựng) | 3. Engineered (Thiết kế kỹ thuật) | 4. Developed (Phát triển) | 5. Implemented (Triển khai) | 6. Deployed (Phát hành) | 7. Integrated (Tích hợp) | 8. Migrated (Chuyển đổi hệ thống) | 9. Refactored (Tái cấu trúc) | 10. Automated (Tự động hóa) | 11. Shipped (Bàn giao sản phẩm) | 12. Configured (Cấu hình)

### Optimization & Cost Reduction (Tối ưu & Giảm chi phí)
13. Optimized (Tối ưu hóa) | 14. Reduced (Giảm thiểu) | 15. Cut (Cắt giảm) | 16. Eliminated (Loại bỏ) | 17. Streamlined (Tinh gọn) | 18. Accelerated (Tăng tốc) | 19. Consolidated (Hợp nhất) | 20. Minimized (Tối thiểu hóa) | 21. Stabilized (Ổn định hóa) | 22. Hardened (Gia cố bảo mật) | 23. Resolved (Khắc phục) | 24. Remediated (Xử lý lỗ hổng)

### Growth, Revenue & Analytics (Tăng trưởng & Dữ liệu)
25. Increased (Gia tăng) | 26. Generated (Tạo ra doanh thu) | 27. Grew (Tăng trưởng) | 28. Boosted (Thúc đẩy) | 29. Quantified (Định lượng) | 30. Forecasted (Dự báo) | 31. Modeled (Mô hình hóa) | 32. Audited (Kiểm toán) | 33. Benchmarked (Đối chuẩn) | 34. Segmented (Phân khúc) | 35. Validated (Kiểm chứng) | 36. Diagnosed (Chẩn đoán)

### Leadership & Execution (Lãnh đạo & Phối hợp)
37. Led (Dẫn dắt) | 38. Directed (Điều phối) | 39. Spearheaded (Khởi xướng) | 40. Owned (Chịu trách nhiệm trọn gói) | 41. Delivered (Hoàn tất bàn giao) | 42. Coordinated (Phối hợp) | 43. Mentored (Hướng dẫn) | 44. Standardized (Chuẩn hóa) | 45. Documented (Tài liệu hóa) | 46. Presented (Trình bày) | 47. Negotiated (Đàm phán) | 48. Aligned (Đồng bộ mục tiêu)

### Quality, Reliability & Operations (Chất lượng & Vận hành)
49. Verified (Xác thực) | 50. Tested (Kiểm thử) | 51. Monitored (Giám sát) | 52. Safeguarded (Bảo vệ) | 53. Enforced (Áp dụng chuẩn) | 54. Deduplicated (Khử trùng lặp) | 55. Normalized (Chuẩn hóa dữ liệu) | 56. Reconciled (Đối soát) | 57. Scheduled (Lập lịch tự động) | 58. Maintained (Vận hành duy trì) | 59. Upgraded (Nâng cấp) | 60. Scaled (Mở rộng quy mô)

---

## Cover Letter & Recruiter Follow-Up Scripts (EN + VI)

### Short High-Response Application Email (English)
> Subject: Application for [Role Title] — [Your Name] ([Top Skill 1] / [Top Skill 2])
>
> Hi [Hiring Manager / Team],
>
> I am applying for the [Role Title] position. Over the past [X] years, I have focused on [Core JD Requirement 1] and [Core JD Requirement 2] — most recently [1-sentence Google XYZ proof with metric].
>
> Attached is my tailored ATS resume, and you can inspect live examples of my work at [Portfolio/GitHub URL]. I would welcome a quick 15-minute call next week to discuss how I can help with [Specific Team Goal].
>
> Best regards,
> [Your Name] | [Phone] | [LinkedIn]

### Email Ứng Tuyển Gọn Sắc (Tiếng Việt)
> Tiêu đề: Ứng tuyển vị trí [Tên Vị Trí] — [Họ Tên] ([Kỹ năng chính 1] & [Kỹ năng chính 2])
>
> Kính gửi Anh/Chị bộ phận Tuyển dụng [Tên Công Ty],
>
> Em xin gửi hồ sơ ứng tuyển vị trí [Tên Vị Trí]. Với nền tảng [X] năm thực chiến về [Kỹ năng JD 1] và [Kỹ năng JD 2], em vừa trực tiếp triển khai [1 câu kết quả có con số cụ thể theo chuẩn Google XYZ].
>
> Em đính kèm CV chuẩn ATS cùng link sản phẩm thực tế tại [Link GitHub/Portfolio]. Rất mong có cơ hội trao đổi thêm trong buổi phỏng vấn gần nhất.
>
> Trân trọng,
> [Họ Tên] | [Số điện thoại] | [LinkedIn]
`,
  },
  {
    id: "pnl-spreadsheet-template",
    filename: "DocForge-Monthly-PnL-And-Funnel-Tracker.csv",
    contentType: "text/csv; charset=utf-8",
    minTier: "KIT",
    category: "finance",
    format: "CSV",
    titleVi: "Bảng Tính P&L & Phễu Doanh Thu Có Công Thức Excel Sống (UTF-8)",
    titleEn: "Live-Formula Monthly P&L & Funnel Excel Tracker (UTF-8 BOM CSV)",
    summaryVi: "Mẫu Excel 12 tháng + đa kênh có sẵn công thức tính Tổng Doanh Thu quy đổi VNĐ, Tổng Chi Phí, Lợi Nhuận Ròng, Biên LN % và Tỷ lệ chuyển đổi %.",
    summaryEn: "Ready-to-use Excel CSV workbook with live formulas for FX-adjusted Revenue, Total Cost, Net Profit, Net Margin %, Conversion Rate % & TOTAL row.",
    content: [
      "\uFEFFMonth,Channel,Traffic_Visitors,Tool_Runs,Checkout_Opens,Paid_Orders,Revenue_VND,Revenue_USD,FX_Rate_VND,Total_Revenue_VND,API_Cost_VND,Cloud_Cost_VND,Marketing_Cost_VND,Payment_Fee_VND,Total_Cost_VND,Net_Profit_VND,Net_Margin_Pct,Conversion_Rate_Pct,Notes",
      '2026-01,Organic SEO,0,0,0,0,0,0,25500,"=G2+H2*I2",0,0,0,0,"=SUM(K2:N2)","=J2-O2","=IF(J2>0,ROUND(P2/J2*100,1),0)","=IF(E2>0,ROUND(F2/E2*100,1),0)",Enter actual monthly SEO metrics exported from /dashboard',
      '2026-01,Telegram / Social,0,0,0,0,0,0,25500,"=G3+H3*I3",0,0,0,0,"=SUM(K3:N3)","=J3-O3","=IF(J3>0,ROUND(P3/J3*100,1),0)","=IF(E3>0,ROUND(F3/E3*100,1),0)",Track via ?utm_source=telegram',
      '2026-01,Dev.to / Blog,0,0,0,0,0,0,25500,"=G4+H4*I4",0,0,0,0,"=SUM(K4:N4)","=J4-O4","=IF(J4>0,ROUND(P4/J4*100,1),0)","=IF(E4>0,ROUND(F4/E4*100,1),0)",Track via ?utm_source=devto',
      '2026-01,Direct / Referral,0,0,0,0,0,0,25500,"=G5+H5*I5",0,0,0,0,"=SUM(K5:N5)","=J5-O5","=IF(J5>0,ROUND(P5/J5*100,1),0)","=IF(E5>0,ROUND(F5/E5*100,1),0)",Track via ?utm_source=direct',
      '2026-02,Organic SEO,0,0,0,0,0,0,25500,"=G6+H6*I6",0,0,0,0,"=SUM(K6:N6)","=J6-O6","=IF(J6>0,ROUND(P6/J6*100,1),0)","=IF(E6>0,ROUND(F6/E6*100,1),0)",Duplicate channel rows per month as needed',
      '2026-03,Organic SEO,0,0,0,0,0,0,25500,"=G7+H7*I7",0,0,0,0,"=SUM(K7:N7)","=J7-O7","=IF(J7>0,ROUND(P7/J7*100,1),0)","=IF(E7>0,ROUND(F7/E7*100,1),0)",Q1 closing reconciliation',
      '2026-04,Organic SEO,0,0,0,0,0,0,25500,"=G8+H8*I8",0,0,0,0,"=SUM(K8:N8)","=J8-O8","=IF(J8>0,ROUND(P8/J8*100,1),0)","=IF(E8>0,ROUND(F8/E8*100,1),0)",Q2 start',
      '2026-05,Organic SEO,0,0,0,0,0,0,25500,"=G9+H9*I9",0,0,0,0,"=SUM(K9:N9)","=J9-O9","=IF(J9>0,ROUND(P9/J9*100,1),0)","=IF(E9>0,ROUND(F9/E9*100,1),0)",Mid-Q2 tracking',
      '2026-06,Organic SEO,0,0,0,0,0,0,25500,"=G10+H10*I10",0,0,0,0,"=SUM(K10:N10)","=J10-O10","=IF(J10>0,ROUND(P10/J10*100,1),0)","=IF(E10>0,ROUND(F10/E10*100,1),0)",H1 closing summary',
      '2026-07,Organic SEO,0,0,0,0,0,0,25500,"=G11+H11*I11",0,0,0,0,"=SUM(K11:N11)","=J11-O11","=IF(J11>0,ROUND(P11/J11*100,1),0)","=IF(E11>0,ROUND(F11/E11*100,1),0)",Q3 start',
      '2026-08,Organic SEO,0,0,0,0,0,0,25500,"=G12+H12*I12",0,0,0,0,"=SUM(K12:N12)","=J12-O12","=IF(J12>0,ROUND(P12/J12*100,1),0)","=IF(E12>0,ROUND(F12/E12*100,1),0)",Mid-Q3 tracking',
      '2026-09,Organic SEO,0,0,0,0,0,0,25500,"=G13+H13*I13",0,0,0,0,"=SUM(K13:N13)","=J13-O13","=IF(J13>0,ROUND(P13/J13*100,1),0)","=IF(E13>0,ROUND(F13/E13*100,1),0)",Q3 closing reconciliation',
      '2026-10,Organic SEO,0,0,0,0,0,0,25500,"=G14+H14*I14",0,0,0,0,"=SUM(K14:N14)","=J14-O14","=IF(J14>0,ROUND(P14/J14*100,1),0)","=IF(E14>0,ROUND(F14/E14*100,1),0)",Q4 start',
      '2026-11,Organic SEO,0,0,0,0,0,0,25500,"=G15+H15*I15",0,0,0,0,"=SUM(K15:N15)","=J15-O15","=IF(J15>0,ROUND(P15/J15*100,1),0)","=IF(E15>0,ROUND(F15/E15*100,1),0)",Peak season tracking',
      '2026-12,Organic SEO,0,0,0,0,0,0,25500,"=G16+H16*I16",0,0,0,0,"=SUM(K16:N16)","=J16-O16","=IF(J16>0,ROUND(P16/J16*100,1),0)","=IF(E16>0,ROUND(F16/E16*100,1),0)",Annual closing audit',
      'TOTAL,All Channels,"=SUM(C2:C16)","=SUM(D2:D16)","=SUM(E2:E16)","=SUM(F2:F16)","=SUM(G2:G16)","=SUM(H2:H16)","=IF(H17>0,ROUND((J17-G17)/H17,0),ROUND(AVERAGE(I2:I16),0))","=SUM(J2:J16)","=SUM(K2:K16)","=SUM(L2:L16)","=SUM(M2:M16)","=SUM(N2:N16)","=SUM(O2:O16)","=SUM(P2:P16)","=IF(J17>0,ROUND(P17/J17*100,1),0)","=IF(E17>0,ROUND(F17/E17*100,1),0)",Live summary row — opens cleanly in Excel & Google Sheets',
    ].join("\r\n") + "\r\n",
  },
  {
    id: "kpi-budget-task-tracker",
    filename: "DocForge-Career-Freelance-KPI-Budget-Tracker.csv",
    contentType: "text/csv; charset=utf-8",
    minTier: "KIT",
    category: "finance",
    format: "CSV",
    titleVi: "Bảng Quản Lý Dự Án Freelance, Dòng Tiền 50/50 & KPI Tuần (Excel UTF-8)",
    titleEn: "Freelance Project Pipeline, 50/50 Cashflow & Weekly KPI Workbook (CSV)",
    summaryVi: "Theo dõi hợp đồng khách hàng, tiền cọc 50%, số dư còn phải thu, trích lập thuế 10% và chỉ số hoàn thành KPI hàng tuần có công thức tự động.",
    summaryEn: "Track client engagements, 50% deposit vs balance due, 10% tax reserve, net take-home cashflow, and weekly KPI completion % with live Excel formulas.",
    content: [
      "\uFEFFProject_ID,Client_Or_Goal,Category,Status,Contract_Value_VND,Deposit_Pct,Deposit_Due_VND,Deposit_Paid_VND,Balance_Due_VND,Direct_Expense_VND,Tax_Reserve_10Pct_VND,Net_TakeHome_VND,Hours_Estimated,Hours_Actual,Effective_Hourly_VND,Due_Date,Notes",
      'PRJ-001,Example Client A (Replace),Freelance Web,IN_PROGRESS,0,50,"=ROUND(E2*F2/100,0)",0,"=E2-H2",0,"=ROUND(E2*0.10,0)","=E2-J2-K2",0,0,"=IF(N2>0,ROUND(L2/N2,0),0)",2026-12-31,Fill Contract_Value_VND & Hours_Actual to compute live hourly rate',
      'PRJ-002,Example Client B (Replace),Data Cleanup,PROPOSAL,0,50,"=ROUND(E3*F3/100,0)",0,"=E3-H3",0,"=ROUND(E3*0.10,0)","=E3-J3-K3",0,0,"=IF(N3>0,ROUND(L3/N3,0),0)",2026-12-31,Track 50% upfront deposit before starting delivery',
      'PRJ-003,Example Client C (Replace),Automation Setup,QUOTED,0,50,"=ROUND(E4*F4/100,0)",0,"=E4-H4",0,"=ROUND(E4*0.10,0)","=E4-J4-K4",0,0,"=IF(N4>0,ROUND(L4/N4,0),0)",2026-12-31,Link exact Invoice ID to VietQR/PayPal memo',
      'PRJ-004,Monthly Retainer (Replace),Maintenance,PLANNED,0,100,"=ROUND(E5*F5/100,0)",0,"=E5-H5",0,"=ROUND(E5*0.10,0)","=E5-J5-K5",0,0,"=IF(N5>0,ROUND(L5/N5,0),0)",2026-12-31,100% prepaid on 1st business day of cycle',
      'PRJ-005,Consulting Sprint (Replace),Advisory & Audit,PLANNED,0,50,"=ROUND(E6*F6/100,0)",0,"=E6-H6",0,"=ROUND(E6*0.10,0)","=E6-J6-K6",0,0,"=IF(N6>0,ROUND(L6/N6,0),0)",2026-12-31,Track billable consulting hours cleanly without skewing hourly rate',
      'TOTAL,Portfolio Summary,ALL,SUMMARY,"=SUM(E2:E6)","=IF(E7>0,ROUND(G7/E7*100,1),0)","=SUM(G2:G6)","=SUM(H2:H6)","=SUM(I2:I6)","=SUM(J2:J6)","=SUM(K2:K6)","=SUM(L2:L6)","=SUM(M2:M6)","=SUM(N2:N6)","=IF(N7>0,ROUND(L7/N7,0),0)",-,Live portfolio cashflow weighted deposit % & effective hourly rate',
    ].join("\r\n") + "\r\n",
  },

  // ==========================================================================
  // TIER 3: ALL (+4 Production-Grade Files -> 9 Total Files)
  // ==========================================================================
  {
    id: "cloud-automation-architecture",
    filename: "DocForge-Zero-Cost-Cloud-Automation-Architecture.md",
    contentType: "text/markdown; charset=utf-8",
    minTier: "ALL",
    category: "automation",
    format: "MD",
    titleVi: "Tài Liệu Kiến Trúc Hệ Thống Tự Động Hóa 0 Đồng (GitHub Actions + Vercel + Supabase)",
    titleEn: "Zero-Cost Cloud Automation Architecture Blueprint (GitHub Actions + Vercel + Supabase)",
    summaryVi: "Thiết kế chi tiết hệ thống SaaS bán hàng & giao key 24/7 chi phí hạ tầng 0đ: kiến trúc HMAC-SHA256, đối soát Webhook chống replay và cổng QA Six Sigma.",
    summaryEn: "End-to-end $0/mo production SaaS blueprint: stateless HMAC-SHA256 licensing, idempotent multi-rail webhooks, SEO/Lead crons & Six Sigma QA gates.",
    content: `# DocForge AI — Zero-Cost Cloud Automation Architecture Blueprint

## 1. System Topology ($0/Month Production Stack)

\`\`\`text
                    +-------------------------------------------+
                    |   GitHub Actions Cron Runners (Free Tier) |
                    |  - SEO Guide Generator (every 24h)        |
                    |  - Security & Quality Self-Audit (G1-G5)  |
                    |  - Opportunity / Lead Radar (every 6h)    |
                    +---------------------+---------------------+
                                          | git push / API
                                          v
+-------------------+         +-----------+-----------+         +------------------------+
|  Browser Clients  | <-----> |  Vercel Serverless    | <-----> | Supabase PostgreSQL    |
|  - 4 Local Tools  |  HTTPS  |  Next.js 15 App/API   |  REST   | (Free Tier Persistence)|
|  - Zero API Cost  |         |  - /api/orders        |         | - orders (unique txId) |
|  - Offline QR Gen |         |  - /api/license/verify|         | - licenses (revocation)|
+-------------------+         |  - /api/download      |         | - analytics_events     |
                              |  - /api/mcp (JSON-RPC)|         +------------------------+
                              +-----------+-----------+
                                          ^
                     Signed Webhooks / On-Chain RPC Verification
             +----------------------------+----------------------------+
             |                            |                            |
   VietQR / Casso / SePay /      PayPal / Gumroad Webhooks     Solana Devnet RPC
   PayOS (VN Bank VND)           (Global USD Card/PayPal)      (USDC + SPL Memo)
\`\`\`

## 2. Stateless Cryptographic Licensing (HMAC-SHA256)
- **Format:** \`DFPRO-<TIER>-<NONCE6>-<SIG8>\` where \`TIER\` in \`{PRO, KIT, ALL}\`.
- **Nonce derivation:** \`SHA-256(orderCode + ":" + productId + ":" + APP_SECRET).slice(0, 6)\` (deterministic per order so webhook retries never mint conflicting keys).
- **Signature:** \`HMAC-SHA256(APP_SECRET, "DFPRO-" + TIER + "-" + NONCE6).slice(0, 8)\`.
- **Verification rules:**
  1. Strict regex match + constant-time \`crypto.timingSafeEqual\` check against recomputed HMAC.
  2. Tier isolation enforced server-side on \`/api/download\`, \`/api/license/verify\`, and \`/api/mcp\`.
  3. Revocation check against \`licenses.active\`, failing closed with HTTP \`503\` if DB is unreachable (never granting access on DB error, and never wiping localStorage on client during transient 5xx!).

## 3. Idempotent Multi-Rail Payment & Anti-Replay Pattern
Every payment webhook (\`/api/webhooks/casso\`, \`/api/webhooks/paypal\`, \`/api/webhooks/gumroad\`) AND on-chain verifier (\`/api/solana/verify\`) enforces 6 strict security invariants:
1. **Fail-Closed Auth:** Constant-time SHA-256 digest comparison for webhook secrets; fail-closed in \`NODE_ENV=production\` if secret is unset.
2. **Typed Order Codes:** \`DF + Market(V|G|S) + Tier(P|K|A) + Time2 + Rand5\` using unambiguous Base32 (omitting \`0/O/1/I\`). Enables cold-start serverless recovery AND blocks cross-market arbitrage (e.g. trying to settle a Global USD order via a cheap VND transfer).
3. **Strict Positive Amount Parsing:** Reject \`NaN\`, \`Infinity\`, \`<= 0\`, malformed strings, and non-matching currencies; compare exact integer VND or exact USD cents / BigInt micro-USDC.
4. **Atomic Compare-And-Set (CAS):** \`PATCH orders?order_code=eq.<CODE>&status=eq.PENDING\` guarantees a single order can only transition \`PENDING -> PAID\` once even under concurrent webhook deliveries.
5. **Anti-Replay Unique \`provider_tx_id\`:** Every bank reference / PayPal capture ID / Gumroad sale ID / Solana tx signature is bound to at most one order (HTTP \`409 TX_REPLAY\` on cross-order reuse; HTTP \`200 alreadyPaid: true\` on legitimate idempotent retry for the same order).
6. **Refund / Chargeback Filtering:** Explicit allowlist of completed payment events; refunds, disputes, and outgoing transfers (\`transferType !== "in"\`) are ignored cleanly.

## 4. Security Hardening & Caching Headers
- Every authenticated or license-bearing API route returns:
  - \`Cache-Control: no-store\` (or \`private, no-store\` for file downloads)
  - \`Referrer-Policy: no-referrer\`
  - \`X-Content-Type-Options: nosniff\` on file attachments
- All user-generated CSV exports enforce OWASP CSV Formula Injection Defense (neutralizing leading \`=\`, \`+\`, \`-\`, \`@\`, control chars, zero-width Unicode \`\\p{Cf}\`, and full-width Unicode while preserving negative numbers like \`-125.50\`).
- All standalone HTML exports strictly HTML-escape every interpolated string and never inject raw unescaped HTML into DOM sinks.

## 5. Production Deployment Runbook (15-Minute Checklist)
1. **Create Supabase Free Project:** Run \`supabase/schema.sql\` to create \`orders\`, \`licenses\`, \`analytics_events\`, \`feedback\`, and \`subscribers\` with unique index on \`orders(provider_tx_id)\`.
2. **Configure Vercel Environment Variables:**
   - Core: \`NEXT_PUBLIC_SITE_URL\`, \`APP_SECRET\` (32+ random chars), \`ADMIN_PASSWORD\`, \`SUPABASE_URL\`, \`SUPABASE_SERVICE_ROLE_KEY\`.
   - VN Rail: \`NEXT_PUBLIC_VIETQR_BANK_ID\`, \`NEXT_PUBLIC_VIETQR_ACCOUNT_NO\`, \`NEXT_PUBLIC_VIETQR_ACCOUNT_NAME\`, \`CASSO_WEBHOOK_SECRET\`.
   - Global Rail: \`NEXT_PUBLIC_PAYPAL_ME_URL\`, \`PAYPAL_WEBHOOK_TOKEN\`, optional \`NEXT_PUBLIC_GUMROAD_PRO_URL\` / \`NEXT_PUBLIC_GUMROAD_BUNDLE_URL\` / \`NEXT_PUBLIC_GUMROAD_ALL_URL\`, \`GUMROAD_SELLER_ID\`, \`GUMROAD_WEBHOOK_TOKEN\`.
   - Solana Devnet Rail: \`NEXT_PUBLIC_SOLANA_RECIPIENT_WALLET\`, optional \`SOLANA_RPC_URL\` (Helius Devnet).
3. **Connect Webhooks:** Point Casso/SePay/PayOS to \`/api/webhooks/casso\`, PayPal to \`/api/webhooks/paypal\`, Gumroad Ping to \`/api/webhooks/gumroad\`.
4. **Verify Before Launch:** Run \`npx tsc --noEmit\`, \`npm run build\`, and all automated E2E audit suites (\`audit:m1\`, \`audit:payments\`, \`audit:solana\`, \`audit:packages\`).
`,
  },
  {
    id: "github-actions-starter-pack",
    filename: "DocForge-Automation-Workflows-And-Webhook-Templates.md",
    contentType: "text/markdown; charset=utf-8",
    minTier: "ALL",
    category: "automation",
    format: "MD",
    titleVi: "Bộ Mẫu GitHub Actions (.yml), SQL Supabase, Cấu Hình MCP & Script Test Webhook",
    titleEn: "Ready-to-Deploy GitHub Actions (.yml), Supabase SQL, MCP Config & Webhook Test Pack",
    summaryVi: "Copy-paste dùng ngay: workflow CI/CD tự audit bảo mật, cron SEO hàng ngày, schema SQL chống replay, cấu hình Claude/Cursor MCP và lệnh curl test thanh toán.",
    summaryEn: "Copy-paste production templates: GitHub Actions security & SEO crons, atomic Supabase DDL, Claude/Cursor MCP config & webhook verification curls.",
    content: `# DocForge AI — Production Automation Workflows, SQL & MCP Starter Pack

## 1. GitHub Actions: Zero-Regression CI & Security Gate (.github/workflows/ci-quality-gate.yml)

\`\`\`yaml
name: CI Quality & Security Audit
on:
  push:
    branches: [main]
  pull_request:
    branches: [main]
  schedule:
    - cron: "0 15 * * *" # 22:00 VN daily self-audit

jobs:
  audit-and-build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: "24"
          cache: "npm"
      - run: npm ci
      - run: npx tsc --noEmit
      - run: npm run build
      - run: npm run audit:m1
      - run: npm run audit:payments
      - run: npm run audit:packages
\`\`\`

## 2. GitHub Actions: Autonomous Content & Growth Cron (.github/workflows/daily-growth.yml)

\`\`\`yaml
name: Daily Autonomous SEO & Lead Radar
on:
  schedule:
    - cron: "0 2 * * *" # 09:00 VN daily
  workflow_dispatch:

permissions:
  contents: write

jobs:
  run-growth-bot:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: "24"
          cache: "npm"
      - run: npm ci
      - name: Run SEO & Lead Automation
        env:
          GEMINI_API_KEY: \${{ secrets.GEMINI_API_KEY }}
          NEXT_PUBLIC_SITE_URL: \${{ secrets.NEXT_PUBLIC_SITE_URL }}
        run: npm run bot:all
      - name: Commit & Push Fresh Data
        run: |
          git config user.name "automation-bot"
          git config user.email "bot@users.noreply.github.com"
          git add data/
          git diff --staged --quiet || (git commit -m "chore(bot): daily SEO & lead telemetry update" && git push)
\`\`\`

## 3. Supabase PostgreSQL Schema (Atomic Anti-Replay DDL)

\`\`\`sql
CREATE TABLE IF NOT EXISTS orders (
  order_code TEXT PRIMARY KEY,
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  market TEXT NOT NULL CHECK (market IN ('VN', 'GLOBAL', 'SOLANA_DEVNET')),
  currency TEXT NOT NULL CHECK (currency IN ('VND', 'USD', 'USDC')),
  amount NUMERIC(14, 2) NOT NULL CHECK (amount > 0),
  customer_email TEXT,
  customer_name TEXT,
  payment_method TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'PAID', 'FAILED')),
  license_key TEXT,
  provider_tx_id TEXT,
  utm_source TEXT DEFAULT 'direct',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  paid_at TIMESTAMPTZ
);

-- Critical anti-replay constraint: one bank/PayPal/Solana tx can settle at most one order
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_provider_tx_id_unique
  ON orders (provider_tx_id)
  WHERE provider_tx_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS licenses (
  license_key TEXT PRIMARY KEY,
  product_id TEXT NOT NULL,
  order_code TEXT NOT NULL REFERENCES orders(order_code),
  customer_email TEXT,
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS analytics_events (
  id BIGSERIAL PRIMARY KEY,
  event_type TEXT NOT NULL,
  tool_name TEXT,
  locale TEXT,
  utm_source TEXT DEFAULT 'direct',
  path TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
\`\`\`

## 4. Claude Desktop / Cursor / Windsurf MCP Configuration (mcp.json)

\`\`\`json
{
  "mcpServers": {
    "docforge-pay-sol": {
      "command": "node",
      "args": ["mcp/docforge-pay-sol-mcp.mjs"],
      "env": {
        "DOCFORGE_MCP_URL": "https://docforge-auto-revenue.vercel.app/api/mcp"
      }
    }
  }
}
\`\`\`

## 5. Production Webhook Verification Curl Commands

\`\`\`bash
# 1. Verify license key & list unlocked tier deliverables
curl -s "https://YOUR_DOMAIN/api/license/verify?key=DFPRO-ALL-XXXXXX-XXXXXXXX" | jq .

# 2. Download a gated deliverable using header auth (avoids key in URL access logs)
curl -s -H "x-license-key: DFPRO-ALL-XXXXXX-XXXXXXXX" \\
  "https://YOUR_DOMAIN/api/download?id=cloud-automation-architecture" \\
  -o DocForge-Zero-Cost-Cloud-Automation-Architecture.md

# 3. Test Casso/SePay webhook fail-closed auth (must return HTTP 401 without secret)
curl -i -X POST "https://YOUR_DOMAIN/api/webhooks/casso" \\
  -H "Content-Type: application/json" \\
  -d '{"error":0,"data":[]}'

# 4. Call MCP JSON-RPC 2.0 score_resume_ats with ALL-tier license key
curl -s -X POST "https://YOUR_DOMAIN/api/mcp" \\
  -H "Content-Type: application/json" \\
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "tools/call",
    "params": {
      "name": "score_resume_ats",
      "arguments": {
        "cvText": "Built Python SQL ETL pipelines cutting latency by 45%. dev@example.com 0912345678",
        "jdText": "Python SQL ETL Docker TypeScript",
        "licenseKey": "DFPRO-ALL-XXXXXX-XXXXXXXX"
      }
    }
  }' | jq .
\`\`\`
`,
  },
  {
    id: "ai-automation-prompts",
    filename: "DocForge-50-Production-AI-Automation-Prompts.md",
    contentType: "text/markdown; charset=utf-8",
    minTier: "ALL",
    category: "automation",
    format: "MD",
    titleVi: "Bộ 50 Prompt Thực Chiến SEO, Dữ Liệu, Chăm Sóc Khách & Tăng Trưởng",
    titleEn: "50 Production Prompts for SEO, Data Ops, Onboarding & Growth Automation",
    summaryVi: "Đủ 50 câu lệnh chuẩn kỹ sư chia 5 nhóm (SEO, DataOps/OWASP, Onboarding, Lead Qualification, P&L/CRO) áp dụng ngay.",
    summaryEn: "50 battle-tested prompts across 5 operational pillars: Programmatic SEO, DataOps, Customer Onboarding, Ethical Growth & P&L/CRO.",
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
42. **Pricing Tier Experiment Matrix:** Compare observed conversion rate and total revenue across 3 candidate price points (49k, 79k, 129k VND / $4.99, $7.99, $12.99) using real checkout logs.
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
  {
    id: "conversion-funnel-unit-economics",
    filename: "DocForge-Conversion-Funnel-And-Unit-Economics-Model.csv",
    contentType: "text/csv; charset=utf-8",
    minTier: "ALL",
    category: "finance",
    format: "CSV",
    titleVi: "Mô Hình Phễu Chuyển Đổi & Kinh Tế Đơn Vị 3 Gói Giá (Excel UTF-8)",
    titleEn: "3-Tier Conversion Funnel & Unit Economics Model (Live Excel CSV)",
    summaryVi: "Bảng tính phân tích tỷ lệ chốt từng gói (PRO 49k / KIT 79k / ALL 129k), phí cổng thanh toán, biên đóng góp trên mỗi đơn và điểm hòa vốn.",
    summaryEn: "Model SKU mix (PRO $4.99 / KIT $7.99 / ALL $12.99), payment fee drag, contribution margin per order, blended AOV & breakeven volume with live formulas.",
    content: [
      "\uFEFFTier_SKU,Market,Unit_Price_VND,Unit_Price_USD,FX_Rate_VND,Gross_Unit_VND,Payment_Fee_Pct,Fixed_Fee_VND,Net_Contribution_Per_Order_VND,Orders_Actual,Gross_Revenue_VND,Total_Fees_VND,Net_Contribution_Total_VND,Fixed_Monthly_Cost_VND,Breakeven_Orders,Notes",
      'PRO (pro-pass),VN VietQR,49000,0,25500,"=C2+D2*E2",0,0,"=F2-ROUND(F2*G2/100,0)-H2",0,"=F2*J2","=ROUND(K2*G2/100,0)+H2*J2","=K2-L2",0,"=IF(I2>0,ROUNDUP(N2/I2,0),0)",0% domestic bank transfer fee via VietQR',
      'KIT (career-excel-bundle),VN VietQR,79000,0,25500,"=C3+D3*E3",0,0,"=F3-ROUND(F3*G3/100,0)-H3",0,"=F3*J3","=ROUND(K3*G3/100,0)+H3*J3","=K3-L3",0,"=IF(I3>0,ROUNDUP(N3/I3,0),0)",Higher AOV tier (+61% vs PRO)',
      'ALL (automation-blueprint),VN VietQR,129000,0,25500,"=C4+D4*E4",0,0,"=F4-ROUND(F4*G4/100,0)-H4",0,"=F4*J4","=ROUND(K4*G4/100,0)+H4*J4","=K4-L4",0,"=IF(I4>0,ROUNDUP(N4/I4,0),0)",Flagship all-in-one tier (2.63x PRO)',
      'PRO (pro-pass),Global PayPal/Card,0,4.99,25500,"=C5+D5*E5",4.4,7650,"=F5-ROUND(F5*G5/100,0)-H5",0,"=F5*J5","=ROUND(K5*G5/100,0)+H5*J5","=K5-L5",0,"=IF(I5>0,ROUNDUP(N5/I5,0),0)",Adjust Payment_Fee_Pct & Fixed_Fee_VND to actual gateway statement',
      'KIT (career-excel-bundle),Global PayPal/Card,0,7.99,25500,"=C6+D6*E6",4.4,7650,"=F6-ROUND(F6*G6/100,0)-H6",0,"=F6*J6","=ROUND(K6*G6/100,0)+H6*J6","=K6-L6",0,"=IF(I6>0,ROUNDUP(N6/I6,0),0)",Lower % fixed-fee drag than $4.99 SKU',
      'ALL (automation-blueprint),Global PayPal/Card,0,12.99,25500,"=C7+D7*E7",4.4,7650,"=F7-ROUND(F7*G7/100,0)-H7",0,"=F7*J7","=ROUND(K7*G7/100,0)+H7*J7","=K7-L7",0,"=IF(I7>0,ROUNDUP(N7/I7,0),0)",Highest net contribution margin per checkout',
      'BLENDED_TOTAL,All Markets,0,0,25500,"=IF(J8>0,ROUND(K8/J8,0),0)","=IF(K8>0,ROUND(L8/K8*100,2),0)",0,"=IF(J8>0,ROUND(M8/J8,0),0)","=SUM(J2:J7)","=SUM(K2:K7)","=SUM(L2:L7)","=SUM(M2:M7)","=SUM(N2:N7)","=IF(I8>0,ROUNDUP(N8/I8,0),0)",Row 8 computes Blended AOV (Col F) Effective Fee % (Col G) & Margin/Order (Col I)',
    ].join("\r\n") + "\r\n",
  },
];

const utf8Encoder = new TextEncoder();

export function toDeliverableMeta(d: DeliverableFile): DeliverableMeta {
  return {
    id: d.id,
    filename: d.filename,
    contentType: d.contentType,
    minTier: d.minTier,
    category: d.category,
    format: d.format,
    titleVi: d.titleVi,
    titleEn: d.titleEn,
    summaryVi: d.summaryVi,
    summaryEn: d.summaryEn,
    byteSize: utf8Encoder.encode(d.content).length,
  };
}

export function getAllDeliverablesMeta(): DeliverableMeta[] {
  return DELIVERABLES.map(toDeliverableMeta);
}

export function getDeliverablesForTier(tier: string): DeliverableFile[] {
  const rank = TIER_RANK[normalizeTier(tier)] || 0;
  return DELIVERABLES.filter((d) => rank >= TIER_RANK[d.minTier]);
}

export function getDeliverablesMetaForTier(tier: string): DeliverableMeta[] {
  return getDeliverablesForTier(tier).map(toDeliverableMeta);
}

export function getDeliverableById(id: string): DeliverableFile | null {
  return DELIVERABLES.find((d) => d.id === id) || null;
}
