"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Check,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Lock,
  ShoppingBag,
  Sparkles,
  AlertCircle,
} from "lucide-react";
import { useApp } from "../components/LanguageProvider";
import {
  getTierDisplayName,
  getTierForProductId,
  hasTierAccess,
  TIER_RANK,
  type PaidTier,
} from "@/lib/entitlements";
import type { DeliverableMeta } from "@/lib/deliverables";
import type { ProductItem } from "@/lib/seo";

interface StoreClientProps {
  products: ProductItem[];
  allDeliverables: DeliverableMeta[];
}

const TIER_STYLES: Record<
  PaidTier,
  {
    cardBorder: string;
    badge: string;
    primaryBtn: string;
    pill: string;
  }
> = {
  PRO: {
    cardBorder: "border-slate-200",
    badge: "bg-emerald-50 text-emerald-800 border border-emerald-200",
    primaryBtn: "bg-slate-900 text-white hover:bg-slate-800",
    pill: "bg-emerald-100 text-emerald-800",
  },
  KIT: {
    cardBorder: "border-indigo-400 ring-2 ring-indigo-200/80",
    badge: "bg-indigo-50 text-indigo-800 border border-indigo-200",
    primaryBtn: "bg-indigo-600 text-white hover:bg-indigo-700",
    pill: "bg-indigo-100 text-indigo-800",
  },
  ALL: {
    cardBorder: "border-amber-400 ring-2 ring-amber-200/80",
    badge: "bg-amber-50 text-amber-900 border border-amber-200",
    primaryBtn: "bg-slate-900 text-white hover:bg-slate-800",
    pill: "bg-amber-100 text-amber-900",
  },
};

function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "1 KB";
  const kb = bytes / 1024;
  return kb >= 10 ? `${Math.round(kb)} KB` : `${kb.toFixed(1)} KB`;
}

export function StoreClient({ products, allDeliverables }: StoreClientProps) {
  const { locale, isPro, licenseKey, tier, entitlements, clearLicense } = useApp();
  const [downloads, setDownloads] = useState<DeliverableMeta[]>([]);
  const [downloadStatus, setDownloadStatus] = useState<"idle" | "loading" | "error">("idle");
  const [activeDownloadingId, setActiveDownloadingId] = useState<string | null>(null);
  const [downloadError, setDownloadError] = useState<string>("");
  const [revokedAlert, setRevokedAlert] = useState<boolean>(false);
  const [reloadSeq, setReloadSeq] = useState(0);

  const deliverableMap = useMemo(() => {
    const map = new Map<string, DeliverableMeta>();
    for (const d of allDeliverables) map.set(d.id, d);
    return map;
  }, [allDeliverables]);

  useEffect(() => {
    if (!isPro || !licenseKey) {
      setDownloads([]);
      setDownloadStatus("idle");
      setDownloadError("");
      return;
    }
    let cancelled = false;
    setDownloadStatus("loading");
    setDownloadError("");
    fetch(`/api/license/verify?key=${encodeURIComponent(licenseKey)}`, { cache: "no-store" })
      .then(async (r) => ({ ok: r.ok, data: await r.json().catch(() => ({})) }))
      .then(({ ok, data }) => {
        if (cancelled) return;
        if (ok && data.valid && Array.isArray(data.deliverables)) {
          setDownloads(data.deliverables);
          setDownloadStatus("idle");
          setRevokedAlert(false);
        } else if (ok && data.valid === false) {
          setDownloads([]);
          setDownloadStatus("idle");
          setRevokedAlert(true);
          clearLicense();
        } else {
          setDownloadStatus("error");
        }
      })
      .catch(() => {
        if (!cancelled) setDownloadStatus("error");
      });
    return () => {
      cancelled = true;
    };
  }, [isPro, licenseKey, clearLicense, reloadSeq]);

  async function handleSafeDownload(item: DeliverableMeta) {
    if (!licenseKey || activeDownloadingId) return;
    setActiveDownloadingId(item.id);
    setDownloadError("");
    try {
      const res = await fetch(`/api/download?id=${encodeURIComponent(item.id)}`, {
        headers: { "x-license-key": licenseKey },
        cache: "no-store",
      });
      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}));
        if (res.status === 403 && !errJson.requiredTier) {
          // Definitive invalid or revoked key mid-session -> clear stale local state & alert user
          setRevokedAlert(true);
          clearLicense();
          return;
        }
        throw new Error(
          errJson.error ||
            (locale === "vi"
              ? `Không thể tải ${item.filename} (HTTP ${res.status}).`
              : `Could not download ${item.filename} (HTTP ${res.status}).`)
        );
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = item.filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1500);
    } catch (err) {
      setDownloadError(
        err instanceof Error
          ? err.message
          : locale === "vi"
          ? "Lỗi kết nối khi tải file. Vui lòng thử lại."
          : "Network error downloading file. Please retry."
      );
    } finally {
      setActiveDownloadingId(null);
    }
  }

  const lockedHigherTierFiles = useMemo(() => {
    if (!isPro) return [];
    const currentRank = TIER_RANK[tier];
    return allDeliverables.filter((d) => TIER_RANK[d.minTier] > currentRank);
  }, [isPro, tier, allDeliverables]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="mb-8">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800">
          <ShoppingBag className="h-3.5 w-3.5" />
          {locale === "vi"
            ? "Cửa hàng 3 Cấp Gói Chuyên Biệt • Giao tự động 24/7"
            : "3 Differentiated One-Time Tiers • Automated 24/7 Delivery"}
        </span>
        <h1 className="mt-3 text-3xl font-extrabold text-slate-900">
          {locale === "vi"
            ? "Chọn Đúng Gói Cho Công Việc Của Bạn (PRO / KIT / ALL)"
            : "Choose the Right Tier for Your Workflow (PRO / KIT / ALL)"}
        </h1>
        <p className="mt-2 max-w-3xl text-sm text-slate-600">
          {locale === "vi"
            ? "Mua 1 lần, không phí duy trì hàng tháng. Mỗi bậc giá mở khóa thêm cả tính năng chuyên sâu ngay bên trong 4 công cụ trực tuyến lẫn bộ tài nguyên số tải về ngay (2 -> 5 -> 9 file)."
            : "One-time payment, zero subscriptions. Every higher tier unlocks both deeper live capabilities inside all 4 browser tools AND a larger instant-download resource bundle (2 -> 5 -> 9 files)."}
        </p>
      </div>

      {revokedAlert && !isPro && (
        <div className="mb-6 flex items-center gap-2 rounded-xl border border-rose-300 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-900">
          <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
          <span>
            {locale === "vi"
              ? "Mã License Key trước đó đã bị thu hồi hoặc không còn hiệu lực. Vui lòng nhập License Key hợp lệ."
              : "Your previous License Key has been revoked or is no longer valid. Please enter an active License Key."}
          </span>
        </div>
      )}

      {/* Active Downloads Portal */}
      {isPro && (
        <div className="mb-10 rounded-2xl border border-emerald-300 bg-emerald-50/70 p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-extrabold text-emerald-950">
                  {locale === "vi"
                    ? `Cổng tải Tài nguyên của bạn — ${getTierDisplayName(tier, "vi")}`
                    : `Your Active Download Portal — ${getTierDisplayName(tier, "en")}`}
                </h2>
                <span className="rounded-full bg-emerald-700 px-2.5 py-0.5 text-xs font-bold text-white">
                  {downloadStatus === "loading" ? entitlements.deliverableCount : downloads.length || entitlements.deliverableCount}/{allDeliverables.length}{" "}
                  {locale === "vi" ? "file đã mở" : "files unlocked"}
                </span>
              </div>
              <p className="mt-1 font-mono text-xs text-emerald-800">License Key: {licenseKey}</p>
            </div>
            <Link
              href="/#tools"
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-bold text-white hover:bg-slate-800"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {locale === "vi" ? `Mở 4 Công cụ (${tier})` : `Open 4 Tools (${tier})`}
            </Link>
          </div>

          {downloadStatus === "loading" && (
            <p className="mt-3 text-xs font-medium text-emerald-800">
              {locale === "vi" ? "Đang xác thực quyền lợi và tải danh sách file..." : "Verifying tier entitlements & loading files..."}
            </p>
          )}
          {downloadStatus === "error" && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              <span>
                {locale === "vi"
                  ? "Tạm thời không tải được danh sách file (máy chủ bận). Vui lòng thử lại."
                  : "Temporarily unable to load downloads. Please retry."}
              </span>
              <button
                type="button"
                onClick={() => setReloadSeq((n) => n + 1)}
                className="rounded-md bg-amber-900 px-2.5 py-1 font-semibold text-white hover:bg-amber-800"
              >
                {locale === "vi" ? "Thử lại" : "Retry"}
              </button>
            </div>
          )}
          {downloadError && (
            <div className="mt-3 flex items-center gap-2 rounded-lg border border-rose-300 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-900">
              <AlertCircle className="h-4 w-4 shrink-0 text-rose-600" />
              <span>{downloadError}</span>
            </div>
          )}

          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {downloads.map((item) => {
              const busy = activeDownloadingId === item.id;
              const style = TIER_STYLES[item.minTier];
              return (
                <button
                  key={item.id}
                  type="button"
                  disabled={busy}
                  onClick={() => handleSafeDownload(item)}
                  className="flex items-start justify-between gap-3 rounded-xl border border-emerald-200 bg-white p-4 text-left transition hover:border-emerald-400 hover:bg-emerald-50/40 disabled:opacity-60"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${style.pill}`}>
                        {item.minTier}
                      </span>
                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-slate-600">
                        {item.format} • {formatFileSize(item.byteSize)}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-bold text-slate-900">
                      {locale === "vi" ? item.titleVi : item.titleEn}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-600">
                      {locale === "vi" ? item.summaryVi : item.summaryEn}
                    </p>
                    <p className="mt-1 truncate font-mono text-[11px] text-slate-400">{item.filename}</p>
                  </div>
                  <span className="mt-1 inline-flex shrink-0 items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white">
                    <Download className="h-3.5 w-3.5" />
                    {busy ? "..." : locale === "vi" ? "Tải" : "Save"}
                  </span>
                </button>
              );
            })}
          </div>

          {lockedHigherTierFiles.length > 0 && (
            <div className="mt-5 border-t border-emerald-200 pt-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-slate-700">
                  {locale === "vi"
                    ? `Còn ${lockedHigherTierFiles.length} tài nguyên nâng cao ở gói cao hơn:`
                    : `${lockedHigherTierFiles.length} additional deliverables available in higher tiers:`}
                </p>
                <Link
                  href={`/checkout?product=${tier === "PRO" ? "career-excel-bundle" : "automation-blueprint"}`}
                  className="text-xs font-bold text-indigo-700 hover:underline"
                >
                  {tier === "PRO"
                    ? locale === "vi"
                      ? "Nâng cấp lên KIT (79k) hoặc ALL (129k) ->"
                      : "Upgrade to KIT ($7.99) or ALL ($12.99) ->"
                    : locale === "vi"
                    ? "Nâng cấp lên ALL (129k / $12.99) ->"
                    : "Upgrade to ALL ($12.99) ->"}
                </Link>
              </div>
              <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                {lockedHigherTierFiles.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-dashed border-slate-300 bg-white/70 px-3 py-2 text-xs text-slate-500"
                  >
                    <div className="min-w-0">
                      <span className={`mr-1.5 rounded px-1.5 py-0.5 text-[10px] font-bold ${TIER_STYLES[item.minTier].pill}`}>
                        {item.minTier}
                      </span>
                      <span className="font-semibold text-slate-700">
                        {locale === "vi" ? item.titleVi : item.titleEn}
                      </span>
                    </div>
                    <Lock className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* 3 Tier Cards with Transparent Included Deliverables Preview */}
      <div className="grid gap-6 md:grid-cols-3">
        {products.map((p) => {
          const cardTier = p.tier || getTierForProductId(p.id);
          const style = TIER_STYLES[cardTier];
          const ownedExact = tier === cardTier;
          const coveredByHigher = hasTierAccess(tier, cardTier) && !ownedExact;
          const cardDeliverables = (p.deliverables || [])
            .map((id) => deliverableMap.get(id))
            .filter((d): d is DeliverableMeta => Boolean(d));

          return (
            <div
              key={p.id}
              className={`flex flex-col justify-between rounded-2xl border bg-white p-6 shadow-sm ${style.cardBorder}`}
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${style.badge}`}>
                    {locale === "vi" ? p.badgeVi : p.badgeEn}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-bold text-slate-700">
                    {cardDeliverables.length} {locale === "vi" ? "file" : "files"}
                  </span>
                </div>

                <h2 className="mt-3 text-xl font-extrabold text-slate-900">
                  {locale === "vi" ? p.nameVi : p.nameEn}
                </h2>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                  {locale === "vi" ? p.shortVi : p.shortEn}
                </p>

                <div className="mt-4 border-y border-slate-100 py-3">
                  <p className="text-2xl font-extrabold text-slate-900">
                    {p.priceVnd.toLocaleString("vi-VN")} VNĐ
                  </p>
                  <p className="text-xs font-semibold text-slate-500">
                    Global: ${p.priceUsd.toFixed(2)} USD • Solana Devnet: {p.priceUsd.toFixed(2)} USDC
                  </p>
                </div>

                <ul className="mt-4 space-y-2 text-xs text-slate-700">
                  {(locale === "vi" ? p.featuresVi : p.featuresEn).map((feat, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>

                {/* Transparent Deliverables List Inside Each Package */}
                <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                    {locale === "vi"
                      ? `Tài nguyên tải về ngay (${cardDeliverables.length} file):`
                      : `Instant Downloads Included (${cardDeliverables.length} files):`}
                  </p>
                  <ul className="mt-2 space-y-1.5 text-[11px] text-slate-700">
                    {cardDeliverables.map((d) => {
                      const isExclusive = d.minTier === cardTier;
                      return (
                        <li key={d.id} className="flex items-start gap-1.5">
                          {d.format === "CSV" ? (
                            <FileSpreadsheet className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" />
                          ) : (
                            <FileText className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-700" />
                          )}
                          <span className="min-w-0 leading-snug">
                            <span className={isExclusive ? "font-semibold text-slate-900" : "text-slate-600"}>
                              {locale === "vi" ? d.titleVi : d.titleEn}
                            </span>{" "}
                            <span className="font-mono text-[10px] text-slate-400">
                              ({d.format}, {formatFileSize(d.byteSize)})
                            </span>
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>

              <div className="mt-6 space-y-2">
                {ownedExact || coveredByHigher ? (
                  <div className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-xs font-bold text-emerald-900">
                    <CheckCircle2 className="h-4 w-4" />
                    {ownedExact
                      ? locale === "vi"
                        ? `Gói bạn đang sở hữu (${cardTier})`
                        : `Your Active Plan (${cardTier})`
                      : locale === "vi"
                      ? `Đã bao gồm trong gói ${tier} của bạn`
                      : `Included in your ${tier} plan`}
                  </div>
                ) : (
                  <>
                    <Link
                      href={`/checkout?product=${p.id}&market=VN`}
                      className={`block rounded-xl px-4 py-2.5 text-center text-sm font-semibold ${style.primaryBtn}`}
                    >
                      {isPro
                        ? locale === "vi"
                          ? `Nâng cấp lên ${cardTier} bằng VietQR`
                          : `Upgrade to ${cardTier} via VietQR`
                        : locale === "vi"
                        ? "Thanh toán VietQR (VN)"
                        : "Pay with VietQR (VN)"}
                    </Link>
                    <Link
                      href={`/checkout?product=${p.id}&market=GLOBAL`}
                      className="block rounded-xl border border-slate-300 bg-white px-4 py-2 text-center text-xs font-semibold text-slate-800 hover:bg-slate-50"
                    >
                      {locale === "vi"
                        ? "Thanh toán Quốc tế (PayPal / Card)"
                        : "Global Checkout (PayPal / Card)"}
                    </Link>
                    <Link
                      href={`/checkout?product=${p.id}&market=SOLANA_DEVNET`}
                      className="block rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2 text-center text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
                    >
                      {locale === "vi"
                        ? `Thanh toán Solana Devnet (${p.priceUsd.toFixed(2)} USDC)`
                        : `Pay with Solana Devnet (${p.priceUsd.toFixed(2)} USDC)`}
                    </Link>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Complete 4-Tier Comparison Matrix: Free vs PRO vs KIT vs ALL */}
      <div className="mt-10 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              {locale === "vi"
                ? "Bảng So Sánh Chi Tiết 4 Cấp Độ: Miễn phí vs PRO vs KIT vs ALL"
                : "Complete 4-Tier Comparison: Free vs PRO vs KIT vs ALL"}
            </h2>
            <p className="text-xs text-slate-500">
              {locale === "vi"
                ? "100% tính năng thật đang chạy trực tiếp trong ứng dụng — chọn đúng gói tương xứng giá trị cần dùng."
                : "100% real working features enforced directly in the browser tools, downloads & MCP API."}
            </p>
          </div>
          <Link href="/changelog" className="text-xs font-semibold text-indigo-600 hover:underline">
            {locale === "vi" ? "Xem nhật ký cập nhật hàng ngày ->" : "View daily changelog ->"}
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[740px] text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-700">
              <tr>
                <th className="px-3 py-3 font-bold">{locale === "vi" ? "Hạng mục" : "Capability"}</th>
                <th className="px-3 py-3 font-bold">{locale === "vi" ? "Miễn phí (0₫)" : "Free ($0)"}</th>
                <th className="px-3 py-3 font-bold text-emerald-800">
                  PRO ({locale === "vi" ? "49k / $4.99" : "$4.99"})
                </th>
                <th className="px-3 py-3 font-bold text-indigo-800">
                  KIT ({locale === "vi" ? "79k / $7.99" : "$7.99"})
                </th>
                <th className="px-3 py-3 font-bold text-amber-900">
                  ALL ({locale === "vi" ? "129k / $12.99" : "$12.99"})
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              <tr>
                <td className="px-3 py-3 font-bold text-slate-900">1. ATS CV Scorer</td>
                <td className="px-3 py-3">
                  {locale === "vi" ? "Điểm tổng + 5 từ khóa thiếu + 2 gợi ý" : "Score + top 5 missing keywords + 2 tips"}
                </td>
                <td className="px-3 py-3 font-medium text-emerald-800">
                  {locale === "vi" ? "Đủ toàn bộ từ khóa + gợi ý + xuất .txt" : "All missing keywords + full tips + .txt export"}
                </td>
                <td className="px-3 py-3 font-medium text-indigo-800">
                  {locale === "vi"
                    ? "+ Kiểm toán 6 mục CV, bắt cụm từ thụ động, sinh câu Google XYZ & xuất .md"
                    : "+ 6-section audit, passive-phrase detector, dynamic Google XYZ bullets & .md plan"}
                </td>
                <td className="px-3 py-3 font-semibold text-amber-900">
                  {locale === "vi"
                    ? "+ So khớp 5 JD cùng lúc, Thư chào nhà tuyển dụng & xuất JSON API"
                    : "+ 5-JD Batch Comparison, Tailored Recruiter Pitch & JSON API export"}
                </td>
              </tr>

              <tr>
                <td className="px-3 py-3 font-bold text-slate-900">2. Excel/CSV Cleaner</td>
                <td className="px-3 py-3">
                  {locale === "vi" ? "Tối đa 50 dòng + SĐT VN + Email + OWASP" : "Up to 50 rows + VN phones + Email typo + OWASP"}
                </td>
                <td className="px-3 py-3 font-medium text-emerald-800">
                  {locale === "vi" ? "Không giới hạn (10.000 dòng) + UTF-8 BOM" : "Unlimited (10,000 rows) + UTF-8 BOM"}
                </td>
                <td className="px-3 py-3 font-medium text-indigo-800">
                  {locale === "vi"
                    ? "+ Phân tích chất lượng từng cột, lọc trùng theo cột khóa (Email/SĐT), xuất JSON & Audit .md"
                    : "+ Per-column quality profiler, key-column dedup (Email/Phone), JSON & Audit .md"}
                </td>
                <td className="px-3 py-3 font-semibold text-amber-900">
                  {locale === "vi"
                    ? "+ Lọc dòng trực tiếp, tách riêng dòng đã sửa/lỗi + JSON Pipeline (n8n/Supabase)"
                    : "+ Live row filter, anomaly/modified-row split + Automation JSON bundle (n8n/Supabase)"}
                </td>
              </tr>

              <tr>
                <td className="px-3 py-3 font-bold text-slate-900">3. Study Quiz &amp; Anki</td>
                <td className="px-3 py-3">
                  {locale === "vi" ? "Tối đa 5 câu trắc nghiệm + chấm điểm" : "Up to 5 MCQs + live score"}
                </td>
                <td className="px-3 py-3 font-medium text-emerald-800">
                  {locale === "vi" ? "Không giới hạn + Anki Basic & Cloze + Tags" : "Unlimited + Anki Basic & Cloze CSV + Tags"}
                </td>
                <td className="px-3 py-3 font-medium text-indigo-800">
                  {locale === "vi"
                    ? "+ Chế độ Flashcard lật thẻ + Ôn câu sai + Anki đảo chiều + Phiếu ôn .md"
                    : "+ Flashcard flip mode + Retry-Missed drill + Reversed Anki CSV + Study Sheet .md"}
                </td>
                <td className="px-3 py-3 font-semibold text-amber-900">
                  {locale === "vi"
                    ? "+ Thi thử bấm giờ + Đề & Đáp án tách riêng (.md) + Bộ đề LMS (.json)"
                    : "+ Timed Mock Exam + Formal Exam & Answer Key (.md) + LMS JSON Deck"}
                </td>
              </tr>

              <tr>
                <td className="px-3 py-3 font-bold text-slate-900">4. Invoice + QR / Solana</td>
                <td className="px-3 py-3">
                  {locale === "vi" ? "VND + VietQR offline fallback + watermark nhỏ" : "VND + offline VietQR fallback + small watermark"}
                </td>
                <td className="px-3 py-3 font-medium text-emerald-800">
                  {locale === "vi" ? "PDF sạch 100% không watermark" : "100% watermark-free clean PDF"}
                </td>
                <td className="px-3 py-3 font-medium text-indigo-800">
                  {locale === "vi"
                    ? "+ Đa tiền tệ (VND/USD/EUR), Hạn TT/Cọc %, lưu 5 mẫu Studio & xuất CSV"
                    : "+ Multi-currency (VND/USD/EUR), Due Date/Terms, 5 saved presets & CSV export"}
                </td>
                <td className="px-3 py-3 font-semibold text-amber-900">
                  {locale === "vi"
                    ? "+ Tải Hóa đơn HTML thương hiệu gửi khách ngay + Chia cọc 50/50 + JSON kế toán"
                    : "+ Branded standalone .html invoice + Auto 50/50 Split + Accounting JSON"}
                </td>
              </tr>

              <tr>
                <td className="px-3 py-3 font-bold text-slate-900">
                  {locale === "vi" ? "5. Bộ tài liệu tải ngay" : "5. Instant File Downloads"}
                </td>
                <td className="px-3 py-3 text-slate-400">0 {locale === "vi" ? "file" : "files"}</td>
                <td className="px-3 py-3 font-bold text-emerald-800">
                  2 {locale === "vi" ? "file (Checklist ATS 35 điểm + Cẩm nang Báo giá)" : "files (35-Pt ATS + Freelance Payment Playbook)"}
                </td>
                <td className="px-3 py-3 font-bold text-indigo-800">
                  5 {locale === "vi" ? "file (+ 3 Mẫu CV Anh-Việt + 2 Excel P&L/KPI sống)" : "files (+ 3 Bilingual Resumes + 2 Live-Formula Excel CSVs)"}
                </td>
                <td className="px-3 py-3 font-bold text-amber-900">
                  9 {locale === "vi" ? "file (+ Kiến trúc Cloud 0đ + YAML/SQL/MCP + 50 Prompt + Unit Economics)" : "files (+ Cloud Blueprint + YAML/SQL/MCP + 50 Prompts + Unit Economics CSV)"}
                </td>
              </tr>

              <tr>
                <td className="px-3 py-3 font-bold text-slate-900">6. AI / MCP Agent API</td>
                <td className="px-3 py-3">{locale === "vi" ? "Mức giới hạn Free" : "Free limits"}</td>
                <td className="px-3 py-3 font-medium text-emerald-800">{locale === "vi" ? "Không giới hạn cơ bản" : "Unlimited Pro limits"}</td>
                <td className="px-3 py-3 font-medium text-indigo-800">{locale === "vi" ? "+ Audit CV & Profile cột CSV" : "+ ATS Section Audit & CSV Column Profiles"}</td>
                <td className="px-3 py-3 font-semibold text-amber-900">{locale === "vi" ? "+ Đầy đủ Pitch, Filter & JSON Pipeline" : "+ Full Recruiter Pitch, Filter & Automation JSON"}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {!isPro && (
        <div className="mt-6 flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-600">
          <Lock className="h-4 w-4 shrink-0 text-slate-400" />
          <span>
            {locale === "vi"
              ? "Đã có mã License Key (PRO / KIT / ALL)? Bấm nút 'Nhập Key' ở góc trên phải để mở khóa tức thì cả 4 công cụ và Cổng tải tài nguyên."
              : "Already purchased a PRO / KIT / ALL License Key? Click 'Enter Key' in the top bar to unlock your tools & downloads immediately."}
          </span>
        </div>
      )}
    </div>
  );
}
