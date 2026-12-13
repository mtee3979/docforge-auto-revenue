"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  FileCheck2,
  Table2,
  GraduationCap,
  ReceiptText,
  Download,
  Lock,
  CheckCircle2,
  Printer,
  Plus,
  Trash2,
  MessageSquarePlus,
  ShieldCheck,
} from "lucide-react";
import { useApp } from "./LanguageProvider";
import { SolanaPayQr } from "./SolanaPayQr";
import {
  analyzeCvAgainstJd,
  cleanCsvData,
  generateStudyQuiz,
  calculateInvoiceTotals,
  type InvoiceItem,
} from "@/lib/tools-engine";

const BASE58_CHARS = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const BASE58_INDEX = new Map<string, number>();
for (let i = 0; i < BASE58_CHARS.length; i++) BASE58_INDEX.set(BASE58_CHARS[i], i);

function isValidBase58SolanaPubkey(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 64) return false;
  let leadingZeros = 0;
  while (leadingZeros < trimmed.length && trimmed[leadingZeros] === "1") leadingZeros++;
  let acc = 0n;
  for (let i = 0; i < trimmed.length; i++) {
    const v = BASE58_INDEX.get(trimmed[i]);
    if (v === undefined) return false;
    acc = acc * 58n + BigInt(v);
  }
  let byteLen = 0;
  while (acc > 0n) {
    byteLen++;
    acc >>= 8n;
  }
  return leadingZeros + byteLen === 32;
}

const FALLBACK_SOLANA_DEVNET_USDC_MINT = "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU";
const FALLBACK_INVOICE_SOLANA_WALLET = "DJgiXo4j9kMWy7Kv28dwzJKv4nMxjjGEw84hVYFYrxpo";

const ENV_SOLANA_MINT = (process.env.NEXT_PUBLIC_SOLANA_USDC_MINT || "").trim();
const SOLANA_DEVNET_USDC_MINT_PUBLIC = isValidBase58SolanaPubkey(ENV_SOLANA_MINT)
  ? ENV_SOLANA_MINT
  : FALLBACK_SOLANA_DEVNET_USDC_MINT;

const ENV_SOLANA_WALLET = (process.env.NEXT_PUBLIC_SOLANA_RECIPIENT_WALLET || "").trim();
const DEFAULT_INVOICE_SOLANA_WALLET = isValidBase58SolanaPubkey(ENV_SOLANA_WALLET)
  ? ENV_SOLANA_WALLET
  : FALLBACK_INVOICE_SOLANA_WALLET;

type ToolTab = "cv-ats" | "csv-cleaner" | "quiz-maker" | "invoice-qr";

function downloadTextFile(filename: string, content: string, mime = "text/plain;charset=utf-8") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const SAMPLE_CV = `NGUYEN VAN MINH
Ho Chi Minh City | minh.dev@email.com | 0912345678
SUMMARY: Final-year Engineering student skilled in Python, Excel automation, SQL, and web dashboards.
EXPERIENCE:
- Built automated data cleaning workflow reducing manual spreadsheet hours by 40%.
- Designed KPI reporting sheets in Excel for 12 weekly project deliverables.
SKILLS: Python, Excel, SQL, TypeScript, Git, Data Analysis`;

const SAMPLE_JD = `We are hiring a Junior Data & Automation Analyst.
Required skills: Python, SQL, Excel, Power BI, ETL, Data Cleaning, REST API, Git, KPI Reporting, Stakeholder Communication, Forecasting, Automation.`;

const SAMPLE_CSV = `Full Name,Email,Phone,City
  nguyen van an ,AN.NGUYEN@GMAIL.COM,+84 912 345 678,Ho Chi Minh
nguyen van an,an.nguyen@gmail.com,0912345678,Ho Chi Minh
TRAN THI  BINH,Binh.Tran@Outlook.com,987654321,Ha Noi
  le hoang nam,NAM.LE@COMPANY.VN,84-909-111-222,Da Nang
le hoang nam,nam.le@company.vn,0909111222,Da Nang`;

const SAMPLE_NOTES = `ATS (Applicant Tracking System): Automated software employers use to scan, parse, and rank resumes based on job description keywords.
UTF-8 BOM: A byte order mark (EF BB BF) at the start of a CSV file that tells Microsoft Excel to decode Vietnamese and Unicode characters properly.
Webhook: An automated HTTP POST callback sent from a payment provider to your server immediately when a customer completes payment.
Conversion Rate: The percentage of visitors who complete a desired goal such as purchasing a product or activating a plan.
Net Profit: Total realized revenue minus all direct infrastructure, API, payment gateway, and marketing expenses.
Active Recall: A study method where learners actively test themselves on material instead of passively re-reading notes.
Programmatic SEO: Generating structured, search-intent web pages from data templates to capture organic search traffic at scale.`;

export function ToolsWorkspace({ initialTab = "cv-ats" }: { initialTab?: ToolTab }) {
  const { locale, isPro, utmSource, trackClientEvent } = useApp();
  const [activeTab, setActiveTab] = useState<ToolTab>(initialTab);

  // Tool 1: ATS CV state + local score progression history (retention stickiness)
  const [cvText, setCvText] = useState(SAMPLE_CV);
  const [jdText, setJdText] = useState(SAMPLE_JD);
  const [atsRan, setAtsRan] = useState(true);
  const [atsHistory, setAtsHistory] = useState<Array<{ score: number; at: string }>>([]);

  // Retention subscriber strip state
  const [subEmail, setSubEmail] = useState("");
  const [subDone, setSubDone] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("docforge_ats_history");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) setAtsHistory(parsed.slice(0, 5));
      }
    } catch {}
  }, []);

  async function submitSubscriber(e: React.FormEvent) {
    e.preventDefault();
    if (!subEmail.trim()) return;
    const res = await fetch("/api/subscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: subEmail.trim(), locale, utm_source: utmSource }),
    });
    if (res.ok) {
      setSubDone(true);
      setSubEmail("");
    }
  }

  // Tool 2: CSV Cleaner state
  const [csvRaw, setCsvRaw] = useState(SAMPLE_CSV);
  const [csvOpts, setCsvOpts] = useState({
    deduplicate: true,
    trimSpaces: true,
    normalizeVnPhone: true,
    lowercaseEmails: true,
    titleCaseNames: true,
  });

  // Tool 3: Study Quiz & Anki state
  const [notesText, setNotesText] = useState(SAMPLE_NOTES);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [ankiMode, setAnkiMode] = useState<"cloze" | "basic">("cloze");
  const [ankiDeckTag, setAnkiDeckTag] = useState("docforge study_quiz");

  // Tool 4: Invoice + VietQR / Solana Devnet USDC state
  const [sellerName, setSellerName] = useState("Nguyen Van Minh Studio");
  const [clientName, setClientName] = useState("Cong ty TNHH ABC");
  const [invoiceNo, setInvoiceNo] = useState("INV-2026-001");
  const [invoicePayRail, setInvoicePayRail] = useState<"vietqr" | "solana">("vietqr");
  const [bankId, setBankId] = useState("MB");
  const [bankAcc, setBankAcc] = useState("0912345678");
  const [bankHolder, setBankHolder] = useState("NGUYEN VAN MINH");
  const [solanaWallet, setSolanaWallet] = useState(DEFAULT_INVOICE_SOLANA_WALLET);
  const [vndPerUsdc, setVndPerUsdc] = useState(25500);
  const [copiedSolanaInvoice, setCopiedSolanaInvoice] = useState(false);
  const [taxPct, setTaxPct] = useState(0);
  const [discountPct, setDiscountPct] = useState(0);
  const [items, setItems] = useState<InvoiceItem[]>([
    { description: "Thiet ke Landing Page chuan SEO", qty: 1, unitPrice: 1500000 },
    { description: "Cau hinh thanh toan VietQR tu dong", qty: 1, unitPrice: 500000 },
  ]);

  // Self-Evolution Feedback & Auto-Error Capture state
  const [fbOpen, setFbOpen] = useState(false);
  const [fbCategory, setFbCategory] = useState<"BUG" | "FEATURE" | "UX">("FEATURE");
  const [fbRating, setFbRating] = useState(5);
  const [fbText, setFbText] = useState("");
  const [fbSent, setFbSent] = useState(false);
  const autoErrSentRef = useRef(false);

  // Silent client runtime error catcher -> feeds straight into Machine 1 Self-Evolver
  useEffect(() => {
    const onError = (ev: ErrorEvent) => {
      if (autoErrSentRef.current) return;
      autoErrSentRef.current = true;
      fetch("/api/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tool_name: activeTab,
          category: "AUTO_ERROR",
          message: `Client runtime error: ${ev.message} (${ev.filename}:${ev.lineno})`,
          locale,
        }),
      }).catch(() => {});
    };
    window.addEventListener("error", onError);
    return () => window.removeEventListener("error", onError);
  }, [activeTab, locale]);

  async function submitFeedback(e: React.FormEvent) {
    e.preventDefault();
    if (fbText.trim().length < 4) return;
    const res = await fetch("/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        tool_name: activeTab,
        category: fbCategory,
        rating: fbRating,
        message: fbText.trim(),
        locale,
      }),
    });
    if (res.ok) {
      setFbSent(true);
      setFbText("");
      setTimeout(() => {
        setFbSent(false);
        setFbOpen(false);
      }, 2200);
    }
  }

  const atsResult = useMemo(
    () => (atsRan ? analyzeCvAgainstJd(cvText, jdText, isPro) : null),
    [atsRan, cvText, jdText, isPro]
  );

  const csvResult = useMemo(
    () => cleanCsvData(csvRaw, csvOpts, isPro),
    [csvRaw, csvOpts, isPro]
  );

  const quizResult = useMemo(
    () => generateStudyQuiz(notesText, isPro, { deckTag: ankiDeckTag }),
    [notesText, isPro, ankiDeckTag]
  );

  const invoiceTotals = useMemo(
    () => calculateInvoiceTotals(items, taxPct, discountPct),
    [items, taxPct, discountPct]
  );

  const liveInvoiceQrUrl = useMemo(() => {
    const safeAmount = Math.max(0, Math.round(invoiceTotals.grandTotal));
    const cleanBankId = bankId.replace(/[^a-zA-Z0-9]/g, "");
    const cleanBankAcc = bankAcc.replace(/[^a-zA-Z0-9]/g, "");
    if (!cleanBankId || !cleanBankAcc || safeAmount <= 0) return "";
    return `https://img.vietqr.io/image/${encodeURIComponent(cleanBankId)}-${encodeURIComponent(
      cleanBankAcc
    )}-compact2.png?amount=${safeAmount}&addInfo=${encodeURIComponent(
      invoiceNo.trim()
    )}&accountName=${encodeURIComponent(bankHolder.trim())}`;
  }, [bankId, bankAcc, bankHolder, invoiceNo, invoiceTotals.grandTotal]);

  const invoiceUsdcAmount = useMemo(() => {
    const safeRate = Number.isFinite(vndPerUsdc) && vndPerUsdc > 0 ? vndPerUsdc : 25500;
    const raw = invoiceTotals.grandTotal / safeRate;
    return raw > 0 ? Number(raw.toFixed(2)) : 0;
  }, [invoiceTotals.grandTotal, vndPerUsdc]);

  const liveSolanaInvoiceUri = useMemo(() => {
    const wallet = solanaWallet.trim();
    const memo = invoiceNo.replace(/[\r\n\t\x00-\x1f]/g, "").trim().slice(0, 80);
    if (!isValidBase58SolanaPubkey(wallet) || invoiceUsdcAmount <= 0 || !memo) return "";
    const cleanLabel = sellerName.replace(/[\r\n\x00-\x1f]/g, "").trim().slice(0, 60) || "DocForge Freelancer";
    const parts = [
      `amount=${encodeURIComponent(invoiceUsdcAmount.toFixed(2))}`,
      `spl-token=${encodeURIComponent(SOLANA_DEVNET_USDC_MINT_PUBLIC)}`,
      `label=${encodeURIComponent(cleanLabel)}`,
      `message=${encodeURIComponent(`Invoice ${memo}`)}`,
      `memo=${encodeURIComponent(memo)}`,
    ];
    return `solana:${wallet}?${parts.join("&")}`;
  }, [solanaWallet, invoiceUsdcAmount, invoiceNo, sellerName]);

  const tabs: Array<{ id: ToolTab; vi: string; en: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: "cv-ats", vi: "1. Chấm điểm CV ATS", en: "1. ATS Resume Scorer", icon: FileCheck2 },
    { id: "csv-cleaner", vi: "2. Làm sạch Excel/CSV", en: "2. Excel/CSV Cleaner", icon: Table2 },
    { id: "quiz-maker", vi: "3. Tạo đề thi & Anki", en: "3. Study Quiz & Anki", icon: GraduationCap },
    { id: "invoice-qr", vi: "4. Báo giá + QR/Solana", en: "4. Invoice + QR/Solana", icon: ReceiptText },
  ];

  function handleCsvFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setCsvRaw(reader.result);
        trackClientEvent("tool_run", "csv-cleaner");
      }
    };
    // Cap browser memory read at 600KB (aligned with MAX_CSV_CHARS) and reset input so re-uploading the same file works
    reader.readAsText(file.slice(0, 600_000), "UTF-8");
    e.target.value = "";
  }

  return (
    <section id="tools" className="mx-auto max-w-6xl px-4 py-8">
      <div className="no-print mb-5 flex flex-wrap gap-2">
        {tabs.map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setActiveTab(t.id);
                trackClientEvent("tool_run", t.id);
              }}
              className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition ${
                active
                  ? "bg-slate-900 text-white shadow-sm"
                  : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
              }`}
            >
              <Icon className="h-4 w-4" />
              {locale === "vi" ? t.vi : t.en}
            </button>
          );
        })}
      </div>

      {/* ================= TOOL 1: ATS CV SCORER ================= */}
      {activeTab === "cv-ats" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                {locale === "vi" ? "Chấm điểm CV chuẩn ATS theo Mô tả công việc (JD)" : "ATS Resume vs. Job Description Scorer"}
              </h2>
              <p className="text-sm text-slate-600">
                {locale === "vi"
                  ? "Phát hiện ngay từ khóa bị thiếu so với JD và gợi ý tăng điểm vượt vòng lọc hồ sơ."
                  : "Find missing JD keywords, quantify impact metrics, and raise your ATS match score."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setAtsRan(true);
                trackClientEvent("tool_run", "cv-ats");
                const fresh = analyzeCvAgainstJd(cvText, jdText, isPro);
                const next = [
                  { score: fresh.score, at: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) },
                  ...atsHistory,
                ].slice(0, 5);
                setAtsHistory(next);
                try {
                  localStorage.setItem("docforge_ats_history", JSON.stringify(next));
                } catch {}
              }}
              className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              {locale === "vi" ? "Chấm điểm & Lưu tiến độ" : "Score & Save Progress"}
            </button>
          </div>
          {atsHistory.length > 0 && (
            <div className="mb-3 flex flex-wrap items-center gap-2 rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
              <span className="font-semibold text-slate-800">
                {locale === "vi" ? "Lịch sử tiến độ CV của bạn:" : "Your saved CV score history:"}
              </span>
              {atsHistory.map((h, i) => (
                <span key={i} className="rounded bg-white px-2 py-0.5 font-mono border border-slate-200">
                  {h.score}/100 ({h.at})
                </span>
              ))}
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                {locale === "vi" ? "Nội dung CV của bạn" : "Your Resume Text"}
              </label>
              <textarea
                rows={9}
                value={cvText}
                onChange={(e) => setCvText(e.target.value)}
                className="w-full rounded-xl border border-slate-300 p-3 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wide text-slate-500">
                {locale === "vi" ? "Mô tả công việc (JD)" : "Target Job Description (JD)"}
              </label>
              <textarea
                rows={9}
                value={jdText}
                onChange={(e) => setJdText(e.target.value)}
                className="w-full rounded-xl border border-slate-300 p-3 text-sm focus:border-slate-900 focus:outline-none"
              />
            </div>
          </div>

          {atsResult && (
            <div className="mt-6 grid gap-4 border-t border-slate-100 pt-6 md:grid-cols-3">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center">
                <p className="text-xs font-semibold uppercase text-slate-500">
                  {locale === "vi" ? "Điểm tổng ATS" : "ATS Match Score"}
                </p>
                <p
                  className={`mt-2 text-4xl font-extrabold ${
                    atsResult.score >= 75
                      ? "text-emerald-600"
                      : atsResult.score >= 50
                      ? "text-amber-600"
                      : "text-rose-600"
                  }`}
                >
                  {atsResult.score}/100
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  {locale === "vi"
                    ? `Khớp từ khóa JD: ${atsResult.keywordMatchPct}% | Số liệu định lượng: ${atsResult.metricsCount}`
                    : `Keyword Match: ${atsResult.keywordMatchPct}% | Quantified Metrics: ${atsResult.metricsCount}`}
                </p>
              </div>

              <div className="rounded-xl border border-slate-200 p-4">
                <p className="text-xs font-semibold uppercase text-emerald-700">
                  {locale === "vi"
                    ? `Từ khóa đã khớp (${atsResult.matchedKeywords.length})`
                    : `Matched Keywords (${atsResult.matchedKeywords.length})`}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {atsResult.matchedKeywords.slice(0, 14).map((kw) => (
                    <span
                      key={kw}
                      className="rounded-md bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800 border border-emerald-200"
                    >
                      {kw}
                    </span>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-slate-200 p-4">
                <p className="text-xs font-semibold uppercase text-rose-700">
                  {locale === "vi"
                    ? `Từ khóa còn thiếu (${atsResult.totalMissingCount})`
                    : `Missing Keywords (${atsResult.totalMissingCount})`}
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {atsResult.missingKeywords.map((kw) => (
                    <span
                      key={kw}
                      className="rounded-md bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-800 border border-rose-200"
                    >
                      {kw}
                    </span>
                  ))}
                </div>
                {atsResult.proLockedExtras && (
                  <Link
                    href="/checkout?product=pro-pass"
                    className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    {locale === "vi"
                      ? `Mở khóa thêm ${atsResult.totalMissingCount - 5} từ khóa + mẫu viết lại (Pro)`
                      : `Unlock ${atsResult.totalMissingCount - 5} more missing keywords + rewrite tips (Pro)`}
                  </Link>
                )}
              </div>

              <div className="md:col-span-3 rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex items-center justify-between">
                  <p className="text-sm font-bold text-slate-900">
                    {locale === "vi" ? "Đề xuất tối ưu ưu tiên" : "Priority Optimization Recommendations"}
                  </p>
                  {isPro ? (
                    <button
                      type="button"
                      onClick={() =>
                        downloadTextFile(
                          "DocForge-ATS-Report.txt",
                          `ATS SCORE: ${atsResult.score}/100\nMATCHED: ${atsResult.matchedKeywords.join(", ")}\nMISSING: ${atsResult.missingKeywords.join(", ")}\n\nRECOMMENDATIONS:\n- ${atsResult.suggestions.join("\n- ")}`
                        )
                      }
                      className="flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                    >
                      <Download className="h-3.5 w-3.5" />
                      {locale === "vi" ? "Tải báo cáo (.txt)" : "Download Report (.txt)"}
                    </button>
                  ) : (
                    <Link
                      href="/checkout?product=pro-pass"
                      className="flex items-center gap-1 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                    >
                      <Lock className="h-3.5 w-3.5" />
                      {locale === "vi" ? "Mở khóa tải báo cáo đầy đủ" : "Unlock Full Report Export"}
                    </Link>
                  )}
                </div>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
                  {atsResult.suggestions.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ================= TOOL 2: EXCEL / CSV CLEANER ================= */}
      {activeTab === "csv-cleaner" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                {locale === "vi" ? "Làm sạch dữ liệu CSV / Excel (UTF-8 chuẩn tiếng Việt)" : "Excel / CSV Data Cleaner (UTF-8 BOM Ready)"}
              </h2>
              <p className="text-sm text-slate-600">
                {locale === "vi"
                  ? "Tải file .csv hoặc copy-paste thẳng từ Excel -> tự lọc trùng, sửa SĐT Việt Nam, chuẩn hóa email và xuất file không lỗi font."
                  : "Upload .csv or paste directly from Excel -> auto deduplicate, clean spaces, normalize phones/emails, export UTF-8 BOM."}
              </p>
            </div>
            <label className="cursor-pointer rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100">
              {locale === "vi" ? "Tải file .CSV từ máy" : "Upload .CSV File"}
              <input type="file" accept=".csv,.tsv,.txt" onChange={handleCsvFileUpload} className="hidden" />
            </label>
          </div>

          <div className="mb-3 flex flex-wrap gap-4 text-xs font-medium text-slate-700">
            {[
              { key: "deduplicate", vi: "Lọc dòng trùng lặp", en: "Remove duplicates" },
              { key: "trimSpaces", vi: "Xóa khoảng trắng thừa", en: "Trim extra spaces" },
              { key: "normalizeVnPhone", vi: "Chuẩn hóa SĐT VN (09x)", en: "Normalize VN phones" },
              { key: "lowercaseEmails", vi: "Chuyển Email chữ thường", en: "Lowercase emails" },
              { key: "titleCaseNames", vi: "Viết hoa tên chuẩn", en: "Title-case names" },
            ].map((opt) => (
              <label key={opt.key} className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={csvOpts[opt.key as keyof typeof csvOpts]}
                  onChange={(e) =>
                    setCsvOpts((prev) => ({ ...prev, [opt.key]: e.target.checked }))
                  }
                />
                {locale === "vi" ? opt.vi : opt.en}
              </label>
            ))}
          </div>

          <textarea
            rows={6}
            value={csvRaw}
            onChange={(e) => setCsvRaw(e.target.value)}
            className="w-full rounded-xl border border-slate-300 p-3 font-mono text-xs focus:border-slate-900 focus:outline-none"
          />

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-slate-50 p-3 text-xs text-slate-700">
            <div className="flex flex-wrap gap-4">
              <span>
                {locale === "vi" ? "Dòng gốc:" : "Original:"} <strong>{csvResult.originalRowCount}</strong>
              </span>
              <span>
                {locale === "vi" ? "Sau làm sạch:" : "Cleaned:"} <strong className="text-emerald-700">{csvResult.cleanedRowCount}</strong>
              </span>
              <span>
                {locale === "vi" ? "Đã xóa trùng:" : "Duplicates removed:"} <strong>{csvResult.duplicatesRemoved}</strong>
              </span>
              <span>
                {locale === "vi" ? "SĐT đã sửa:" : "Phones fixed:"} <strong>{csvResult.phonesFixed}</strong>
              </span>
              <span>
                {locale === "vi" ? "Email đã sửa:" : "Emails fixed:"} <strong>{csvResult.emailsFixed}</strong>
              </span>
              {csvResult.emailTyposFixed > 0 && (
                <span className="text-indigo-700 font-semibold">
                  {locale === "vi" ? "Sửa lỗi gõ tên miền:" : "Domain typos fixed:"}{" "}
                  <strong>{csvResult.emailTyposFixed}</strong>
                </span>
              )}
              {csvResult.formulasNeutralized > 0 && (
                <span className="inline-flex items-center gap-1 text-emerald-700">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  {locale === "vi" ? "Chặn công thức độc:" : "Formulas neutralized:"}{" "}
                  <strong>{csvResult.formulasNeutralized}</strong>
                </span>
              )}
            </div>

            <button
              type="button"
              disabled={csvResult.headers.length === 0}
              onClick={() => {
                trackClientEvent("tool_run", "csv-export");
                downloadTextFile("DocForge-Cleaned-Excel-UTF8.csv", csvResult.csvOutputWithBom, "text/csv;charset=utf-8");
              }}
              className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              {locale === "vi" ? "Tải file CSV chuẩn Excel" : "Download Excel-Safe CSV"}
            </button>
          </div>

          {csvResult.truncatedFreeLimit && (
            <div className="mt-3 flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <span>
                {locale === "vi"
                  ? `Bản miễn phí xử lý tối đa 50 dòng đầu (file của bạn có ${csvResult.originalRowCount} dòng).`
                  : `Free mode cleans up to 50 rows (your dataset has ${csvResult.originalRowCount} rows).`}
              </span>
              <Link href="/checkout?product=pro-pass" className="font-bold text-indigo-700 underline">
                {locale === "vi" ? "Mở khóa không giới hạn" : "Unlock Unlimited Rows"}
              </Link>
            </div>
          )}

          {csvResult.headers.length > 0 && (
            <div className="mt-4 overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-900 text-white">
                  <tr>
                    {csvResult.headers.map((h, i) => (
                      <th key={i} className="px-3 py-2 font-semibold">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 bg-white">
                  {csvResult.rows.slice(0, 15).map((row, rIdx) => (
                    <tr key={rIdx}>
                      {row.map((cell, cIdx) => (
                        <td key={cIdx} className="px-3 py-2 text-slate-700">
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ================= TOOL 3: STUDY QUIZ & ANKI MAKER ================= */}
      {activeTab === "quiz-maker" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                {locale === "vi" ? "Tạo đề trắc nghiệm ôn thi & Flashcard Anki từ ghi chú" : "Lecture Notes to Practice Quiz & Anki Flashcards"}
              </h2>
              <p className="text-sm text-slate-600">
                {locale === "vi"
                  ? "Dán ghi chú dạng 'Khái niệm: Định nghĩa' mỗi dòng -> tự sinh bài test tương tác và xuất file CSV nhập thẳng vào Anki."
                  : "Paste 'Concept: Definition' lines -> auto-generate interactive multiple-choice quizzes and Anki CSV decks."}
              </p>
            </div>
            {isPro ? (
              <button
                type="button"
                disabled={quizResult.questions.length === 0}
                onClick={() => {
                  trackClientEvent("tool_run", ankiMode === "cloze" ? "anki-cloze-export" : "anki-basic-export");
                  downloadTextFile(
                    ankiMode === "cloze" ? "DocForge-Anki-Cloze.csv" : "DocForge-Anki-Basic.csv",
                    ankiMode === "cloze" ? quizResult.ankiClozeCsvWithBom : quizResult.ankiCsvWithBom,
                    "text/csv;charset=utf-8"
                  );
                }}
                className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Download className="h-4 w-4" />
                {ankiMode === "cloze"
                  ? locale === "vi"
                    ? "Xuất Anki Cloze ({{c1::...}})"
                    : "Export Anki Cloze (.csv)"
                  : locale === "vi"
                  ? "Xuất Anki Basic (Front/Back)"
                  : "Export Anki Basic (.csv)"}
              </button>
            ) : (
              <Link
                href="/checkout?product=pro-pass"
                className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Lock className="h-3.5 w-3.5" />
                {locale === "vi" ? "Pro: Xuất Anki Cloze + Tags" : "Pro: Anki Cloze + Tags Export"}
              </Link>
            )}
          </div>

          <div className="mb-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-slate-700">
                {locale === "vi" ? "Chế độ Anki:" : "Anki Card Mode:"}
              </span>
              <button
                type="button"
                onClick={() => setAnkiMode("cloze")}
                className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                  ankiMode === "cloze"
                    ? "bg-slate-900 text-white"
                    : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                }`}
              >
                Cloze ({"{{c1::...}}"})
              </button>
              <button
                type="button"
                onClick={() => setAnkiMode("basic")}
                className={`rounded-lg px-2.5 py-1 font-semibold transition ${
                  ankiMode === "basic"
                    ? "bg-slate-900 text-white"
                    : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                }`}
              >
                Basic (Front / Back)
              </button>
            </div>
            <label className="flex items-center gap-2 text-slate-700">
              <span className="font-semibold">
                {locale === "vi" ? "Tags lặp ngắt quãng:" : "Spaced-Repetition Tags:"}
              </span>
              <input
                type="text"
                value={ankiDeckTag}
                onChange={(e) => setAnkiDeckTag(e.target.value)}
                placeholder="docforge study_quiz"
                className="w-44 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs focus:border-slate-900 focus:outline-none"
              />
            </label>
          </div>

          <textarea
            rows={6}
            value={notesText}
            onChange={(e) => {
              setNotesText(e.target.value);
              setSelectedAnswers({});
            }}
            className="w-full rounded-xl border border-slate-300 p-3 text-sm focus:border-slate-900 focus:outline-none"
          />

          <p className="mt-2 text-[11px] text-slate-500">
            {ankiMode === "cloze"
              ? locale === "vi"
                ? `Mẹo Anki 2.1.54+: File Cloze xuất ra đã kèm sẵn header #notetype:Cloze & #tags column:3 (${quizResult.clozeTagsNormalized}) — chỉ cần mở Anki -> File -> Import.`
                : `Anki 2.1.54+ Ready: Cloze CSV includes #notetype:Cloze & #tags column:3 (${quizResult.clozeTagsNormalized}) for direct File -> Import.`
              : locale === "vi"
              ? `Chế độ Basic CSV: Xuất 3 cột Front, Back, Tags (${quizResult.deckTagsNormalized}) chuẩn UTF-8 BOM — chọn Note Type Basic khi nhập vào Anki.`
              : `Basic CSV Mode: Exports UTF-8 BOM Front, Back, Tags (${quizResult.deckTagsNormalized}) columns — map Field 3 to Tags on Anki import.`}
          </p>

          {quizResult.truncatedFreeLimit && (
            <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              {locale === "vi"
                ? `Đã phát hiện ${quizResult.totalConceptsDetected} khái niệm. Bản miễn phí tạo 5 câu hỏi đầu — nâng cấp Pro để tạo trọn bộ và xuất Anki Cloze + Tags.`
                : `Detected ${quizResult.totalConceptsDetected} concepts. Free plan shows 5 questions — upgrade to Pro for unlimited questions & Anki Cloze/Tags export.`}
            </div>
          )}

          <div className="mt-5 space-y-4">
            {quizResult.questions.map((q) => {
              const picked = selectedAnswers[q.id];
              return (
                <div key={q.id} className="rounded-xl border border-slate-200 p-4">
                  <p className="font-semibold text-slate-900">
                    Q{q.id}. {q.prompt}
                  </p>
                  {ankiMode === "cloze" && (
                    <p className="mt-1.5 rounded-lg bg-slate-50 px-2.5 py-1.5 font-mono text-[11px] text-slate-600">
                      Anki Cloze: {q.clozeText}{" "}
                      <span className="text-indigo-600">[{quizResult.clozeTagsNormalized}]</span>
                    </p>
                  )}
                  <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                    {q.options.map((opt, oIdx) => {
                      const isSelected = picked === oIdx;
                      const isCorrect = oIdx === q.answerIndex;
                      let cls = "border-slate-200 bg-white text-slate-700 hover:bg-slate-50";
                      if (picked !== undefined) {
                        if (isCorrect) cls = "border-emerald-500 bg-emerald-50 text-emerald-900 font-semibold";
                        else if (isSelected) cls = "border-rose-400 bg-rose-50 text-rose-900";
                      }
                      return (
                        <button
                          key={oIdx}
                          type="button"
                          onClick={() => setSelectedAnswers((prev) => ({ ...prev, [q.id]: oIdx }))}
                          className={`rounded-lg border p-2.5 text-left text-xs transition ${cls}`}
                        >
                          {opt}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ================= TOOL 4: FREELANCE INVOICE + VIETQR ================= */}
      {activeTab === "invoice-qr" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                {locale === "vi" ? "Tạo Báo giá / Hóa đơn PDF gắn mã VietQR tự động" : "Freelance Invoice & Quotation PDF + Live VietQR"}
              </h2>
              <p className="text-sm text-slate-600">
                {locale === "vi"
                  ? "Điền hạng mục & số tài khoản của bạn -> xuất PDF chuyên nghiệp gửi khách quét QR thanh toán ngay."
                  : "Enter line items & bank details -> print clean PDF invoice with embedded VietQR code."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                trackClientEvent("tool_run", "invoice-print");
                window.print();
              }}
              className="flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
            >
              <Printer className="h-4 w-4" />
              {locale === "vi" ? "In / Lưu PDF" : "Print / Save PDF"}
            </button>
          </div>

          <div className="no-print mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
            <span className="font-semibold text-slate-700">
              {locale === "vi" ? "Cổng QR gắn lên Hóa đơn:" : "Embedded Invoice Payment QR:"}
            </span>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setInvoicePayRail("vietqr")}
                className={`rounded-lg px-3 py-1 font-semibold transition ${
                  invoicePayRail === "vietqr"
                    ? "bg-slate-900 text-white"
                    : "border border-slate-300 bg-white text-slate-700 hover:bg-slate-100"
                }`}
              >
                VietQR (VNĐ)
              </button>
              <button
                type="button"
                onClick={() => setInvoicePayRail("solana")}
                className={`rounded-lg px-3 py-1 font-semibold transition ${
                  invoicePayRail === "solana"
                    ? "bg-emerald-700 text-white"
                    : "border border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
                }`}
              >
                Solana Pay Devnet (USDC)
              </button>
            </div>
          </div>

          <div className="no-print mb-6 grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-3">
            <input
              value={sellerName}
              onChange={(e) => setSellerName(e.target.value)}
              placeholder="Seller / Studio Name"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
            <input
              value={clientName}
              onChange={(e) => setClientName(e.target.value)}
              placeholder="Client Name"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
            <input
              value={invoiceNo}
              onChange={(e) => setInvoiceNo(e.target.value)}
              placeholder="Invoice No"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
            />
            {invoicePayRail === "vietqr" ? (
              <>
                <input
                  value={bankId}
                  onChange={(e) => setBankId(e.target.value)}
                  placeholder="Bank Code (MB, VCB, TCB...)"
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
                <input
                  value={bankAcc}
                  onChange={(e) => setBankAcc(e.target.value)}
                  placeholder="Bank Account Number"
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
                <input
                  value={bankHolder}
                  onChange={(e) => setBankHolder(e.target.value)}
                  placeholder="Account Holder Name"
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm"
                />
              </>
            ) : (
              <>
                <input
                  value={solanaWallet}
                  onChange={(e) => setSolanaWallet(e.target.value)}
                  placeholder="Solana Devnet Recipient Pubkey (Base58)"
                  className="rounded-lg border border-emerald-300 bg-white px-3 py-2 font-mono text-xs sm:col-span-2"
                />
                <input
                  type="number"
                  min={1000}
                  step={500}
                  value={vndPerUsdc}
                  onChange={(e) => setVndPerUsdc(Number(e.target.value))}
                  placeholder="VND / 1 USDC Rate"
                  className="rounded-lg border border-emerald-300 bg-white px-3 py-2 text-sm"
                />
              </>
            )}
          </div>

          <div className="no-print mb-4 space-y-2">
            {items.map((item, idx) => (
              <div key={idx} className="grid grid-cols-12 gap-2">
                <input
                  className="col-span-6 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  value={item.description}
                  onChange={(e) =>
                    setItems((prev) =>
                      prev.map((it, i) => (i === idx ? { ...it, description: e.target.value } : it))
                    )
                  }
                />
                <input
                  type="number"
                  min={1}
                  className="col-span-2 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  value={item.qty}
                  onChange={(e) =>
                    setItems((prev) =>
                      prev.map((it, i) => (i === idx ? { ...it, qty: Number(e.target.value) } : it))
                    )
                  }
                />
                <input
                  type="number"
                  min={0}
                  step={50000}
                  className="col-span-3 rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
                  value={item.unitPrice}
                  onChange={(e) =>
                    setItems((prev) =>
                      prev.map((it, i) => (i === idx ? { ...it, unitPrice: Number(e.target.value) } : it))
                    )
                  }
                />
                <button
                  type="button"
                  onClick={() => setItems((prev) => prev.filter((_, i) => i !== idx))}
                  className="col-span-1 flex items-center justify-center rounded-lg border border-slate-200 text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <button
                type="button"
                onClick={() =>
                  setItems((prev) => [...prev, { description: "Hang muc moi", qty: 1, unitPrice: 300000 }])
                }
                className="flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <Plus className="h-3.5 w-3.5" />
                {locale === "vi" ? "Thêm hạng mục" : "Add Item"}
              </button>
              <div className="flex items-center gap-3 text-xs">
                <label className="flex items-center gap-1">
                  VAT %:
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={taxPct}
                    onChange={(e) => setTaxPct(Number(e.target.value))}
                    className="w-16 rounded border border-slate-300 px-2 py-1"
                  />
                </label>
                <label className="flex items-center gap-1">
                  Discount %:
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={discountPct}
                    onChange={(e) => setDiscountPct(Number(e.target.value))}
                    className="w-16 rounded border border-slate-300 px-2 py-1"
                  />
                </label>
              </div>
            </div>
          </div>

          {/* Printable Preview Sheet */}
          <div className="rounded-xl border border-slate-300 bg-white p-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 pb-4">
              <div>
                <p className="text-xl font-extrabold text-slate-900">{sellerName}</p>
                <p className="mt-1 text-xs text-slate-500">
                  {locale === "vi" ? "Khách hàng:" : "Billed to:"} <strong className="text-slate-800">{clientName}</strong>
                </p>
              </div>
              <div className="text-right">
                <p className="text-sm font-bold uppercase tracking-wider text-slate-900">INVOICE / QUOTATION</p>
                <p className="font-mono text-xs text-slate-600">{invoiceNo}</p>
              </div>
            </div>

            <table className="mt-4 w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                  <th className="py-2">{locale === "vi" ? "Hạng mục" : "Description"}</th>
                  <th className="py-2 text-right">{locale === "vi" ? "SL" : "Qty"}</th>
                  <th className="py-2 text-right">{locale === "vi" ? "Đơn giá" : "Unit Price"}</th>
                  <th className="py-2 text-right">{locale === "vi" ? "Thành tiền" : "Amount"}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {invoiceTotals.normalizedItems.map((it, idx) => (
                  <tr key={idx}>
                    <td className="py-2.5 text-slate-800">{it.description}</td>
                    <td className="py-2.5 text-right text-slate-700">{it.qty}</td>
                    <td className="py-2.5 text-right text-slate-700">{it.unitPrice.toLocaleString("vi-VN")}</td>
                    <td className="py-2.5 text-right font-semibold text-slate-900">
                      {it.lineTotal.toLocaleString("vi-VN")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="mt-6 flex flex-wrap items-end justify-between gap-6 border-t border-slate-200 pt-4">
              <div>
                {invoicePayRail === "vietqr" && liveInvoiceQrUrl && (
                  <div className="flex items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={liveInvoiceQrUrl}
                      alt="VietQR Payment"
                      className="h-32 w-32 rounded-lg border border-slate-200 object-contain"
                    />
                    <div className="text-xs text-slate-600">
                      <p className="font-bold text-slate-900">VietQR Auto Payment</p>
                      <p>Bank: {bankId} — {bankAcc}</p>
                      <p>Holder: {bankHolder}</p>
                      <p>Memo: {invoiceNo}</p>
                    </div>
                  </div>
                )}
                {invoicePayRail === "solana" && liveSolanaInvoiceUri && (
                  <div className="flex items-center gap-3">
                    <SolanaPayQr uri={liveSolanaInvoiceUri} size={132} label="Solana Pay Devnet USDC Invoice QR" />
                    <div className="text-xs text-slate-600">
                      <p className="font-bold text-emerald-900">Solana Pay Devnet (USDC)</p>
                      <p className="font-mono text-[11px]">
                        Wallet: {solanaWallet.slice(0, 6)}...{solanaWallet.slice(-6)}
                      </p>
                      <p className="font-mono font-bold text-emerald-700">
                        Amount: {invoiceUsdcAmount.toFixed(2)} USDC (Devnet)
                      </p>
                      <p className="font-mono text-[11px]">SPL Memo: {invoiceNo}</p>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(liveSolanaInvoiceUri).catch(() => {});
                          setCopiedSolanaInvoice(true);
                          setTimeout(() => setCopiedSolanaInvoice(false), 1600);
                        }}
                        className="no-print mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 hover:underline"
                      >
                        {copiedSolanaInvoice ? "Copied Solana Pay URI!" : "Copy Solana Pay URI"}
                      </button>
                    </div>
                  </div>
                )}
                {invoicePayRail === "solana" && !liveSolanaInvoiceUri && (
                  <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    Enter a valid 32-byte Base58 Solana wallet address to render the Solana Pay Devnet QR.
                  </p>
                )}
              </div>

              <div className="w-60 space-y-1 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal:</span>
                  <span>{invoiceTotals.subtotal.toLocaleString("vi-VN")} VNĐ</span>
                </div>
                {invoiceTotals.discountAmount > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>Discount ({invoiceTotals.safeDiscountPct}%):</span>
                    <span>-{invoiceTotals.discountAmount.toLocaleString("vi-VN")} VNĐ</span>
                  </div>
                )}
                {invoiceTotals.taxAmount > 0 && (
                  <div className="flex justify-between text-slate-600">
                    <span>VAT ({invoiceTotals.safeTaxPct}%):</span>
                    <span>{invoiceTotals.taxAmount.toLocaleString("vi-VN")} VNĐ</span>
                  </div>
                )}
                <div className="flex justify-between border-t border-slate-300 pt-2 text-base font-extrabold text-slate-900">
                  <span>TOTAL:</span>
                  <span>{invoiceTotals.grandTotal.toLocaleString("vi-VN")} VNĐ</span>
                </div>
              </div>
            </div>

            {!isPro ? (
              <div className="mt-4 flex items-center justify-between border-t border-dashed border-slate-200 pt-3 text-[11px] text-slate-400">
                <span>Generated free with DocForge AI (Upgrade Pro to remove watermark)</span>
                <Link href="/checkout?product=pro-pass" className="no-print font-semibold text-indigo-600 hover:underline">
                  {locale === "vi" ? "Bỏ watermark ->" : "Remove watermark ->"}
                </Link>
              </div>
            ) : (
              <div className="no-print mt-3 flex items-center gap-1 text-xs font-medium text-emerald-700">
                <CheckCircle2 className="h-4 w-4" />
                {locale === "vi" ? "Bản Pro sạch — Đã bỏ watermark khi in PDF" : "Clean Pro Export — Watermark removed"}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Self-Evolution Feedback Loop Bar (Feeds directly into Machine 1 Evolver) */}
      <div className="no-print mt-5 rounded-2xl border border-slate-200 bg-white px-5 py-3.5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <MessageSquarePlus className="h-4 w-4 text-indigo-600" />
            <span>
              {locale === "vi"
                ? "Gặp lỗi hoặc muốn cải tiến công cụ này? Góp ý của bạn sẽ tự động đưa vào chu trình tự nâng cấp Cỗ máy 1."
                : "Found a bug or want a Pro upgrade? Your feedback feeds directly into Machine 1's autonomous self-improvement loop."}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setFbOpen((v) => !v)}
            className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-100"
          >
            {fbOpen
              ? locale === "vi"
                ? "Đóng"
                : "Close"
              : locale === "vi"
              ? "Báo lỗi / Góp ý cải tiến"
              : "Report Bug / Suggest Upgrade"}
          </button>
        </div>

        {fbOpen && (
          <form onSubmit={submitFeedback} className="mt-3 space-y-3 border-t border-slate-100 pt-3">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <select
                value={fbCategory}
                onChange={(e) => setFbCategory(e.target.value as "BUG" | "FEATURE" | "UX")}
                className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-semibold"
              >
                <option value="BUG">{locale === "vi" ? "Báo lỗi / Lỗ hổng" : "Bug / Security Issue"}</option>
                <option value="FEATURE">{locale === "vi" ? "Đề xuất tính năng mới" : "Feature Request"}</option>
                <option value="UX">{locale === "vi" ? "Góp ý giao diện / UX" : "UX Improvement"}</option>
              </select>

              <label className="flex items-center gap-1.5 font-medium text-slate-700">
                {locale === "vi" ? "Đánh giá:" : "Rating:"}
                <select
                  value={fbRating}
                  onChange={(e) => setFbRating(Number(e.target.value))}
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1"
                >
                  {[5, 4, 3, 2, 1].map((n) => (
                    <option key={n} value={n}>
                      {n}/5
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex flex-wrap gap-2">
              <input
                type="text"
                required
                minLength={4}
                value={fbText}
                onChange={(e) => setFbText(e.target.value)}
                placeholder={
                  locale === "vi"
                    ? "Mô tả lỗi hoặc tính năng bạn muốn Cỗ máy 1 nâng cấp..."
                    : "Describe the bug or improvement you want Machine 1 to learn..."
                }
                className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-xs focus:border-slate-900 focus:outline-none"
              />
              <button
                type="submit"
                className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                {fbSent
                  ? locale === "vi"
                    ? "Đã ghi nhận!"
                    : "Submitted!"
                  : locale === "vi"
                  ? "Gửi vào vòng tự tiến hóa"
                  : "Submit to Evolver"}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Retention Loop: Daily Upgrades & Free Templates Newsletter Strip */}
      <div className="no-print mt-3 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-indigo-50/70 px-5 py-3.5">
        <div className="text-xs text-slate-700">
          <p className="font-bold text-slate-900">
            {locale === "vi"
              ? "Cỗ máy 1 tự cập nhật mỗi ngày — Nhận thông báo tính năng mới & mẫu miễn phí"
              : "Updated daily by AI — Get notified on new Pro tools & free weekly templates"}
          </p>
          <p className="mt-0.5 text-slate-600">
            {locale === "vi" ? "Xem những gì vừa được nâng cấp hôm nay tại " : "See what shipped today in our "}
            <Link href="/changelog" className="font-semibold text-indigo-700 underline">
              {locale === "vi" ? "Nhật ký cập nhật (/changelog)" : "Daily Changelog"}
            </Link>
            .
          </p>
        </div>

        {subDone ? (
          <span className="rounded-lg bg-emerald-100 px-3 py-1.5 text-xs font-bold text-emerald-800">
            {locale === "vi" ? "Đã đăng ký nhận cập nhật!" : "Subscribed!"}
          </span>
        ) : (
          <form onSubmit={submitSubscriber} className="flex flex-wrap gap-2">
            <input
              type="email"
              required
              value={subEmail}
              onChange={(e) => setSubEmail(e.target.value)}
              placeholder={locale === "vi" ? "Email nhận mẫu mới (0 spam)..." : "Your email (zero spam)..."}
              className="w-56 rounded-lg border border-indigo-200 bg-white px-3 py-1.5 text-xs focus:border-indigo-600 focus:outline-none"
            />
            <button
              type="submit"
              className="rounded-lg bg-indigo-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              {locale === "vi" ? "Theo dõi cập nhật" : "Get Updates"}
            </button>
          </form>
        )}
      </div>
    </section>
  );
}
