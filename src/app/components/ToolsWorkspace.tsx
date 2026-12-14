"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import QRCode from "qrcode";
import {
  FileCheck2,
  Table2,
  GraduationCap,
  ReceiptText,
  Download,
  Lock,
  CheckCircle2,
  XCircle,
  Printer,
  Plus,
  Trash2,
  MessageSquarePlus,
  ShieldCheck,
  Sparkles,
  Copy,
  RotateCcw,
  Timer,
  Save,
  Layers,
  Filter,
} from "lucide-react";
import { useApp } from "./LanguageProvider";
import { SolanaPayQr } from "./SolanaPayQr";
import { getTierDisplayName } from "@/lib/entitlements";
import { buildEmvVietQrPayload } from "@/lib/vietqr-emv";
import {
  analyzeCvAgainstJd,
  analyzeCvBatchJds,
  splitBatchJdsInput,
  cleanCsvData,
  generateStudyQuiz,
  calculateInvoiceTotals,
  calculateMilestoneSplit,
  formatInvoiceMoney,
  buildInvoiceCsv,
  buildStandaloneInvoiceHtml,
  buildInvoiceAccountingJson,
  type InvoiceCurrency,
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

interface SavedInvoicePreset {
  id: string;
  label: string;
  sellerName: string;
  bankId: string;
  bankAcc: string;
  bankHolder: string;
  currency: InvoiceCurrency;
  taxPct: number;
  discountPct: number;
  depositPct: number;
  paymentNotes: string;
  accentColor: string;
  items: InvoiceItem[];
}

const INVOICE_PRESETS_KEY = "docforge_invoice_presets_v1";

function downloadTextFile(filename: string, content: string, mime = "text/plain;charset=utf-8") {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const SAMPLE_CV = `NGUYEN VAN MINH
Ho Chi Minh City | minh.dev@email.com | 0912345678
SUMMARY: Final-year Engineering student skilled in Python, Excel automation, SQL, and web dashboards.
EXPERIENCE:
- Built automated data cleaning workflow reducing manual spreadsheet hours by 40%.
- Designed KPI reporting sheets in Excel for 12 weekly project deliverables.
- Responsible for weekly data checks and assisted with reporting updates.
SKILLS: Python, Excel, SQL, TypeScript, Git, Data Analysis`;

const SAMPLE_JD = `We are hiring a Junior Data & Automation Analyst.
Required skills: Python, SQL, Excel, Power BI, ETL, Data Cleaning, REST API, Git, KPI Reporting, Stakeholder Communication, Forecasting, Automation.`;

const SAMPLE_BATCH_JDS = `Junior Data & Automation Analyst
Required: Python, SQL, Excel, Power BI, ETL, KPI Reporting, Forecasting, Git, Automation
---
Full-Stack TypeScript Automation Engineer
Required: TypeScript, Next.js, React, Node.js, SQL, PostgreSQL, REST API, Git, Docker, CI/CD
---
Business Operations & CRM Analyst
Required: Excel, SQL, CRM, Data Cleaning, Forecasting, KPI Reporting, Stakeholder Communication, Power BI`;

const SAMPLE_CSV = `Full Name,Email,Phone,City
  nguyen van an ,AN.NGUYEN@GMIAL.COM,+84 912 345 678,Ho Chi Minh
nguyen van an,an.nguyen@gmail.com,0912345678,Ho Chi Minh
TRAN THI  BINH,Binh.Tran@Outlok.com,987654321,Ha Noi
  le hoang nam,NAM.LE@COMPANY.VN,84-909-111-222,Da Nang
le hoang nam,nam.le@company.vn,0909111222,Da Nang`;

const SAMPLE_NOTES = `ATS (Applicant Tracking System): Automated software employers use to scan, parse, and rank resumes based on job description keywords.
UTF-8 BOM: A byte order mark (EF BB BF) at the start of a CSV file that tells Microsoft Excel to decode Vietnamese and Unicode characters properly.
Webhook: An automated HTTP POST callback sent from a payment provider to your server immediately when a customer completes payment.
Conversion Rate: The percentage of visitors who complete a desired goal such as purchasing a product or activating a plan.
Net Profit: Total realized revenue minus all direct infrastructure, API, payment gateway, and marketing expenses.
Active Recall: A study method where learners actively test themselves on material instead of passively re-reading notes.
Programmatic SEO: Generating structured, search-intent web pages from data templates to capture organic search traffic at scale.`;

const ACCENT_PALETTE = [
  { hex: "#0f172a", label: "Slate" },
  { hex: "#065f46", label: "Emerald" },
  { hex: "#3730a3", label: "Indigo" },
  { hex: "#92400e", label: "Amber" },
];

export function ToolsWorkspace({ initialTab = "cv-ats" }: { initialTab?: ToolTab }) {
  const { locale, isPro, tier, entitlements, hasTier, utmSource, trackClientEvent } = useApp();
  const isKit = hasTier("KIT");
  const isAll = hasTier("ALL");

  const [activeTab, setActiveTab] = useState<ToolTab>(initialTab);

  // Tool 1: ATS CV state + local score progression history + ALL Batch Multi-JD
  const [cvText, setCvText] = useState(SAMPLE_CV);
  const [jdText, setJdText] = useState(SAMPLE_JD);
  const [atsRan, setAtsRan] = useState(true);
  const [atsHistory, setAtsHistory] = useState<Array<{ score: number; at: string }>>([]);
  const [batchJdsText, setBatchJdsText] = useState(SAMPLE_BATCH_JDS);
  const [copiedId, setCopiedId] = useState("");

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

  function copyQuick(id: string, text: string) {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(id);
    setTimeout(() => setCopiedId(""), 1600);
  }

  // Tool 2: CSV Cleaner state (including fixEmailTypos toggle + KIT key-col dedup + ALL filter/split)
  const [csvRaw, setCsvRaw] = useState(SAMPLE_CSV);
  const [csvOpts, setCsvOpts] = useState({
    deduplicate: true,
    trimSpaces: true,
    normalizeVnPhone: true,
    lowercaseEmails: true,
    fixEmailTypos: true,
    titleCaseNames: true,
  });
  const [dedupKeyCol, setDedupKeyCol] = useState("");
  const [csvFilterQuery, setCsvFilterQuery] = useState("");
  const [csvOnlyModified, setCsvOnlyModified] = useState(false);

  // Tool 3: Study Quiz & Anki state + KIT Flashcard/Retry + ALL Timed Exam
  const [notesText, setNotesText] = useState(SAMPLE_NOTES);
  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [ankiMode, setAnkiMode] = useState<"cloze" | "basic">("cloze");
  const [ankiDeckTag, setAnkiDeckTag] = useState("docforge study_quiz");
  const [studyMode, setStudyMode] = useState<"quiz" | "flashcards" | "retry-missed">("quiz");
  const [retryQuestionIds, setRetryQuestionIds] = useState<number[]>([]);
  const [flippedCards, setFlippedCards] = useState<Record<number, boolean>>({});
  const [examRunning, setExamRunning] = useState(false);
  const [examSecondsLeft, setExamSecondsLeft] = useState(0);
  const [examFinished, setExamFinished] = useState(false);

  // Tool 4: Invoice + VietQR (w/ offline NAPAS247 fallback) / Solana + KIT multi-currency/presets + ALL HTML/split
  const [sellerName, setSellerName] = useState("Nguyen Van Minh Studio");
  const [clientName, setClientName] = useState("Cong ty TNHH ABC");
  const [invoiceNo, setInvoiceNo] = useState("INV-2026-001");
  const [invoiceCurrency, setInvoiceCurrency] = useState<InvoiceCurrency>("VND");
  const [issueDate, setIssueDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date(Date.now() + 7 * 86_400_000);
    return d.toISOString().slice(0, 10);
  });
  const [depositPct, setDepositPct] = useState(50);
  const [paymentNotes, setPaymentNotes] = useState(
    "50% deposit before kickoff; 50% balance upon preview approval before raw source delivery. Includes 2 revision rounds."
  );
  const [accentColor, setAccentColor] = useState("#0f172a");
  const [savedPresets, setSavedPresets] = useState<SavedInvoicePreset[]>([]);
  const [presetName, setPresetName] = useState("");

  const [invoicePayRail, setInvoicePayRail] = useState<"vietqr" | "solana">("vietqr");
  const [bankId, setBankId] = useState("MB");
  const [bankAcc, setBankAcc] = useState("0912345678");
  const [bankHolder, setBankHolder] = useState("NGUYEN VAN MINH");
  const [invoiceQrFallback, setInvoiceQrFallback] = useState(false);
  const [invoiceLocalQrPng, setInvoiceLocalQrPng] = useState("");
  const [invoiceLocalSolanaQrPng, setInvoiceLocalSolanaQrPng] = useState("");
  const [solanaWallet, setSolanaWallet] = useState(DEFAULT_INVOICE_SOLANA_WALLET);
  const [vndPerUsdc, setVndPerUsdc] = useState(25500);
  const [eurToUsdcRate, setEurToUsdcRate] = useState(1.08);
  const [copiedSolanaInvoice, setCopiedSolanaInvoice] = useState(false);
  const [taxPct, setTaxPct] = useState(0);
  const [discountPct, setDiscountPct] = useState(0);
  const [items, setItems] = useState<InvoiceItem[]>([
    { description: "Thiet ke Landing Page chuan SEO", qty: 1, unitPrice: 1500000 },
    { description: "Cau hinh thanh toan VietQR tu dong", qty: 1, unitPrice: 500000 },
  ]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(INVOICE_PRESETS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setSavedPresets(parsed.slice(0, 10));
      }
    } catch {}
  }, []);

  // Self-Evolution Feedback & Auto-Error Capture state
  const [fbOpen, setFbOpen] = useState(false);
  const [fbCategory, setFbCategory] = useState<"BUG" | "FEATURE" | "UX">("FEATURE");
  const [fbRating, setFbRating] = useState(5);
  const [fbText, setFbText] = useState("");
  const [fbSent, setFbSent] = useState(false);
  const autoErrSentRef = useRef(false);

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

  // Computed Tool Results (Tier-Aware!)
  const atsResult = useMemo(
    () => (atsRan ? analyzeCvAgainstJd(cvText, jdText, tier) : null),
    [atsRan, cvText, jdText, tier]
  );

  const atsBatchResult = useMemo(() => {
    if (!isAll) return null;
    const parts = splitBatchJdsInput(batchJdsText);
    return analyzeCvBatchJds(cvText, parts, tier);
  }, [cvText, batchJdsText, tier, isAll]);

  const csvResult = useMemo(
    () =>
      cleanCsvData(
        csvRaw,
        {
          ...csvOpts,
          dedupKeyColumn: isKit ? dedupKeyCol : undefined,
          filterQuery: isAll ? csvFilterQuery : undefined,
          onlyModifiedRows: isAll ? csvOnlyModified : false,
        },
        tier
      ),
    [csvRaw, csvOpts, dedupKeyCol, csvFilterQuery, csvOnlyModified, tier, isKit, isAll]
  );

  const quizResult = useMemo(
    () => generateStudyQuiz(notesText, tier, { deckTag: ankiDeckTag }),
    [notesText, tier, ankiDeckTag]
  );

  // Quiz score tracking & missed list
  const quizStats = useMemo(() => {
    let answered = 0;
    let correct = 0;
    const missedIds = new Set<number>();
    for (const q of quizResult.questions) {
      const pick = selectedAnswers[q.id];
      if (pick !== undefined) {
        answered++;
        if (pick === q.answerIndex) correct++;
        else missedIds.add(q.id);
      }
    }
    return { answered, correct, missedIds };
  }, [quizResult.questions, selectedAnswers]);

  // Exam timer tick (ALL tier)
  useEffect(() => {
    if (!examRunning) return;
    if (examSecondsLeft <= 0) {
      setExamRunning(false);
      setExamFinished(true);
      return;
    }
    const id = setInterval(() => {
      setExamSecondsLeft((s) => (s <= 1 ? 0 : s - 1));
    }, 1000);
    return () => clearInterval(id);
  }, [examRunning, examSecondsLeft]);

  const effectiveCurrency: InvoiceCurrency = isKit ? invoiceCurrency : "VND";
  const invoiceTotals = useMemo(
    () => calculateInvoiceTotals(items, taxPct, discountPct, effectiveCurrency),
    [items, taxPct, discountPct, effectiveCurrency]
  );

  const milestoneSplit = useMemo(
    () => calculateMilestoneSplit(invoiceTotals.grandTotal, depositPct, effectiveCurrency),
    [invoiceTotals.grandTotal, depositPct, effectiveCurrency]
  );

  const liveInvoiceQrUrl = useMemo(() => {
    if (effectiveCurrency !== "VND") return "";
    const safeAmount = Math.max(0, Math.round(invoiceTotals.grandTotal));
    const cleanBankId = bankId.replace(/[^a-zA-Z0-9]/g, "");
    const cleanBankAcc = bankAcc.replace(/[^a-zA-Z0-9]/g, "");
    if (!cleanBankId || !cleanBankAcc || safeAmount <= 0) return "";
    return `https://img.vietqr.io/image/${encodeURIComponent(cleanBankId)}-${encodeURIComponent(
      cleanBankAcc
    )}-compact2.png?amount=${safeAmount}&addInfo=${encodeURIComponent(
      invoiceNo.trim()
    )}&accountName=${encodeURIComponent(bankHolder.trim())}`;
  }, [bankId, bankAcc, bankHolder, invoiceNo, invoiceTotals.grandTotal, effectiveCurrency]);

  const invoiceEmvPayload = useMemo(() => {
    if (effectiveCurrency !== "VND") return null;
    return buildEmvVietQrPayload({
      bankId,
      accountNo: bankAcc,
      amountVnd: Math.max(0, Math.round(invoiceTotals.grandTotal)),
      memo: invoiceNo.trim(),
    });
  }, [bankId, bankAcc, invoiceTotals.grandTotal, invoiceNo, effectiveCurrency]);

  useEffect(() => {
    setInvoiceQrFallback(false);
    if (!invoiceEmvPayload) {
      setInvoiceLocalQrPng("");
      return;
    }
    let active = true;
    QRCode.toDataURL(invoiceEmvPayload, {
      errorCorrectionLevel: "M",
      margin: 2,
      width: 280,
      color: { dark: "#0f172a", light: "#ffffff" },
    })
      .then((url) => {
        if (active) setInvoiceLocalQrPng(url);
      })
      .catch(() => {
        if (active) setInvoiceLocalQrPng("");
      });
    return () => {
      active = false;
    };
  }, [invoiceEmvPayload]);

  const invoiceUsdcAmount = useMemo(() => {
    if (effectiveCurrency === "USD") {
      return Number(Math.max(0, invoiceTotals.grandTotal).toFixed(2));
    }
    if (effectiveCurrency === "EUR") {
      const safeEurRate = Number.isFinite(eurToUsdcRate) && eurToUsdcRate > 0 ? eurToUsdcRate : 1.08;
      return Number(Math.max(0, invoiceTotals.grandTotal * safeEurRate).toFixed(2));
    }
    const safeRate = Number.isFinite(vndPerUsdc) && vndPerUsdc > 0 ? vndPerUsdc : 25500;
    const raw = invoiceTotals.grandTotal / safeRate;
    return raw > 0 ? Number(raw.toFixed(2)) : 0;
  }, [invoiceTotals.grandTotal, vndPerUsdc, eurToUsdcRate, effectiveCurrency]);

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

  useEffect(() => {
    if (!liveSolanaInvoiceUri) {
      setInvoiceLocalSolanaQrPng("");
      return;
    }
    let active = true;
    QRCode.toDataURL(liveSolanaInvoiceUri, {
      errorCorrectionLevel: "M",
      margin: 2,
      width: 240,
      color: { dark: "#064e3b", light: "#ffffff" },
    })
      .then((url) => {
        if (active) setInvoiceLocalSolanaQrPng(url);
      })
      .catch(() => {
        if (active) setInvoiceLocalSolanaQrPng("");
      });
    return () => {
      active = false;
    };
  }, [liveSolanaInvoiceUri]);

  const safeInvoiceFilenameStem = useMemo(() => {
    const cleaned = invoiceNo
      .trim()
      .replace(/[^a-zA-Z0-9._-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60);
    return cleaned || "DocForge-Invoice";
  }, [invoiceNo]);

  const invoiceExportPayload = useMemo(
    () => ({
      sellerName,
      clientName,
      invoiceNo,
      issueDate: isKit ? issueDate : undefined,
      dueDate: isKit ? dueDate : undefined,
      currency: effectiveCurrency,
      items: invoiceTotals.normalizedItems,
      subtotal: invoiceTotals.subtotal,
      discountPct: invoiceTotals.safeDiscountPct,
      discountAmount: invoiceTotals.discountAmount,
      taxPct: invoiceTotals.safeTaxPct,
      taxAmount: invoiceTotals.taxAmount,
      grandTotal: invoiceTotals.grandTotal,
      depositPct: isKit ? depositPct : undefined,
      paymentNotes: isKit ? paymentNotes : undefined,
      paymentRail: invoicePayRail,
      bankId,
      bankAcc,
      bankHolder,
      solanaWallet,
      usdcAmount: invoiceUsdcAmount,
      accentColor: isAll ? accentColor : "#0f172a",
      qrImageDataUrl:
        invoicePayRail === "solana"
          ? invoiceLocalSolanaQrPng
          : effectiveCurrency === "VND"
          ? invoiceLocalQrPng
          : undefined,
    }),
    [
      sellerName,
      clientName,
      invoiceNo,
      issueDate,
      dueDate,
      effectiveCurrency,
      invoiceTotals,
      depositPct,
      paymentNotes,
      invoicePayRail,
      bankId,
      bankAcc,
      bankHolder,
      solanaWallet,
      invoiceUsdcAmount,
      accentColor,
      invoiceLocalQrPng,
      invoiceLocalSolanaQrPng,
      isKit,
      isAll,
    ]
  );

  function handleSaveInvoicePreset() {
    if (!isKit) return;
    const maxPresets = entitlements.invoice.maxSavedPresets || 5;
    const label = presetName.trim() || `${sellerName.slice(0, 20)} (${effectiveCurrency})`;
    const next: SavedInvoicePreset[] = [
      {
        id: `preset-${Date.now()}`,
        label,
        sellerName,
        bankId,
        bankAcc,
        bankHolder,
        currency: effectiveCurrency,
        taxPct,
        discountPct,
        depositPct,
        paymentNotes,
        accentColor,
        items: items.slice(0, 12),
      },
      ...savedPresets,
    ].slice(0, maxPresets);
    setSavedPresets(next);
    setPresetName("");
    try {
      localStorage.setItem(INVOICE_PRESETS_KEY, JSON.stringify(next));
    } catch {}
  }

  function handleLoadInvoicePreset(p: SavedInvoicePreset) {
    setSellerName(p.sellerName);
    setBankId(p.bankId);
    setBankAcc(p.bankAcc);
    setBankHolder(p.bankHolder);
    setInvoiceCurrency(p.currency);
    setTaxPct(p.taxPct);
    setDiscountPct(p.discountPct);
    setDepositPct(p.depositPct);
    setPaymentNotes(p.paymentNotes);
    if (isAll && p.accentColor) setAccentColor(p.accentColor);
    if (Array.isArray(p.items) && p.items.length > 0) setItems(p.items);
  }

  function handleDeleteInvoicePreset(id: string) {
    const next = savedPresets.filter((p) => p.id !== id);
    setSavedPresets(next);
    try {
      localStorage.setItem(INVOICE_PRESETS_KEY, JSON.stringify(next));
    } catch {}
  }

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
        setDedupKeyCol("");
        trackClientEvent("tool_run", "csv-cleaner");
      }
    };
    reader.readAsText(file.slice(0, 600_000), "UTF-8");
    e.target.value = "";
  }

  const displayedQuizQuestions = useMemo(() => {
    if (studyMode === "retry-missed" && isKit) {
      const idSet = new Set(retryQuestionIds);
      return quizResult.questions.filter((q) => idSet.has(q.id));
    }
    return quizResult.questions;
  }, [studyMode, isKit, quizResult.questions, retryQuestionIds]);

  const effectiveAccent = isAll ? accentColor : "#0f172a";

  return (
    <section id="tools" className="mx-auto max-w-6xl px-4 py-8">
      {/* Active Tier Indicator Strip */}
      <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-slate-200 bg-white px-4 py-2.5 text-xs shadow-xs">
        <div className="flex flex-wrap items-center gap-2">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-bold ${
              tier === "ALL"
                ? "bg-amber-100 text-amber-900"
                : tier === "KIT"
                ? "bg-indigo-100 text-indigo-800"
                : tier === "PRO"
                ? "bg-emerald-100 text-emerald-800"
                : "bg-slate-100 text-slate-700"
            }`}
          >
            <Sparkles className="h-3 w-3" />
            {locale === "vi" ? "Tầng đang kích hoạt:" : "Active Tier:"}{" "}
            {getTierDisplayName(tier, locale)}
          </span>
          <span className="text-slate-500">
            {tier === "ALL"
              ? locale === "vi"
                ? "Đã mở 100% tính năng cao cấp nhất của cả 4 công cụ + 9 tài nguyên."
                : "100% flagship capabilities unlocked across all 4 tools + 9 downloads."
              : tier === "KIT"
              ? locale === "vi"
                ? "Đã mở Pro + KIT (Audit CV, Profile CSV, Flashcards, Hóa đơn đa tiền tệ + 5 file)."
                : "Pro + KIT unlocked (ATS Audit, CSV Profiler, Flashcards, Multi-Currency Invoices + 5 files)."
              : tier === "PRO"
              ? locale === "vi"
                ? "Đã mở giới hạn cơ bản + bỏ watermark + 2 file. Nâng cấp KIT/ALL để mở tính năng chuyên sâu."
                : "Core limits & watermarks removed + 2 files. Upgrade to KIT/ALL for deep power features."
              : locale === "vi"
              ? "Đang dùng bản Miễn phí. Mở khóa PRO (49k), KIT (79k) hoặc ALL (129k) để tăng sức mạnh công cụ."
              : "Free tier active. Unlock PRO ($4.99), KIT ($7.99), or ALL ($12.99) for deeper capabilities."}
          </span>
        </div>
        <Link href="/store" className="font-bold text-indigo-600 hover:underline">
          {locale === "vi" ? "So sánh 4 tầng ->" : "Compare 4 tiers ->"}
        </Link>
      </div>

      {/* Tool Tabs */}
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
                  ? "Phát hiện từ khóa thiếu (PRO), kiểm toán 6 mục CV & sinh câu Google XYZ (KIT), so khớp 5 JD cùng lúc & tạo Thư chào nhà tuyển dụng (ALL)."
                  : "Full keyword gaps (PRO), 6-section audit & dynamic XYZ rewrites (KIT), 5-JD batch match & Recruiter Pitch (ALL)."}
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setAtsRan(true);
                trackClientEvent("tool_run", "cv-ats");
                const fresh = analyzeCvAgainstJd(cvText, jdText, tier);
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
                <span key={i} className="rounded border border-slate-200 bg-white px-2 py-0.5 font-mono">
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
            <div className="mt-6 space-y-5 border-t border-slate-100 pt-6">
              <div className="grid gap-4 md:grid-cols-3">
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
                        className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-800"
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
                        className="rounded-md border border-rose-200 bg-rose-50 px-2 py-0.5 text-xs font-medium text-rose-800"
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
                      {atsResult.totalMissingCount > 5
                        ? locale === "vi"
                          ? `Mở khóa thêm ${atsResult.totalMissingCount - 5} từ khóa + đủ gợi ý (PRO)`
                          : `Unlock ${atsResult.totalMissingCount - 5} more missing keywords + tips (PRO)`
                        : locale === "vi"
                        ? "Mở khóa đầy đủ gợi ý & xuất báo cáo (PRO)"
                        : "Unlock full recommendations & report export (PRO)"}
                    </Link>
                  )}
                </div>
              </div>

              {/* Priority Recommendations + Tier Export Bar */}
              <div className="rounded-xl border border-slate-200 bg-white p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-bold text-slate-900">
                    {locale === "vi" ? "Đề xuất tối ưu ưu tiên" : "Priority Optimization Recommendations"}
                  </p>
                  <div className="flex flex-wrap gap-2">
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
                        {locale === "vi" ? "Tải .txt (PRO)" : "Export .txt (PRO)"}
                      </button>
                    ) : (
                      <Link
                        href="/checkout?product=pro-pass"
                        className="flex items-center gap-1 rounded-lg bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100"
                      >
                        <Lock className="h-3.5 w-3.5" />
                        {locale === "vi" ? "Mở khóa tải .txt (PRO)" : "Unlock .txt Export (PRO)"}
                      </Link>
                    )}
                    {isKit && atsResult.markdownReport && (
                      <button
                        type="button"
                        onClick={() =>
                          downloadTextFile(
                            "DocForge-ATS-Action-Plan.md",
                            atsResult.markdownReport || "",
                            "text/markdown;charset=utf-8"
                          )
                        }
                        className="flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                      >
                        <Download className="h-3.5 w-3.5" />
                        {locale === "vi" ? "Kế hoạch .md (KIT)" : "Action Plan .md (KIT)"}
                      </button>
                    )}
                    {isAll && atsResult.jsonReport && (
                      <button
                        type="button"
                        onClick={() =>
                          downloadTextFile(
                            "DocForge-ATS-Analysis.json",
                            atsResult.jsonReport || "",
                            "application/json;charset=utf-8"
                          )
                        }
                        className="flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-700"
                      >
                        <Download className="h-3.5 w-3.5" />
                        JSON API (ALL)
                      </button>
                    )}
                  </div>
                </div>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-700">
                  {atsResult.suggestions.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ul>
              </div>

              {/* KIT UPGRADE: 6-Section Audit + Weak Phrases + Dynamic XYZ Bullets */}
              {isKit ? (
                <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-indigo-600 px-2 py-0.5 text-[10px] font-bold text-white">KIT</span>
                      <h3 className="text-sm font-bold text-slate-900">
                        {locale === "vi"
                          ? `Kiểm toán 6 mục CV (${atsResult.sectionCoveragePct ?? 0}%) & Bộ viết lại Google XYZ`
                          : `6-Section Structural ATS Audit (${atsResult.sectionCoveragePct ?? 0}%) & Dynamic Google XYZ Bullets`}
                      </h3>
                    </div>
                  </div>

                  {atsResult.wordCount === 0 ? (
                    <p className="rounded-lg border border-indigo-200 bg-white p-3 text-xs text-slate-600">
                      {locale === "vi"
                        ? "Dán nội dung CV vào ô bên trên để chạy Kiểm toán 6 mục & bộ sinh câu Google XYZ."
                        : "Paste your resume text above to run the 6-section structural audit & Google XYZ rewrites."}
                    </p>
                  ) : (
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {atsResult.sectionAudit.map((sec) => (
                      <div
                        key={sec.section}
                        className={`rounded-lg border p-2.5 text-xs ${
                          sec.detected ? "border-emerald-200 bg-white" : "border-amber-200 bg-amber-50/70"
                        }`}
                      >
                        <div className="flex items-center gap-1.5 font-bold text-slate-900">
                          {sec.detected ? (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-600" />
                          ) : (
                            <XCircle className="h-3.5 w-3.5 shrink-0 text-amber-600" />
                          )}
                          {sec.section}
                        </div>
                        <p className="mt-1 text-[11px] text-slate-600">{sec.tip}</p>
                      </div>
                    ))}
                  </div>
                  )}

                  {atsResult.weakPhrases.length > 0 && (
                    <div className="rounded-lg border border-rose-200 bg-white p-3 text-xs">
                      <p className="font-bold text-rose-800">
                        {locale === "vi"
                          ? `Phát hiện ${atsResult.weakPhrases.length} cụm từ thụ động cần thay:`
                          : `Detected ${atsResult.weakPhrases.length} weak passive phrase(s):`}
                      </p>
                      <div className="mt-1.5 flex flex-wrap gap-2">
                        {atsResult.weakPhrases.map((w) => (
                          <span key={w.phrase} className="rounded bg-rose-50 px-2 py-1 text-[11px] text-rose-900">
                            &quot;{w.phrase}&quot; -&gt; <strong className="text-emerald-800">{w.replacement}</strong>
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {atsResult.xyzBulletTemplates.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-bold text-slate-800">
                        {locale === "vi"
                          ? "Mẫu dòng kinh nghiệm Google XYZ tạo theo từ khóa JD còn thiếu (bấm Copy):"
                          : "Copy-Ready Google XYZ Rewrite Starters tailored to your missing JD keywords:"}
                      </p>
                      {atsResult.xyzBulletTemplates.map((bullet, idx) => (
                        <div
                          key={idx}
                          className="flex items-start justify-between gap-2 rounded-lg border border-indigo-200 bg-white px-3 py-2 text-xs text-slate-800"
                        >
                          <span>{bullet}</span>
                          <button
                            type="button"
                            onClick={() => copyQuick(`xyz-${idx}`, bullet)}
                            className="inline-flex shrink-0 items-center gap-1 rounded bg-slate-900 px-2 py-1 text-[10px] font-semibold text-white"
                          >
                            <Copy className="h-3 w-3" />
                            {copiedId === `xyz-${idx}` ? "OK" : "Copy"}
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-indigo-300 bg-indigo-50/40 p-4 text-xs">
                  <div className="flex items-start gap-2 text-slate-700">
                    <Lock className="mt-0.5 h-4 w-4 shrink-0 text-indigo-600" />
                    <div>
                      <p className="font-bold text-indigo-950">
                        {locale === "vi"
                          ? "Nâng cấp tầng KIT (79k / $7.99): Kiểm toán 6 mục CV + Bắt cụm từ thụ động + Sinh mẫu Google XYZ + Xuất .md"
                          : "KIT Upgrade ($7.99): 6-Section Structural Audit + Passive-Phrase Detector + Dynamic XYZ Rewrites + .md Plan"}
                      </p>
                      <p className="mt-0.5 text-slate-600">
                        {locale === "vi"
                          ? "Kèm bộ 3 mẫu CV chuẩn ATS Anh-Việt & 60 động từ XYZ tải ngay."
                          : "Plus 3 bilingual EN/VI ATS Resume Templates & 60 Action Verbs Bank."}
                      </p>
                    </div>
                  </div>
                  <Link
                    href="/checkout?product=career-excel-bundle"
                    className="rounded-lg bg-indigo-600 px-3 py-1.5 font-bold text-white hover:bg-indigo-700"
                  >
                    {locale === "vi" ? "Mở khóa KIT ->" : "Unlock KIT ->"}
                  </Link>
                </div>
              )}

              {/* ALL EXCLUSIVE: Multi-JD Batch Comparison + Recruiter Pitch */}
              {isAll ? (
                <div className="rounded-xl border border-amber-300 bg-amber-50/40 p-4 space-y-4">
                  <div className="flex items-center gap-2">
                    <span className="rounded bg-amber-600 px-2 py-0.5 text-[10px] font-bold text-white">ALL</span>
                    <h3 className="text-sm font-bold text-slate-900">
                      {locale === "vi"
                        ? "So khớp 1 CV với tối đa 5 JD cùng lúc & Thư chào Nhà tuyển dụng"
                        : "Multi-JD Batch Fit Matrix (up to 5 JDs) & Tailored Recruiter Pitch"}
                    </h3>
                  </div>

                  {atsResult.recruiterPitch && (
                    <div className="rounded-lg border border-amber-200 bg-white p-3 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <p className="font-bold text-slate-900">
                          {locale === "vi" ? "Đoạn mở đầu gửi Nhà tuyển dụng (tạo tự động từ điểm mạnh CV):" : "Tailored Recruiter Intro Pitch:"}
                        </p>
                        <button
                          type="button"
                          onClick={() => copyQuick("pitch", atsResult.recruiterPitch || "")}
                          className="inline-flex items-center gap-1 rounded bg-slate-900 px-2 py-1 text-[10px] font-semibold text-white"
                        >
                          <Copy className="h-3 w-3" />
                          {copiedId === "pitch" ? "Copied!" : "Copy Pitch"}
                        </button>
                      </div>
                      <p className="mt-1.5 leading-relaxed text-slate-700">{atsResult.recruiterPitch}</p>
                    </div>
                  )}

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-slate-700">
                      {locale === "vi"
                        ? "Dán 2–5 JD cần so sánh (ngăn cách mỗi JD bằng dòng ---):"
                        : "Paste 2–5 target JDs separated by a --- line to rank best role fit:"}
                    </label>
                    <textarea
                      rows={5}
                      value={batchJdsText}
                      onChange={(e) => setBatchJdsText(e.target.value)}
                      className="w-full rounded-lg border border-amber-300 bg-white p-2.5 font-mono text-xs focus:border-slate-900 focus:outline-none"
                    />
                  </div>

                  {atsBatchResult && atsBatchResult.results.length > 0 && (
                    <div className="space-y-2">
                      <div className="grid gap-2 sm:grid-cols-3">
                        {atsBatchResult.results.map((r) => (
                          <div
                            key={r.index}
                            className={`rounded-lg border p-3 text-xs ${
                              r.index === atsBatchResult.bestMatchIndex
                                ? "border-emerald-400 bg-emerald-50/70"
                                : "border-slate-200 bg-white"
                            }`}
                          >
                            <div className="flex items-center justify-between gap-1">
                              <span className="truncate font-bold text-slate-900">{r.label}</span>
                              <span className="shrink-0 rounded bg-slate-900 px-1.5 py-0.5 font-mono font-bold text-white">
                                {r.score}/100
                              </span>
                            </div>
                            {r.index === atsBatchResult.bestMatchIndex && (
                              <span className="mt-1 inline-block rounded bg-emerald-700 px-1.5 py-0.5 text-[10px] font-bold text-white">
                                {locale === "vi" ? "Khớp tốt nhất" : "Best Fit"}
                              </span>
                            )}
                            <p className="mt-1.5 text-[11px] text-slate-600">
                              Match: {r.keywordMatchPct}% ({r.matchedCount} matched / {r.missingCount} missing)
                            </p>
                            {r.topMissing.length > 0 && (
                              <p className="mt-1 text-[11px] text-rose-700">
                                Gap: {r.topMissing.join(", ")}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                      {atsBatchResult.sharedMissingKeywords.length > 0 && (
                        <p className="text-[11px] text-slate-700">
                          <strong>{locale === "vi" ? "Từ khóa thiếu chung ở nhiều JD:" : "High-ROI keywords missing across multiple JDs:"}</strong>{" "}
                          {atsBatchResult.sharedMissingKeywords.join(", ")}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed border-amber-300 bg-amber-50/40 p-4 text-xs">
                  <div className="flex items-start gap-2 text-slate-700">
                    <Layers className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                    <div>
                      <p className="font-bold text-amber-950">
                        {locale === "vi"
                          ? "Độc quyền gói ALL (129k / $12.99): So khớp 1 CV với 5 JD cùng lúc + Thư chào nhà tuyển dụng + Xuất JSON"
                          : "ALL Flagship ($12.99): 5-JD Batch Fit Comparison + Auto Recruiter Pitch + Structured JSON API"}
                      </p>
                    </div>
                  </div>
                  <Link
                    href="/checkout?product=automation-blueprint"
                    className="rounded-lg bg-slate-900 px-3 py-1.5 font-bold text-white hover:bg-slate-800"
                  >
                    {locale === "vi" ? "Mở khóa ALL ->" : "Unlock ALL ->"}
                  </Link>
                </div>
              )}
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
                  ? "Không giới hạn dòng (PRO), phân tích cột & lọc trùng theo Email/SĐT + JSON (KIT), lọc tách dòng lỗi & JSON n8n/Supabase (ALL)."
                  : "Unlimited rows (PRO), Column Quality Profiler & Key-Column Dedup + JSON (KIT), Live Filter/Anomaly Split & Automation JSON (ALL)."}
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
              { key: "fixEmailTypos", vi: "Tự sửa lỗi tên miền (gmial/outlok)", en: "Fix email domain typos" },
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

          {/* KIT Key-Column Dedup & ALL Filter Bar */}
          <div className="mb-3 flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs">
            <label
              className="flex items-center gap-2 font-medium text-slate-700"
              title={!isKit ? "Upgrade to KIT ($7.99 / 79k) to unlock key-column deduplication" : undefined}
            >
              <span className="inline-flex items-center gap-1 rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold text-indigo-800">
                {!isKit && <Lock className="h-2.5 w-2.5" />}
                KIT
              </span>
              <span>{locale === "vi" ? "Khử trùng theo cột:" : "Deduplicate key:"}</span>
              <select
                disabled={!isKit}
                value={isKit && csvResult.headers.includes(dedupKeyCol) ? dedupKeyCol : ""}
                onChange={(e) => setDedupKeyCol(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs disabled:cursor-not-allowed disabled:opacity-50"
              >
                <option value="">{locale === "vi" ? "Toàn bộ dòng (Mặc định)" : "Full Row (Default)"}</option>
                {csvResult.headers.map((h) => (
                  <option key={h} value={h}>
                    {h}
                  </option>
                ))}
              </select>
            </label>

            <div
              className="flex flex-wrap items-center gap-2"
              title={!isAll ? "Upgrade to ALL ($12.99 / 129k) to unlock live row filtering & anomaly split" : undefined}
            >
              <span className="inline-flex items-center gap-1 rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                {!isAll && <Lock className="h-2.5 w-2.5" />}
                ALL
              </span>
              <div className="flex items-center gap-1.5">
                <Filter className="h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  disabled={!isAll}
                  value={isAll ? csvFilterQuery : ""}
                  onChange={(e) => setCsvFilterQuery(e.target.value)}
                  placeholder={locale === "vi" ? "Lọc dòng theo từ khóa..." : "Filter rows by keyword..."}
                  className="w-44 rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs disabled:cursor-not-allowed disabled:opacity-50"
                />
              </div>
              <label className="flex items-center gap-1.5 font-medium text-slate-700">
                <input
                  type="checkbox"
                  disabled={!isAll}
                  checked={isAll && csvOnlyModified}
                  onChange={(e) => setCsvOnlyModified(e.target.checked)}
                />
                {locale === "vi"
                  ? `Chỉ dòng sửa SĐT/Email/Công thức (${csvResult.modifiedRowCount})`
                  : `Phone/Email/Formula fixes only (${csvResult.modifiedRowCount})`}
              </label>
            </div>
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
                <span className="font-semibold text-indigo-700">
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

            <div className="flex flex-wrap gap-2">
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
                {locale === "vi" ? "Tải CSV Excel" : "Download CSV"}
              </button>

              {isKit && csvResult.jsonOutput && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile("DocForge-Cleaned-Records.json", csvResult.jsonOutput || "[]", "application/json;charset=utf-8")
                    }
                    className="flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    <Download className="h-3.5 w-3.5" />
                    JSON (KIT)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile("DocForge-CSV-Quality-Audit.md", csvResult.auditMarkdown || "", "text/markdown;charset=utf-8")
                    }
                    className="flex items-center gap-1 rounded-lg border border-indigo-300 bg-white px-3 py-2 text-xs font-semibold text-indigo-800 hover:bg-indigo-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Audit .md (KIT)
                  </button>
                </>
              )}

              {isAll && csvResult.automationBundleJson && (
                <button
                  type="button"
                  onClick={() =>
                    downloadTextFile(
                      "DocForge-Automation-Pipeline-Bundle.json",
                      csvResult.automationBundleJson || "{}",
                      "application/json;charset=utf-8"
                    )
                  }
                  className="flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-700"
                >
                  <Download className="h-3.5 w-3.5" />
                  Pipeline JSON (ALL)
                </button>
              )}
            </div>
          </div>

          {csvResult.truncatedFreeLimit && (
            <div className="mt-3 flex items-center justify-between rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <span>
                {locale === "vi"
                  ? `Bản miễn phí xử lý tối đa 50 dòng đầu (file của bạn có ${csvResult.originalRowCount} dòng).`
                  : `Free mode cleans up to 50 rows (your dataset has ${csvResult.originalRowCount} rows).`}
              </span>
              <Link href="/checkout?product=pro-pass" className="font-bold text-indigo-700 underline">
                {locale === "vi" ? "Mở khóa không giới hạn (PRO)" : "Unlock Unlimited Rows (PRO)"}
              </Link>
            </div>
          )}

          {/* KIT Column Quality Profiler */}
          {isKit && csvResult.columnProfiles.length > 0 ? (
            <div className="mt-4 rounded-xl border border-indigo-200 bg-indigo-50/40 p-4">
              <div className="mb-2 flex items-center gap-2">
                <span className="rounded bg-indigo-600 px-2 py-0.5 text-[10px] font-bold text-white">KIT</span>
                <h3 className="text-xs font-bold text-slate-900">
                  {locale === "vi" ? "Phân tích chất lượng & kiểu dữ liệu từng cột" : "Per-Column Data Quality & Schema Profiler"}
                </h3>
              </div>
              <div className="overflow-x-auto rounded-lg border border-indigo-200 bg-white">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
                    <tr>
                      <th className="px-3 py-2">Column</th>
                      <th className="px-3 py-2">Type</th>
                      <th className="px-3 py-2">Fill Rate</th>
                      <th className="px-3 py-2">Empty</th>
                      <th className="px-3 py-2">Unique</th>
                      <th className="px-3 py-2">Sample</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {csvResult.columnProfiles.map((col) => (
                      <tr key={col.index}>
                        <td className="px-3 py-1.5 font-semibold text-slate-900">{col.header}</td>
                        <td className="px-3 py-1.5">
                          <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-700">
                            {col.inferredType}
                          </span>
                        </td>
                        <td className="px-3 py-1.5 font-semibold text-emerald-700">{col.fillRatePct}%</td>
                        <td className="px-3 py-1.5 text-slate-600">{col.emptyCount}</td>
                        <td className="px-3 py-1.5 text-slate-700">{col.uniqueCount}</td>
                        <td className="px-3 py-1.5 font-mono text-[11px] text-slate-500">{col.sampleValue || "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          ) : !isKit ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-dashed border-indigo-300 bg-indigo-50/40 p-3.5 text-xs">
              <span className="flex items-center gap-2 text-slate-700">
                <Lock className="h-4 w-4 shrink-0 text-indigo-600" />
                {locale === "vi"
                  ? "Tầng KIT (79k) mở khóa Phân tích từng cột, Lọc trùng theo Email/SĐT, xuất JSON & Báo cáo Audit .md. Tầng ALL (129k) mở thêm Lọc/Tách dòng lỗi & Pipeline JSON."
                  : "KIT ($7.99) unlocks Column Profiler, Key-Column Dedup (Email/Phone) & JSON/Audit .md. ALL ($12.99) adds Live Row Filter, Anomaly Split & Automation Pipeline JSON."}
              </span>
              <Link href="/checkout?product=career-excel-bundle" className="font-bold text-indigo-700 hover:underline">
                {locale === "vi" ? "Xem gói KIT / ALL ->" : "Explore KIT / ALL ->"}
              </Link>
            </div>
          ) : null}

          {csvResult.headers.length > 0 && (
            <div className="mt-4">
              <div className="overflow-x-auto rounded-xl border border-slate-200">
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
              <p className="mt-1.5 text-[11px] text-slate-500">
                {locale === "vi"
                  ? `Đang hiển thị ${Math.min(15, csvResult.rows.length)} / ${csvResult.rows.length} dòng sạch${csvResult.filteredOutCount > 0 ? ` (đã lọc ẩn ${csvResult.filteredOutCount} dòng)` : ""}.`
                  : `Showing ${Math.min(15, csvResult.rows.length)} of ${csvResult.rows.length} cleaned rows${csvResult.filteredOutCount > 0 ? ` (${csvResult.filteredOutCount} filtered out)` : ""}.`}
              </p>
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
                  ? "Anki Basic/Cloze không giới hạn (PRO), Lật thẻ Flashcards & Ôn câu sai + Anki đảo chiều (KIT), Thi thử bấm giờ + Đề/Đáp án & LMS JSON (ALL)."
                  : "Unlimited Anki Basic/Cloze (PRO), Flashcard Flip, Retry-Missed & Reversed Anki (KIT), Timed Mock Exam, Exam+Key .md & LMS JSON (ALL)."}
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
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
                  className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  {ankiMode === "cloze" ? "Anki Cloze (PRO)" : "Anki Basic (PRO)"}
                </button>
              ) : (
                <Link
                  href="/checkout?product=pro-pass"
                  className="flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <Lock className="h-3.5 w-3.5" />
                  {locale === "vi" ? "PRO: Xuất Anki Cloze + Tags" : "PRO: Anki Cloze + Tags Export"}
                </Link>
              )}

              {isKit && quizResult.ankiReversedCsvWithBom && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile("DocForge-Anki-Reversed.csv", quizResult.ankiReversedCsvWithBom, "text/csv;charset=utf-8")
                    }
                    className="flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Reversed CSV (KIT)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile("DocForge-Study-Sheet.md", quizResult.studySheetMarkdown, "text/markdown;charset=utf-8")
                    }
                    className="flex items-center gap-1 rounded-lg border border-indigo-300 bg-white px-3 py-2 text-xs font-semibold text-indigo-800 hover:bg-indigo-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Study Sheet .md (KIT)
                  </button>
                </>
              )}

              {isAll && quizResult.examWithAnswerKeyMarkdown && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile("DocForge-Mock-Exam-And-Key.md", quizResult.examWithAnswerKeyMarkdown, "text/markdown;charset=utf-8")
                    }
                    className="flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-700"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Exam + Key .md (ALL)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile("DocForge-LMS-Quiz-Deck.json", quizResult.lmsJsonOutput, "application/json;charset=utf-8")
                    }
                    className="flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    LMS JSON (ALL)
                  </button>
                </>
              )}
            </div>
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
              setFlippedCards({});
              setRetryQuestionIds([]);
              setExamRunning(false);
              setExamFinished(false);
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
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              <span>
                {locale === "vi"
                  ? `Đã phát hiện ${quizResult.totalConceptsDetected} khái niệm. Bản miễn phí tạo 5 câu hỏi đầu — nâng cấp PRO để mở trọn bộ & xuất Anki Cloze.`
                  : `Detected ${quizResult.totalConceptsDetected} concepts. Free plan shows 5 questions — upgrade to PRO for unlimited questions & Anki export.`}
              </span>
              <Link href="/checkout?product=pro-pass" className="font-bold text-indigo-700 underline">
                {locale === "vi" ? "Mở khóa PRO ->" : "Unlock PRO ->"}
              </Link>
            </div>
          )}

          {/* Live Score Bar + KIT Study Mode Switcher + ALL Timed Exam Mode */}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-3">
              {examRunning ? (
                <span className="font-bold text-amber-900">
                  {locale === "vi"
                    ? `Đang thi bấm giờ — Đã chọn ${quizStats.answered}/${quizResult.questions.length} câu (ẩn đáp án tới khi nộp bài)`
                    : `Timed Exam Active — Answered ${quizStats.answered}/${quizResult.questions.length} (answers hidden until submit)`}
                </span>
              ) : (
                <span className="font-bold text-slate-900">
                  {locale === "vi" ? "Điểm hiện tại:" : "Live Score:"}{" "}
                  <span className="text-emerald-700">
                    {quizStats.correct}/{quizResult.questions.length}
                  </span>{" "}
                  <span className="font-normal text-slate-500">
                    ({quizStats.answered} {locale === "vi" ? "đã trả lời" : "answered"})
                  </span>
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  setSelectedAnswers({});
                  setFlippedCards({});
                  setRetryQuestionIds([]);
                  setStudyMode("quiz");
                  setExamRunning(false);
                  setExamFinished(false);
                }}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1 font-semibold text-slate-700 hover:bg-slate-100"
              >
                <RotateCcw className="h-3 w-3" />
                {locale === "vi" ? "Làm lại" : "Reset"}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setStudyMode("quiz")}
                className={`rounded-lg px-2.5 py-1 font-semibold ${
                  studyMode === "quiz" ? "bg-slate-900 text-white" : "border border-slate-300 bg-white text-slate-700"
                }`}
              >
                {locale === "vi" ? "Trắc nghiệm" : "Quiz"}
              </button>
              <button
                type="button"
                disabled={!isKit}
                onClick={() => {
                  setExamRunning(false);
                  setStudyMode("flashcards");
                }}
                className={`rounded-lg px-2.5 py-1 font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${
                  studyMode === "flashcards" ? "bg-indigo-600 text-white" : "border border-indigo-200 bg-white text-indigo-800"
                }`}
              >
                {!isKit && "🔒 "}Flashcards (KIT)
              </button>
              <button
                type="button"
                disabled={!isKit || examRunning}
                onClick={() => {
                  const snapshot = Array.from(quizStats.missedIds);
                  setRetryQuestionIds(snapshot);
                  if (snapshot.length > 0) {
                    // Clear previous wrong selections so the user genuinely re-attempts each missed card from scratch
                    setSelectedAnswers((prev) => {
                      const next = { ...prev };
                      for (const id of snapshot) delete next[id];
                      return next;
                    });
                  }
                  setExamFinished(false);
                  setStudyMode("retry-missed");
                }}
                className={`rounded-lg px-2.5 py-1 font-semibold disabled:cursor-not-allowed disabled:opacity-50 ${
                  studyMode === "retry-missed" ? "bg-indigo-600 text-white" : "border border-indigo-200 bg-white text-indigo-800"
                }`}
              >
                {!isKit && "🔒 "}
                {locale === "vi"
                  ? `Ôn câu sai (${quizStats.missedIds.size}) (KIT)`
                  : `Retry Missed (${quizStats.missedIds.size}) (KIT)`}
              </button>
              {isAll ? (
                examRunning ? (
                  <div className="inline-flex items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 rounded-lg bg-amber-100 px-2.5 py-1 font-mono font-bold text-amber-950">
                      <Timer className="h-3.5 w-3.5" />
                      {Math.floor(examSecondsLeft / 60)}:{String(examSecondsLeft % 60).padStart(2, "0")}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setExamRunning(false);
                        setExamFinished(true);
                      }}
                      className="rounded-lg bg-amber-600 px-2.5 py-1 font-bold text-white hover:bg-amber-700"
                    >
                      {locale === "vi" ? "Nộp bài" : "Submit Exam"}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={quizResult.questions.length === 0}
                    onClick={() => {
                      setSelectedAnswers({});
                      setRetryQuestionIds([]);
                      setStudyMode("quiz");
                      setExamFinished(false);
                      setExamSecondsLeft(Math.max(60, quizResult.questions.length * 45));
                      setExamRunning(true);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-amber-600 px-2.5 py-1 font-bold text-white hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Timer className="h-3.5 w-3.5" />
                    {locale === "vi" ? "Thi bấm giờ (ALL)" : "Timed Exam (ALL)"}
                  </button>
                )
              ) : (
                <Link
                  href="/checkout?product=automation-blueprint"
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-300 bg-amber-50 px-2.5 py-1 font-semibold text-amber-900 hover:bg-amber-100"
                >
                  <Lock className="h-3 w-3" />
                  {locale === "vi" ? "Thi bấm giờ (ALL)" : "Timed Exam (ALL)"}
                </Link>
              )}
            </div>
          </div>

          {examFinished && isAll && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-950">
              <span>
                <strong>
                  {locale === "vi" ? "Hoàn tất bài thi thử!" : "Mock Exam Graded!"}
                </strong>{" "}
                {locale === "vi" ? "Kết quả:" : "Final Grade:"}{" "}
                <strong>
                  {quizStats.correct}/{quizResult.questions.length} (
                  {quizResult.questions.length > 0
                    ? Math.round((quizStats.correct / quizResult.questions.length) * 100)
                    : 0}
                  %)
                </strong>{" "}
                —{" "}
                {locale === "vi"
                  ? "Đáp án đã khóa để đối chiếu. Bấm Làm lại hoặc Thi bấm giờ để làm lượt mới."
                  : "Answers locked for review. Click Reset or Timed Exam for a fresh attempt."}
              </span>
            </div>
          )}

          {/* Flashcards Flip View (KIT+) */}
          {studyMode === "flashcards" && isKit ? (
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {quizResult.questions.map((q) => {
                const flipped = Boolean(flippedCards[q.id]);
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => setFlippedCards((prev) => ({ ...prev, [q.id]: !prev[q.id] }))}
                    className={`rounded-xl border p-4 text-left transition ${
                      flipped
                        ? "border-indigo-400 bg-indigo-50/70"
                        : "border-slate-200 bg-white hover:border-slate-400"
                    }`}
                  >
                    <p className="text-[10px] font-bold uppercase text-slate-400">
                      Card #{q.id} • {flipped ? "BACK (Definition)" : "FRONT (Click to flip)"}
                    </p>
                    <p className="mt-2 text-sm font-bold text-slate-900">
                      {flipped ? q.explanation : q.concept}
                    </p>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              {studyMode === "retry-missed" && displayedQuizQuestions.length === 0 && (
                <p className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-xs font-semibold text-emerald-800">
                  {locale === "vi"
                    ? "Chưa có câu nào sai! Hãy làm bài ở chế độ Trắc nghiệm hoặc chọn lại toàn bộ câu hỏi."
                    : "Zero missed questions right now! Answer questions in Quiz mode first or switch back to all questions."}
                </p>
              )}
              {studyMode === "retry-missed" && displayedQuizQuestions.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs text-indigo-900">
                  <span>
                    <strong>{locale === "vi" ? "Chế độ Ôn câu sai (KIT):" : "Retry-Missed Drill (KIT):"}</strong>{" "}
                    {locale === "vi"
                      ? `Đang ôn lại ${displayedQuizQuestions.length} câu làm sai trước đó từ đầu.`
                      : `Clean active-recall drill on your ${displayedQuizQuestions.length} previously missed question(s).`}
                  </span>
                  <button
                    type="button"
                    onClick={() => setStudyMode("quiz")}
                    className="font-bold text-indigo-700 hover:underline"
                  >
                    {locale === "vi" ? "Về toàn bộ bộ đề ->" : "Back to all questions ->"}
                  </button>
                </div>
              )}
              {displayedQuizQuestions.map((q) => {
                const picked = selectedAnswers[q.id];
                const revealAnswers = !examRunning && (picked !== undefined || examFinished);
                return (
                  <div key={q.id} className="rounded-xl border border-slate-200 p-4">
                    <p className="font-semibold text-slate-900">
                      Q{q.id}. {q.prompt}
                    </p>
                    {ankiMode === "cloze" && !examRunning && (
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
                        if (examRunning) {
                          if (isSelected) {
                            cls = "border-indigo-500 bg-indigo-50 text-indigo-950 font-semibold";
                          }
                        } else if (revealAnswers) {
                          if (isCorrect) cls = "border-emerald-500 bg-emerald-50 text-emerald-900 font-semibold";
                          else if (isSelected) cls = "border-rose-400 bg-rose-50 text-rose-900";
                        }
                        return (
                          <button
                            key={oIdx}
                            type="button"
                            disabled={examFinished}
                            onClick={() => {
                              if (examFinished) return;
                              setSelectedAnswers((prev) => ({ ...prev, [q.id]: oIdx }));
                            }}
                            className={`rounded-lg border p-2.5 text-left text-xs transition disabled:cursor-default ${cls}`}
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
          )}
        </div>
      )}

      {/* ================= TOOL 4: FREELANCE INVOICE + VIETQR / SOLANA ================= */}
      {activeTab === "invoice-qr" && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                {locale === "vi" ? "Tạo Báo giá / Hóa đơn PDF gắn mã VietQR & Solana tự động" : "Freelance Invoice & Quotation PDF + Live VietQR / Solana"}
              </h2>
              <p className="text-sm text-slate-600">
                {locale === "vi"
                  ? "PDF sạch không watermark (PRO), Đa tiền tệ VND/USD/EUR + Lưu mẫu Studio + CSV (KIT), Tải Hóa đơn HTML gửi khách + Chia cọc 50/50 + JSON kế toán (ALL)."
                  : "Watermark-free PDF (PRO), Multi-currency VND/USD/EUR + Saved Presets + CSV (KIT), Standalone Branded HTML Invoice + 50/50 Split + Accounting JSON (ALL)."}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  trackClientEvent("tool_run", "invoice-print");
                  window.print();
                }}
                className="flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Printer className="h-4 w-4" />
                {locale === "vi" ? "In / Lưu PDF" : "Print / Save PDF"}
              </button>
              {isKit && (
                <button
                  type="button"
                  onClick={() =>
                    downloadTextFile(
                      `${safeInvoiceFilenameStem}.csv`,
                      buildInvoiceCsv(invoiceExportPayload),
                      "text/csv;charset=utf-8"
                    )
                  }
                  className="flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <Download className="h-3.5 w-3.5" />
                  CSV (KIT)
                </button>
              )}
              {isAll && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile(
                        `${safeInvoiceFilenameStem}.html`,
                        buildStandaloneInvoiceHtml(invoiceExportPayload),
                        "text/html;charset=utf-8"
                      )
                    }
                    className="flex items-center gap-1 rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-700"
                  >
                    <Download className="h-3.5 w-3.5" />
                    HTML (ALL)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      downloadTextFile(
                        `${safeInvoiceFilenameStem}.json`,
                        buildInvoiceAccountingJson(invoiceExportPayload),
                        "application/json;charset=utf-8"
                      )
                    }
                    className="flex items-center gap-1 rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-50"
                  >
                    <Download className="h-3.5 w-3.5" />
                    JSON (ALL)
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="no-print mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-slate-700">
                {locale === "vi" ? "Cổng QR:" : "Payment QR:"}
              </span>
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

            {/* KIT Multi-Currency & ALL Brand Accent Swatches */}
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-1.5 font-semibold text-slate-700">
                <span className="rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold text-indigo-800">KIT</span>
                <select
                  disabled={!isKit}
                  value={effectiveCurrency}
                  onChange={(e) => setInvoiceCurrency(e.target.value as InvoiceCurrency)}
                  className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs disabled:opacity-50"
                >
                  <option value="VND">VND (₫)</option>
                  <option value="USD">USD ($)</option>
                  <option value="EUR">EUR (€)</option>
                </select>
              </label>

              {isAll && (
                <div className="flex items-center gap-1.5">
                  <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">ALL</span>
                  {ACCENT_PALETTE.map((c) => (
                    <button
                      key={c.hex}
                      type="button"
                      title={c.label}
                      onClick={() => setAccentColor(c.hex)}
                      className={`h-5 w-5 rounded-full border-2 ${
                        accentColor === c.hex ? "border-slate-900 scale-110" : "border-white"
                      }`}
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* KIT Saved Presets Manager */}
          {isKit && (
            <div className="no-print mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50/40 px-3.5 py-2.5 text-xs">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded bg-indigo-600 px-1.5 py-0.5 text-[10px] font-bold text-white">KIT</span>
                <span className="font-semibold text-slate-800">
                  {locale === "vi" ? "Mẫu Studio đã lưu:" : "Saved Studio Presets:"}
                </span>
                {savedPresets.length === 0 ? (
                  <span className="text-slate-500">{locale === "vi" ? "Chưa có mẫu nào" : "None yet"}</span>
                ) : (
                  savedPresets.map((p) => (
                    <span
                      key={p.id}
                      className="inline-flex items-center gap-1 rounded-lg border border-indigo-200 bg-white px-2 py-0.5"
                    >
                      <button
                        type="button"
                        onClick={() => handleLoadInvoicePreset(p)}
                        className="font-semibold text-indigo-800 hover:underline"
                      >
                        {p.label}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteInvoicePreset(p.id)}
                        className="text-slate-400 hover:text-rose-600"
                        title="Delete preset"
                      >
                        ×
                      </button>
                    </span>
                  ))
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={presetName}
                  onChange={(e) => setPresetName(e.target.value)}
                  placeholder={locale === "vi" ? "Tên mẫu..." : "Preset name..."}
                  className="w-32 rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                />
                <button
                  type="button"
                  onClick={handleSaveInvoicePreset}
                  className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1 font-semibold text-white hover:bg-indigo-700"
                >
                  <Save className="h-3 w-3" />
                  {locale === "vi" ? "Lưu mẫu" : "Save"}
                </button>
              </div>
            </div>
          )}

          <div className="no-print mb-4 grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-3">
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
                {effectiveCurrency === "VND" ? (
                  <input
                    type="number"
                    min={1000}
                    step={500}
                    value={vndPerUsdc}
                    onChange={(e) => setVndPerUsdc(Number(e.target.value))}
                    placeholder="VND / 1 USDC Rate"
                    title="VND per 1 USDC"
                    className="rounded-lg border border-emerald-300 bg-white px-3 py-2 text-sm"
                  />
                ) : effectiveCurrency === "EUR" ? (
                  <input
                    type="number"
                    min={0.5}
                    max={3}
                    step={0.01}
                    value={eurToUsdcRate}
                    onChange={(e) => setEurToUsdcRate(Number(e.target.value))}
                    placeholder="USDC / 1 EUR Rate"
                    title="USDC per 1 EUR"
                    className="rounded-lg border border-emerald-300 bg-white px-3 py-2 text-sm"
                  />
                ) : (
                  <div className="flex items-center rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-900">
                    1.00 USD = 1.00 USDC (1:1)
                  </div>
                )}
              </>
            )}

            {/* KIT Dates, Deposit % & Terms */}
            {isKit && (
              <>
                <label className="text-xs text-slate-600">
                  {locale === "vi" ? "Ngày lập:" : "Issue Date:"}
                  <input
                    type="date"
                    value={issueDate}
                    onChange={(e) => setIssueDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </label>
                <label className="text-xs text-slate-600">
                  {locale === "vi" ? "Hạn thanh toán:" : "Due Date:"}
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </label>
                <label className="text-xs text-slate-600">
                  {locale === "vi" ? "Tỷ lệ đặt cọc (%):" : "Deposit Milestone (%):"}
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={depositPct}
                    onChange={(e) => setDepositPct(Number(e.target.value))}
                    className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs"
                  />
                </label>
                <textarea
                  rows={2}
                  value={paymentNotes}
                  onChange={(e) => setPaymentNotes(e.target.value)}
                  placeholder={locale === "vi" ? "Điều khoản thanh toán & phạm vi công việc..." : "Payment terms & revision policy..."}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs sm:col-span-3"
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
                  step={effectiveCurrency === "VND" ? 50000 : 10}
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
                  setItems((prev) => [
                    ...prev,
                    { description: "Hang muc moi", qty: 1, unitPrice: effectiveCurrency === "VND" ? 300000 : 50 },
                  ])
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
          <div className="overflow-hidden rounded-xl border border-slate-300 bg-white">
            <div
              className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 p-6"
              style={isAll ? { backgroundColor: effectiveAccent, color: "#ffffff" } : undefined}
            >
              <div>
                <p className={`text-xl font-extrabold ${isAll ? "text-white" : "text-slate-900"}`}>{sellerName}</p>
                <p className={`mt-1 text-xs ${isAll ? "text-white/85" : "text-slate-500"}`}>
                  {locale === "vi" ? "Khách hàng:" : "Billed to:"}{" "}
                  <strong className={isAll ? "text-white" : "text-slate-800"}>{clientName}</strong>
                </p>
              </div>
              <div className="text-right">
                <p className={`text-sm font-bold uppercase tracking-wider ${isAll ? "text-white" : "text-slate-900"}`}>
                  INVOICE / QUOTATION
                </p>
                <p className={`font-mono text-xs ${isAll ? "text-white/90" : "text-slate-600"}`}>{invoiceNo}</p>
                {isKit && (
                  <p className={`mt-1 text-[11px] ${isAll ? "text-white/80" : "text-slate-500"}`}>
                    {issueDate} -&gt; {dueDate}
                  </p>
                )}
              </div>
            </div>

            <div className="p-6">
              <table className="w-full text-left text-sm">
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
                      <td className="py-2.5 text-right text-slate-700">
                        {formatInvoiceMoney(it.unitPrice, effectiveCurrency)}
                      </td>
                      <td className="py-2.5 text-right font-semibold text-slate-900">
                        {formatInvoiceMoney(it.lineTotal, effectiveCurrency)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="mt-6 flex flex-wrap items-end justify-between gap-6 border-t border-slate-200 pt-4">
                <div>
                  {invoicePayRail === "vietqr" && effectiveCurrency === "VND" && (liveInvoiceQrUrl || invoiceLocalQrPng) && (
                    <div className="flex items-center gap-3">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={invoiceQrFallback && invoiceLocalQrPng ? invoiceLocalQrPng : liveInvoiceQrUrl || invoiceLocalQrPng}
                        alt="VietQR Payment"
                        onError={() => {
                          if (invoiceLocalQrPng) setInvoiceQrFallback(true);
                        }}
                        className="h-32 w-32 rounded-lg border border-slate-200 bg-white object-contain p-1"
                      />
                      <div className="text-xs text-slate-600">
                        <p className="font-bold text-slate-900">VietQR Auto Payment</p>
                        <p>Bank: {bankId} — {bankAcc}</p>
                        <p>Holder: {bankHolder}</p>
                        <p>Memo: {invoiceNo}</p>
                        {invoiceLocalQrPng && (
                          <button
                            type="button"
                            onClick={() => setInvoiceQrFallback((v) => !v)}
                            className="no-print mt-1 text-[10px] font-semibold text-indigo-600 hover:underline"
                          >
                            {invoiceQrFallback ? "Use VietQR.io" : "Switch to Offline NAPAS247 QR"}
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                  {invoicePayRail === "vietqr" && effectiveCurrency !== "VND" && (
                    <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600">
                      {locale === "vi"
                        ? `Hóa đơn ${effectiveCurrency}: chuyển sang cổng Solana Pay (USDC) hoặc đính kèm link PayPal/Wise trong Ghi chú.`
                        : `${effectiveCurrency} invoice: switch to Solana Pay (USDC) or include PayPal/Wise details in Terms & Notes.`}
                    </p>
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

                <div className="w-64 space-y-1 text-sm">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal:</span>
                    <span>{formatInvoiceMoney(invoiceTotals.subtotal, effectiveCurrency)}</span>
                  </div>
                  {invoiceTotals.discountAmount > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span>Discount ({invoiceTotals.safeDiscountPct}%):</span>
                      <span>-{formatInvoiceMoney(invoiceTotals.discountAmount, effectiveCurrency)}</span>
                    </div>
                  )}
                  {invoiceTotals.taxAmount > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span>VAT ({invoiceTotals.safeTaxPct}%):</span>
                      <span>{formatInvoiceMoney(invoiceTotals.taxAmount, effectiveCurrency)}</span>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-slate-300 pt-2 text-base font-extrabold text-slate-900">
                    <span>TOTAL:</span>
                    <span>{formatInvoiceMoney(invoiceTotals.grandTotal, effectiveCurrency)}</span>
                  </div>
                </div>
              </div>

              {/* Milestone Split: Compact summary for KIT, Full Branded Split Banner for ALL */}
              {isAll && depositPct > 0 && depositPct < 100 ? (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50/60 px-4 py-2.5 text-xs text-amber-950">
                  <span>
                    <strong>{locale === "vi" ? "Chia đợt thanh toán (ALL):" : "Milestone Split (ALL):"}</strong>{" "}
                    {locale === "vi" ? "Đặt cọc" : "Deposit"} ({milestoneSplit.depositPct}%):{" "}
                    <strong>{formatInvoiceMoney(milestoneSplit.depositAmount, effectiveCurrency)}</strong>
                  </span>
                  <span>
                    {locale === "vi" ? "Bàn giao cuối" : "Final Balance"} ({100 - milestoneSplit.depositPct}%):{" "}
                    <strong>{formatInvoiceMoney(milestoneSplit.balanceAmount, effectiveCurrency)}</strong>
                  </span>
                </div>
              ) : isKit && depositPct > 0 && depositPct < 100 ? (
                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-indigo-200 bg-indigo-50/50 px-3.5 py-2 text-xs text-indigo-950">
                  <span>
                    {locale === "vi" ? "Đặt cọc" : "Deposit"} ({milestoneSplit.depositPct}%):{" "}
                    <strong>{formatInvoiceMoney(milestoneSplit.depositAmount, effectiveCurrency)}</strong>
                  </span>
                  <span>
                    {locale === "vi" ? "Còn lại khi bàn giao" : "Balance on handoff"} ({100 - milestoneSplit.depositPct}%):{" "}
                    <strong>{formatInvoiceMoney(milestoneSplit.balanceAmount, effectiveCurrency)}</strong>
                  </span>
                </div>
              ) : null}

              {isKit && paymentNotes.trim() && (
                <div className="mt-4 rounded-lg bg-slate-50 p-3 text-xs text-slate-600">
                  <p className="font-bold text-slate-800">{locale === "vi" ? "Điều khoản & Ghi chú:" : "Terms & Notes:"}</p>
                  <p className="mt-1 whitespace-pre-line">{paymentNotes}</p>
                </div>
              )}

              {!isPro ? (
                <div className="mt-4 flex items-center justify-between border-t border-dashed border-slate-200 pt-3 text-[11px] text-slate-400">
                  <span>Generated free with DocForge AI (Upgrade Pro to remove watermark)</span>
                  <Link href="/checkout?product=pro-pass" className="no-print font-semibold text-indigo-600 hover:underline">
                    {locale === "vi" ? "Bỏ watermark (PRO) ->" : "Remove watermark (PRO) ->"}
                  </Link>
                </div>
              ) : (
                <div className="no-print mt-3 flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-emerald-700">
                  <span className="flex items-center gap-1">
                    <CheckCircle2 className="h-4 w-4" />
                    {locale === "vi" ? `Bản ${tier} sạch — Đã bỏ watermark khi in PDF` : `Clean ${tier} Export — Watermark removed`}
                  </span>
                  {!isAll && (
                    <Link
                      href={`/checkout?product=${isKit ? "automation-blueprint" : "career-excel-bundle"}`}
                      className="font-semibold text-indigo-600 hover:underline"
                    >
                      {isKit
                        ? locale === "vi"
                          ? "Lên ALL để tải Hóa đơn HTML độc lập & chia cọc 50/50 ->"
                          : "Go ALL for standalone branded HTML invoice & 50/50 split ->"
                        : locale === "vi"
                        ? "Lên KIT để dùng VND/USD/EUR, lưu mẫu Studio & xuất CSV ->"
                        : "Go KIT for multi-currency, saved studio presets & CSV ->"}
                    </Link>
                  )}
                </div>
              )}
            </div>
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
