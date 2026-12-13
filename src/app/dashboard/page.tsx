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
}

export default function DashboardPage() {
  const [password, setPassword] = useState("admin123");
  const [authed, setAuthed] = useState(false);
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [actionMsg, setActionMsg] = useState("");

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
        setError("Sai mật khẩu Admin (mặc định local: admin123).");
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
    const res = await fetch("/api/admin/stats", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-admin-password": password,
      },
      body: JSON.stringify({ action, orderCode }),
    });
    const json = await res.json();
    if (res.ok) {
      setActionMsg(
        `${action === "confirm_payment" ? "PAID Confirmed" : "Sandbox PAID"} -> Order ${orderCode} | Key: ${json.licenseKey}`
      );
      await loadStats();
    } else {
      setActionMsg(json.error || "Failed");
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
          <a
            href={`/api/admin/stats?format=csv&password=${encodeURIComponent(password)}`}
            className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
          >
            <Download className="h-3.5 w-3.5" />
            Xuất báo cáo P&amp;L (.CSV)
          </a>
        </div>
      </div>

      {actionMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-900">
          {actionMsg}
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

      {/* Orders Table + Sandbox Tester */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="text-base font-bold text-slate-900">
          Đơn hàng &amp; Xác nhận Webhook (Có nút Sandbox demo khi thuyết trình)
        </h2>
        <div className="mt-3 overflow-x-auto">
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
                        <code className="font-mono text-[11px] text-emerald-800">{o.license_key}</code>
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
