"use client";

import React, { useState } from "react";
import {
  BarChart3,
  Download,
  RefreshCw,
  CheckCircle2,
  XCircle,
  Copy,
  ExternalLink,
  Bot,
  Play,
  Lock,
} from "lucide-react";

interface DashboardData {
  storageMode: string;
  seoPostsCount: number;
  metrics: {
    pageviews: number;
    toolRuns: number;
    aiChats: number;
    checkoutOpens: number;
    pendingOrders: number;
    paidOrders: number;
    solanaDevnetPaidOrders?: number;
    solanaDevnetUsdcVolume?: number;
    conversionRatePct: number;
    revenueVndDirect: number;
    revenueUsdDirect: number;
    totalRevenueVnd: number;
    totalCostVnd: number;
    netProfitVnd: number;
    usdToVndRate: number;
    subscribersCount?: number;
  };
  utmBreakdown: Record<string, number>;
  recentOrders: Array<{
    order_code: string;
    product_name: string;
    market: string;
    currency: string;
    amount: number;
    payment_method: string;
    status: string;
    license_key?: string;
    utm_source?: string;
    created_at: string;
  }>;
  automationRuns: Array<{
    runId: string;
    timestamp: string;
    mode: string;
    topicsDiscovered: number;
    seoPostsCreated: number;
    socialPostsPublished: number;
    leadsFound: number;
    status: string;
    notes?: string;
  }>;
  leads: Array<{
    id: string;
    source: string;
    title: string;
    url: string;
    matched_tool: string;
    draft_reply: string;
    status: "NEW" | "APPROVED" | "DISMISSED";
    discovered_at: string;
  }>;
  feedback?: Array<{
    id: string;
    tool_name: string;
    category: "BUG" | "FEATURE" | "UX" | "AUTO_ERROR";
    rating?: number;
    message: string;
    status: "OPEN" | "RESOLVED";
    created_at: string;
  }>;
  evolutionLogs?: Array<{
    cycleId: string;
    timestamp: string;
    trigger: string;
    mode: string;
    openFeedbackCount: number;
    auditStatus: string;
    proSourcesStudied: string[];
    issuesDetected: string[];
    improvementShipped: {
      targetModule: string;
      summary: string;
      userImpact: string;
      verification: string;
    };
    nextCycleHypothesis: string;
  }>;
  seedingPacks?: Array<{
    packId: string;
    createdAt: string;
    toolFocus: string;
    theme: string;
    engine: string;
    fbGroupVi: string;
    linkedinThreadsEn: string;
    tiktok30sScriptVi: string;
    ctaUrl: string;
  }>;
  opportunities?: Array<{
    id: string;
    track: "BOUNTY" | "FREELANCE_GIG";
    tier: "GOLD" | "SILVER";
    source: string;
    title: string;
    url: string;
    publishedAt: string;
    discoveredAt: string;
    estimatedRewardUsd: number | null;
    rewardLabel: string;
    matchedSkills: string[];
    ctq: {
      rewardClarity: number;
      freshnessLowCompetition: number;
      aiSolvability: number;
      scopeClarity: number;
      payerCredibility: number;
      paymentFit: number;
      total: number;
    };
    blueprintSummary: string;
    proposalOrPrompt: string;
    recommendedQuoteUsd?: number;
    status: "QUALIFIED" | "IN_PROGRESS" | "SUBMITTED" | "WON" | "DISMISSED";
    aiEngine: string;
  }>;
  machine4Spc?: Array<{
    runId: string;
    timestamp: string;
    mode: string;
    totalScanned: number;
    bountiesScanned: number;
    gigsScanned: number;
    passedGold: number;
    passedSilver: number;
    rejectedCount: number;
    firstPassYieldPct: number;
    pipelineValueUsd: number;
    defectPareto: Record<string, number>;
    auditGateStatus: string;
  }>;
}

export default function DashboardPage() {
  const [password, setPassword] = useState("");
  const [authed, setAuthed] = useState(false);
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [actionMsg, setActionMsg] = useState("");
  const [issuedKey, setIssuedKey] = useState("");
  const [copiedKeyId, setCopiedKeyId] = useState("");
  const [manualOrderCode, setManualOrderCode] = useState("");
  const [manualProductId, setManualProductId] = useState("pro-pass");
  const [manualMarket, setManualMarket] = useState<"VN" | "GLOBAL">("VN");
  const [manualSubmitting, setManualSubmitting] = useState(false);
  const [oppFilter, setOppFilter] = useState<"ALL" | "BOUNTY" | "FREELANCE_GIG" | "GOLD">("ALL");

  function handleManualCodeChange(val: string) {
    const upper = val.toUpperCase();
    setManualOrderCode(upper);
    const m = upper.trim().match(/^DF([VG])([PKA])[A-Z0-9]{5,12}$/);
    if (m) {
      setManualMarket(m[1] === "G" ? "GLOBAL" : "VN");
      setManualProductId(
        m[2] === "A" ? "automation-blueprint" : m[2] === "K" ? "career-excel-bundle" : "pro-pass"
      );
    }
  }

  function copyAdminKey(id: string, key: string) {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(key).catch(() => {});
    }
    setCopiedKeyId(id);
    setTimeout(() => setCopiedKeyId(""), 1800);
  }

  async function loadStats(pass = password) {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/stats", {
        headers: { "x-admin-password": pass },
        cache: "no-store",
      });
      if (!res.ok) {
        setAuthed(false);
        setError("Sai mật khẩu Admin.");
        return;
      }
      const json = (await res.json()) as DashboardData;
      setData(json);
      setAuthed(true);
    } catch {
      setError("Không thể kết nối API dashboard.");
    } finally {
      setLoading(false);
    }
  }

  async function markOrderPaidAction(orderCode: string, action: "confirm_payment" | "simulate_payment") {
    setActionMsg("");
    setIssuedKey("");
    try {
      const res = await fetch("/api/admin/stats", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-password": password,
        },
        body: JSON.stringify({ action, orderCode }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok) {
        setIssuedKey(json.licenseKey || "");
        setActionMsg(
          `${action === "confirm_payment" ? "PAID Confirmed" : "Sandbox PAID"} -> Order ${orderCode} | Key: ${json.licenseKey}`
        );
        await loadStats();
      } else {
        setActionMsg(json.error || `Failed (HTTP ${res.status})`);
      }
    } catch {
      setActionMsg("Network error confirming payment.");
    }
  }

  async function handleManualConfirm(e: React.FormEvent) {
    e.preventDefault();
    if (manualSubmitting) return;
    setManualSubmitting(true);
    setActionMsg("");
    setIssuedKey("");
    try {
      const res = await fetch("/api/admin/stats", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-admin-password": password,
        },
        body: JSON.stringify({
          action: "manual_confirm_payment",
          orderCode: manualOrderCode.trim().toUpperCase(),
          productId: manualProductId,
          market: manualMarket,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.licenseKey) {
        const finalCode = json.order?.order_code || manualOrderCode.trim().toUpperCase();
        setIssuedKey(json.licenseKey);
        setActionMsg(`Manual PAID Confirmed -> Order ${finalCode} | License Key: ${json.licenseKey}`);
        setManualOrderCode("");
        await loadStats();
      } else {
        setActionMsg(json.error || `Manual confirm failed (HTTP ${res.status})`);
      }
    } catch {
      setActionMsg("Network error issuing manual license key.");
    } finally {
      setManualSubmitting(false);
    }
  }

  async function handleExportCsv() {
    setActionMsg("");
    try {
      const res = await fetch("/api/admin/stats?format=csv", {
        headers: { "x-admin-password": password },
        cache: "no-store",
      });
      if (!res.ok) {
        setActionMsg(`Xuất CSV thất bại (HTTP ${res.status}).`);
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "DocForge-PnL-Orders-Report.csv";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch {
      setActionMsg("Lỗi mạng khi xuất file CSV.");
    }
  }

  async function updateLead(id: string, status: "APPROVED" | "DISMISSED") {
    await fetch("/api/admin/leads", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-admin-password": password,
      },
      body: JSON.stringify({ id, status }),
    });
    await loadStats();
  }

  async function resolveFeedbackItem(id: string) {
    await fetch("/api/admin/feedback", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-admin-password": password,
      },
      body: JSON.stringify({ id }),
    });
    await loadStats();
  }

  async function updateOpportunity(
    id: string,
    status: "QUALIFIED" | "IN_PROGRESS" | "SUBMITTED" | "WON" | "DISMISSED"
  ) {
    await fetch("/api/admin/opportunities", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
        "x-admin-password": password,
      },
      body: JSON.stringify({ id, status }),
    });
    await loadStats();
  }

  if (!authed || !data) {
    return (
      <div className="mx-auto max-w-md px-4 py-16">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2 text-slate-900">
            <Lock className="h-5 w-5" />
            <h1 className="text-xl font-extrabold">Live P&amp;L &amp; Automation Dashboard</h1>
          </div>
          <p className="mt-2 text-xs text-slate-600">
            Trang báo cáo thời gian thực cho chủ dự án &amp; trình chiếu nộp bài tập (Doanh thu thực, Chi phí, Lợi nhuận ròng, Lịch sử Bot 24/7 và Danh sách Warm Leads).
          </p>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              loadStats();
            }}
            className="mt-4 space-y-3"
          >
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Admin Password"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
            {error && <p className="text-xs font-medium text-rose-600">{error}</p>}
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-800"
            >
              {loading ? "Đang tải..." : "Đăng nhập Dashboard"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const m = data.metrics;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <BarChart3 className="h-6 w-6 text-slate-900" />
            <h1 className="text-2xl font-extrabold text-slate-900">
              Autonomous Revenue P&amp;L &amp; Growth Telemetry
            </h1>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-[11px] font-bold text-slate-700">
              {data.storageMode}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-500">
            100% số liệu thật từ hệ thống — xuất CSV trực tiếp để chèn vào báo cáo bài tập.
          </p>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => loadStats()}
            className="flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Làm mới
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <Download className="h-3.5 w-3.5" />
            Xuất báo cáo P&amp;L (.CSV)
          </button>
        </div>
      </div>

      {data.storageMode === "LOCAL_JSON" && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">
          <strong>Cảnh báo lưu trữ Serverless (LOCAL_JSON):</strong> Chưa cấu hình <code>SUPABASE_URL</code> + <code>SUPABASE_SERVICE_ROLE_KEY</code> nên đơn hàng lưu tạm trên từng container Lambda. Hãy thêm Supabase Free Tier để webhook Casso/SePay/PayPal đồng bộ trạng thái 100% giữa mọi phiên — hoặc dùng form <strong>Duyệt / Cấp Key thủ công</strong> bên dưới để tạo Key HMAC hợp lệ vĩnh viễn cho khách.
        </div>
      )}

      {actionMsg && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-900">
          <span className="break-all">{actionMsg}</span>
          {issuedKey && (
            <button
              type="button"
              onClick={() => copyAdminKey("banner", issuedKey)}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-800"
            >
              <Copy className="h-3 w-3" />
              {copiedKeyId === "banner" ? "Đã copy Key!" : "Copy License Key"}
            </button>
          )}
        </div>
      )}

      {/* P&L KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold uppercase text-slate-500">Tổng Doanh Thu (Quy đổi VNĐ)</p>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">
            {m.totalRevenueVnd.toLocaleString("vi-VN")}₫
          </p>
          <p className="mt-1 text-xs text-slate-500">
            VN: {m.revenueVndDirect.toLocaleString("vi-VN")}₫ | Global: ${m.revenueUsdDirect} USD
          </p>
          <p className="mt-0.5 text-[11px] font-medium text-emerald-700">
            Solana Devnet Test: {m.solanaDevnetPaidOrders ?? 0} orders ({(m.solanaDevnetUsdcVolume ?? 0).toFixed(2)} USDC — excluded from fiat P&amp;L)
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold uppercase text-slate-500">Lợi Nhuận Ròng (Net Profit)</p>
          <p
            className={`mt-2 text-2xl font-extrabold ${
              m.netProfitVnd >= 0 ? "text-emerald-700" : "text-rose-600"
            }`}
          >
            {m.netProfitVnd.toLocaleString("vi-VN")}₫
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Chi phí hạ tầng &amp; API: {m.totalCostVnd.toLocaleString("vi-VN")}₫
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold uppercase text-slate-500">Phễu Chuyển Đổi (Funnel)</p>
          <p className="mt-2 text-2xl font-extrabold text-indigo-700">{m.conversionRatePct}%</p>
          <p className="mt-1 text-xs text-slate-500">
            {m.paidOrders} đơn PAID / {m.checkoutOpens} lượt mở Checkout
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5">
          <p className="text-xs font-semibold uppercase text-slate-500">Traffic, SEO &amp; Retention</p>
          <p className="mt-2 text-2xl font-extrabold text-slate-900">{data.seoPostsCount} bài SEO</p>
          <p className="mt-1 text-xs text-slate-500">
            {m.pageviews} views • {m.toolRuns} tool runs • {m.subscribersCount || 0} subscribers
          </p>
        </div>
      </div>

      {/* Machine 4: Six Sigma (6σ) Autonomous Bounty & Freelance Hunter */}
      <div className="rounded-2xl border border-indigo-200 bg-white p-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-bold text-white">
                6σ DMAIC
              </span>
              <h2 className="text-base font-extrabold text-slate-900">
                Cỗ máy 4 — Săn Kèo Bounty USD &amp; Freelance Gigs (Tiêu chuẩn Six Sigma)
              </h2>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Tự quét GitHub/Algora Bounties &amp; tin thuê dịch vụ mỗi 6 giờ -&gt; Lọc 4 cổng Poka-Yoke chống kèo rác/lừa đảo/hết hạn -&gt; Chấm điểm CTQ 6 chiều (0–100) -&gt; AI soạn sẵn Phương án kỹ thuật &amp; Thư báo giá.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5 text-xs">
            {(
              [
                { id: "ALL", label: "Tất cả" },
                { id: "BOUNTY", label: "Track A: Bounty USD" },
                { id: "FREELANCE_GIG", label: "Track B: Freelance" },
                { id: "GOLD", label: "Gold (>=80)" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setOppFilter(tab.id)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                  oppFilter === tab.id
                    ? "bg-slate-900 text-white"
                    : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {/* Six Sigma SPC Telemetry Bar */}
        {data.machine4Spc && data.machine4Spc.length > 0 && (
          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-4">
                <span>
                  Lần quét gần nhất: <strong className="font-mono">{data.machine4Spc[0].runId}</strong>
                </span>
                <span>
                  Đã quét: <strong>{data.machine4Spc[0].totalScanned}</strong> (Bounty: {data.machine4Spc[0].bountiesScanned} | Gig: {data.machine4Spc[0].gigsScanned})
                </span>
                <span className="text-emerald-700 font-semibold">
                  Đạt 6σ CTQ: {data.machine4Spc[0].passedGold} Gold + {data.machine4Spc[0].passedSilver} Silver
                </span>
                <span className="text-rose-700 font-semibold">
                  Poka-Yoke loại rác: {data.machine4Spc[0].rejectedCount}
                </span>
                <span className="text-indigo-700 font-bold">
                  Pipeline ước tính: ${data.machine4Spc[0].pipelineValueUsd.toLocaleString("en-US")} USD
                </span>
              </div>
              <span className="rounded bg-emerald-100 px-2 py-0.5 font-mono text-[11px] font-bold text-emerald-800">
                FPY: {data.machine4Spc[0].firstPassYieldPct}%
              </span>
            </div>
            {Object.keys(data.machine4Spc[0].defectPareto || {}).length > 0 && (
              <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600">
                <span className="font-semibold">Pareto loại lỗi (Poka-Yoke):</span>
                {Object.entries(data.machine4Spc[0].defectPareto).map(([code, cnt]) => (
                  <span key={code} className="rounded bg-white px-2 py-0.5 font-mono border border-slate-200">
                    {code}: {cnt}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Qualified Opportunity Cards */}
        <div className="mt-4 space-y-3">
          {(() => {
            const list = (data.opportunities || []).filter((o) => {
              if (o.status === "DISMISSED") return false;
              if (oppFilter === "BOUNTY") return o.track === "BOUNTY";
              if (oppFilter === "FREELANCE_GIG") return o.track === "FREELANCE_GIG";
              if (oppFilter === "GOLD") return o.tier === "GOLD";
              return true;
            });
            if (list.length === 0) {
              return (
                <p className="rounded-xl bg-slate-50 p-4 text-xs text-slate-500">
                  Chưa có kèo đạt chuẩn Six Sigma (CTQ &gt;= 65) ở bộ lọc này. Chạy <code>npm run bot:hunt</code> hoặc chờ GitHub Actions chạy mỗi 6 giờ.
                </p>
              );
            }
            return list.slice(0, 12).map((opp) => (
              <div
                key={opp.id}
                className={`rounded-xl border p-4 text-xs space-y-2.5 ${
                  opp.tier === "GOLD" ? "border-amber-300 bg-amber-50/20" : "border-slate-200 bg-white"
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span
                      className={`rounded px-2 py-0.5 font-bold ${
                        opp.track === "BOUNTY"
                          ? "bg-slate-900 text-white"
                          : "bg-indigo-600 text-white"
                      }`}
                    >
                      {opp.track === "BOUNTY" ? "BOUNTY USD" : "FREELANCE GIG"}
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 font-bold ${
                        opp.tier === "GOLD"
                          ? "bg-amber-100 text-amber-900 border border-amber-300"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      {opp.tier} • CTQ {opp.ctq.total}/100
                    </span>
                    <span className="rounded bg-emerald-100 px-2 py-0.5 font-bold text-emerald-900">
                      {opp.rewardLabel}
                    </span>
                    <span className="text-slate-500">{opp.source}</span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[10px] text-slate-600">
                      {opp.status}
                    </span>
                  </div>
                  <a
                    href={opp.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 font-semibold text-indigo-600 hover:underline"
                  >
                    Mở kèo gốc <ExternalLink className="h-3 w-3" />
                  </a>
                </div>

                <p className="text-sm font-bold text-slate-900">{opp.title}</p>

                <div className="flex flex-wrap gap-1.5 text-[11px]">
                  {opp.matchedSkills.map((s) => (
                    <span key={s} className="rounded bg-indigo-50 px-2 py-0.5 font-medium text-indigo-800">
                      {s}
                    </span>
                  ))}
                  <span className="text-slate-400">
                    [Reward:{opp.ctq.rewardClarity}/20 • Fresh:{opp.ctq.freshnessLowCompetition}/20 • AI:{opp.ctq.aiSolvability}/20 • Scope:{opp.ctq.scopeClarity}/15 • Trust:{opp.ctq.payerCredibility}/15 • Pay:{opp.ctq.paymentFit}/10]
                  </span>
                </div>

                <div className="grid gap-2.5 md:grid-cols-2">
                  <div className="rounded-lg bg-slate-50 p-3 border border-slate-200">
                    <p className="font-bold text-slate-800">
                      {opp.track === "BOUNTY" ? "Phương án kỹ thuật (Blueprint 6σ):" : "Kế hoạch giao hàng & Milestone 50/50:"}
                    </p>
                    <p className="mt-1 whitespace-pre-line text-slate-700">{opp.blueprintSummary}</p>
                  </div>
                  <div className="rounded-lg bg-slate-50 p-3 border border-slate-200">
                    <p className="font-bold text-slate-800">
                      {opp.track === "BOUNTY" ? "Prompt chạy Antigravity giải kèo & nộp PR:" : "Thư báo giá cá nhân hóa (duyệt trước khi gửi):"}
                    </p>
                    <p className="mt-1 whitespace-pre-line text-slate-700">{opp.proposalOrPrompt}</p>
                  </div>
                </div>

                <div className="flex flex-wrap gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => navigator.clipboard?.writeText(opp.proposalOrPrompt)}
                    className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    {opp.track === "BOUNTY" ? "Copy Prompt giải kèo" : "Copy Thư chào hàng"}
                  </button>
                  <button
                    type="button"
                    onClick={() => updateOpportunity(opp.id, "IN_PROGRESS")}
                    className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    Đang làm
                  </button>
                  <button
                    type="button"
                    onClick={() => updateOpportunity(opp.id, "SUBMITTED")}
                    className="rounded-lg border border-indigo-300 bg-indigo-50 px-2.5 py-1 text-xs font-semibold text-indigo-800 hover:bg-indigo-100"
                  >
                    Đã nộp PR / Báo giá
                  </button>
                  <button
                    type="button"
                    onClick={() => updateOpportunity(opp.id, "WON")}
                    className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    Chốt kèo WON
                  </button>
                  <button
                    type="button"
                    onClick={() => updateOpportunity(opp.id, "DISMISSED")}
                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                  >
                    Bỏ qua
                  </button>
                </div>
              </div>
            ));
          })()}
        </div>
      </div>

      {/* Orders Table + Sandbox Tester */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-bold text-slate-900">
            Đơn hàng &amp; Xác nhận Webhook (Có nút Sandbox demo khi thuyết trình)
          </h2>
        </div>

        {/* Manual confirm / issue license key by Order Code (works even across serverless cold starts) */}
        <form
          onSubmit={handleManualConfirm}
          className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
        >
          <span className="font-bold text-slate-700">Duyệt nhanh / Cấp Key theo Mã đơn:</span>
          <input
            type="text"
            value={manualOrderCode}
            onChange={(e) => handleManualCodeChange(e.target.value)}
            placeholder="Mã đơn DF... (để trống tự tạo)"
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs uppercase"
          />
          <select
            value={manualProductId}
            onChange={(e) => setManualProductId(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
          >
            <option value="pro-pass">Pro Pass (49k / $4.99)</option>
            <option value="career-excel-bundle">Career Kit (79k / $7.99)</option>
            <option value="automation-blueprint">AI Playbook (129k / $12.99)</option>
          </select>
          <select
            value={manualMarket}
            onChange={(e) => setManualMarket(e.target.value as "VN" | "GLOBAL")}
            className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold"
          >
            <option value="VN">VN (VietQR)</option>
            <option value="GLOBAL">Global (PayPal)</option>
          </select>
          <button
            type="submit"
            disabled={manualSubmitting}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-700 px-3 py-1.5 font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {manualSubmitting ? "Đang cấp..." : "Xác nhận & Cấp Key"}
          </button>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-2">Mã đơn</th>
                <th className="px-3 py-2">Sản phẩm</th>
                <th className="px-3 py-2">Thị trường</th>
                <th className="px-3 py-2">Số tiền</th>
                <th className="px-3 py-2">Kênh / UTM</th>
                <th className="px-3 py-2">Trạng thái</th>
                <th className="px-3 py-2">License Key / Thao tác</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.recentOrders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-3 py-6 text-center text-slate-400">
                    Chưa có đơn hàng nào. Vào trang /checkout tạo 1 đơn để thử nghiệm!
                  </td>
                </tr>
              ) : (
                data.recentOrders.map((o) => (
                  <tr key={o.order_code}>
                    <td className="px-3 py-2 font-mono font-bold text-slate-900">{o.order_code}</td>
                    <td className="px-3 py-2">{o.product_name}</td>
                    <td className="px-3 py-2">{o.market} ({o.payment_method})</td>
                    <td className="px-3 py-2 font-semibold">
                      {o.currency === "VND"
                        ? `${Number(o.amount).toLocaleString("vi-VN")}₫`
                        : o.currency === "USDC"
                        ? `${Number(o.amount).toFixed(2)} USDC`
                        : `$${Number(o.amount).toFixed(2)}`}
                    </td>
                    <td className="px-3 py-2 text-slate-500">{o.utm_source || "direct"}</td>
                    <td className="px-3 py-2">
                      <span
                        className={`rounded-full px-2 py-0.5 font-bold ${
                          o.status === "PAID"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {o.status}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      {o.status === "PAID" ? (
                        <div className="flex items-center gap-1.5">
                          <code className="font-mono text-[11px] text-emerald-800">{o.license_key}</code>
                          {o.license_key && (
                            <button
                              type="button"
                              onClick={() => copyAdminKey(o.order_code, o.license_key || "")}
                              className="inline-flex items-center gap-0.5 rounded border border-emerald-200 bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-800 hover:bg-emerald-100"
                              title="Copy License Key"
                            >
                              <Copy className="h-2.5 w-2.5" />
                              {copiedKeyId === o.order_code ? "Copied" : "Copy"}
                            </button>
                          )}
                        </div>
                      ) : (
                        <div className="flex flex-wrap gap-1.5">
                          <button
                            type="button"
                            onClick={() => markOrderPaidAction(o.order_code, "confirm_payment")}
                            className="inline-flex items-center gap-1 rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            Duyệt đã nhận tiền
                          </button>
                          <button
                            type="button"
                            onClick={() => markOrderPaidAction(o.order_code, "simulate_payment")}
                            className="inline-flex items-center gap-1 rounded bg-indigo-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-indigo-700"
                          >
                            <Play className="h-3 w-3" />
                            Test Sandbox
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Machine 2: Autonomous Bot Run History */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex items-center gap-2">
          <Bot className="h-5 w-5 text-indigo-600" />
          <h2 className="text-base font-bold text-slate-900">
            Nhật ký Cỗ máy 2 (GitHub Actions 24/7 — Auto SEO, Social &amp; Lead Radar)
          </h2>
        </div>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-2">Thời gian</th>
                <th className="px-3 py-2">Chế độ</th>
                <th className="px-3 py-2">Chủ đề quét</th>
                <th className="px-3 py-2">Bài SEO mới</th>
                <th className="px-3 py-2">Bài Social API</th>
                <th className="px-3 py-2">Warm Leads</th>
                <th className="px-3 py-2">Ghi chú</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {data.automationRuns.map((r) => (
                <tr key={r.runId}>
                  <td className="px-3 py-2 font-mono">{r.timestamp.replace("T", " ").slice(0, 16)}</td>
                  <td className="px-3 py-2 font-semibold">{r.mode}</td>
                  <td className="px-3 py-2">{r.topicsDiscovered}</td>
                  <td className="px-3 py-2 font-bold text-emerald-700">+{r.seoPostsCreated}</td>
                  <td className="px-3 py-2">{r.socialPostsPublished}</td>
                  <td className="px-3 py-2">{r.leadsFound}</td>
                  <td className="px-3 py-2 text-slate-500">{r.notes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Ethical Lead Radar (Human-in-the-loop Approval Queue) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="text-base font-bold text-slate-900">
          Lead Radar — Khách hàng đang hỏi công khai (Duyệt 1-Click, Không Spam)
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Bot tự quét RSS công khai tìm người đang cần chấm CV, làm sạch CSV/Excel hoặc tạo Flashcard và soạn sẵn câu trả lời hữu ích để bạn duyệt.
        </p>

        <div className="mt-4 space-y-3">
          {data.leads.length === 0 ? (
            <p className="rounded-xl bg-slate-50 p-4 text-xs text-slate-500">
              Chưa có Lead nào trong hàng đợi. Chạy lệnh <code>npm run bot:all</code> hoặc chờ GitHub Actions chạy định kỳ.
            </p>
          ) : (
            data.leads.map((lead) => (
              <div key={lead.id} className="rounded-xl border border-slate-200 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="rounded bg-slate-900 px-2 py-0.5 font-bold text-white">
                      {lead.source}
                    </span>
                    <span className="rounded bg-indigo-50 px-2 py-0.5 font-semibold text-indigo-700">
                      Tool: {lead.matched_tool}
                    </span>
                    <span className="text-slate-400">{lead.status}</span>
                  </div>
                  <a
                    href={lead.url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:underline"
                  >
                    Mở bài gốc <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
                <p className="mt-2 text-sm font-bold text-slate-900">{lead.title}</p>
                <div className="mt-2 rounded-lg bg-slate-50 p-3 text-xs text-slate-700">
                  <p className="font-semibold text-slate-500">Bản nháp phản hồi hữu ích (để bạn duyệt trước khi đăng):</p>
                  <p className="mt-1">{lead.draft_reply}</p>
                </div>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => navigator.clipboard?.writeText(lead.draft_reply)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy bản nháp
                  </button>
                  <button
                    type="button"
                    onClick={() => updateLead(lead.id, "APPROVED")}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Đánh dấu đã trả lời
                  </button>
                  <button
                    type="button"
                    onClick={() => updateLead(lead.id, "DISMISSED")}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs text-slate-500 hover:bg-rose-50 hover:text-rose-600"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Bỏ qua
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Machine 1 Self-Evolution: User Feedback & Auto-Error Queue */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="text-base font-bold text-slate-900">
          Cỗ máy 1 — Phản hồi Người dùng &amp; Lỗi Tự Bắt (Feedback &amp; Auto-Error Queue)
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Mọi góp ý từ thanh Feedback hoặc lỗi runtime tự bắt sẽ kích hoạt ưu tiên sửa lỗi trong chu trình tự tiến hóa tiếp theo.
        </p>
        <div className="mt-3 space-y-2.5">
          {!data.feedback || data.feedback.length === 0 ? (
            <p className="rounded-xl bg-slate-50 p-4 text-xs text-slate-500">
              0 phản hồi mở / 0 lỗi runtime. Theo chính sách Zero-Idle, Cỗ máy 1 sẽ tự động học từ nguồn chuyên gia ngành để nâng cấp định kỳ.
            </p>
          ) : (
            data.feedback.map((fb) => (
              <div key={fb.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 text-xs">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span
                      className={`rounded px-2 py-0.5 font-bold ${
                        fb.category === "BUG" || fb.category === "AUTO_ERROR"
                          ? "bg-rose-100 text-rose-800"
                          : "bg-indigo-100 text-indigo-800"
                      }`}
                    >
                      {fb.category}
                    </span>
                    <span className="font-semibold text-slate-700">Tool: {fb.tool_name}</span>
                    {fb.rating ? <span className="text-amber-700 font-semibold">{fb.rating}/5</span> : null}
                    <span className="text-slate-400">{fb.status}</span>
                  </div>
                  <p className="text-slate-800">{fb.message}</p>
                </div>
                {fb.status === "OPEN" && (
                  <button
                    type="button"
                    onClick={() => resolveFeedbackItem(fb.id)}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    Đánh dấu đã xử lý
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      </div>

      {/* Machine 1 Self-Evolution History (Pro Benchmark Learning Log) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="text-base font-bold text-slate-900">
          Cỗ máy 1 — Nhật ký Tự Kiểm Tra &amp; Tự Tiến Hóa (Zero-Idle Pro Evolution Log)
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          Mỗi chu kỳ đều chạy tự kiểm tra lỗ hổng (Gate G2), học chuẩn Pro trong ngành (web.dev, GitHub Engineering, OWASP, HN) và bắt buộc đề xuất/cập nhật ít nhất 1 cải tiến.
        </p>
        <div className="mt-4 space-y-3">
          {(data.evolutionLogs || []).map((evo) => (
            <div key={evo.cycleId} className="rounded-xl border border-slate-200 p-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono font-bold text-slate-900">{evo.cycleId}</span>
                  <span className="rounded bg-indigo-50 px-2 py-0.5 font-bold text-indigo-800 border border-indigo-200">
                    {evo.trigger}
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 font-bold ${
                      evo.auditStatus === "PASS"
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-rose-100 text-rose-800"
                    }`}
                  >
                    Audit G2: {evo.auditStatus}
                  </span>
                </div>
                <span className="font-mono text-slate-400">{evo.timestamp.replace("T", " ").slice(0, 16)}</span>
              </div>

              <p className="mt-2 font-semibold text-slate-900">
                Cải tiến ({evo.improvementShipped.targetModule}):{" "}
                <span className="font-normal text-slate-700">{evo.improvementShipped.summary}</span>
              </p>
              <p className="mt-1 text-slate-600">
                <strong>Nguồn Pro đã học:</strong> {evo.proSourcesStudied.join(" | ")}
              </p>
              <p className="mt-1 text-slate-500">
                <strong>Giả thuyết phiên kế tiếp:</strong> {evo.nextCycleHypothesis}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Commercial Seeding Studio (Daily Multi-Platform Packs + UTM Attribution) */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Commercial Seeding Studio (Tự sinh mỗi 12 giờ — Copy 1-Click, Không Spam Nick Ảo)
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              AI tự viết bộ bài chia sẻ giá trị gắn sẵn link UTM theo dõi chuyển đổi cho Facebook Group VN, LinkedIn/Threads Quốc tế và kịch bản quay màn hình 30 giây TikTok/Reels.
            </p>
          </div>
          <div className="flex flex-wrap gap-1.5 text-[11px]">
            {Object.entries(data.utmBreakdown || {}).slice(0, 6).map(([src, count]) => (
              <span key={src} className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-slate-700">
                utm={src}: {count}
              </span>
            ))}
          </div>
        </div>

        <div className="mt-4 space-y-4">
          {!data.seedingPacks || data.seedingPacks.length === 0 ? (
            <p className="rounded-xl bg-slate-50 p-4 text-xs text-slate-500">
              Chưa có gói Seeding nào. Chạy <code>npm run bot:seeding</code> hoặc chờ GitHub Actions chạy định kỳ.
            </p>
          ) : (
            data.seedingPacks.slice(0, 4).map((pack) => (
              <div key={pack.packId} className="rounded-xl border border-slate-200 p-4 text-xs space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-slate-900">{pack.packId}</span>
                    <span className="rounded bg-indigo-50 px-2 py-0.5 font-semibold text-indigo-800">
                      Tool: {pack.toolFocus}
                    </span>
                    <span className="rounded bg-slate-100 px-2 py-0.5 text-slate-600">{pack.engine}</span>
                  </div>
                  <span className="font-mono text-slate-400">{pack.createdAt.replace("T", " ").slice(0, 16)}</span>
                </div>
                <p className="font-semibold text-slate-900">{pack.theme}</p>

                <div className="grid gap-3 md:grid-cols-3">
                  <div className="rounded-lg bg-slate-50 p-3 flex flex-col justify-between">
                    <div>
                      <p className="font-bold text-slate-800">1. Facebook Group (VN Storytelling)</p>
                      <p className="mt-1.5 whitespace-pre-line text-slate-700">{pack.fbGroupVi}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigator.clipboard?.writeText(pack.fbGroupVi)}
                      className="mt-2 inline-flex items-center gap-1 self-start rounded bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-800"
                    >
                      <Copy className="h-3 w-3" /> Copy bài FB Group
                    </button>
                  </div>

                  <div className="rounded-lg bg-slate-50 p-3 flex flex-col justify-between">
                    <div>
                      <p className="font-bold text-slate-800">2. LinkedIn / Threads (Global EN)</p>
                      <p className="mt-1.5 whitespace-pre-line text-slate-700">{pack.linkedinThreadsEn}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigator.clipboard?.writeText(pack.linkedinThreadsEn)}
                      className="mt-2 inline-flex items-center gap-1 self-start rounded bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-800"
                    >
                      <Copy className="h-3 w-3" /> Copy EN Post
                    </button>
                  </div>

                  <div className="rounded-lg bg-slate-50 p-3 flex flex-col justify-between">
                    <div>
                      <p className="font-bold text-slate-800">3. Kịch bản TikTok / Reels 30s</p>
                      <p className="mt-1.5 whitespace-pre-line text-slate-700">{pack.tiktok30sScriptVi}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigator.clipboard?.writeText(pack.tiktok30sScriptVi)}
                      className="mt-2 inline-flex items-center gap-1 self-start rounded bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-slate-800"
                    >
                      <Copy className="h-3 w-3" /> Copy Script 30s
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
