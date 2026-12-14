"use client";

import React from "react";
import Link from "next/link";
import { Check, CheckCircle2, FileText } from "lucide-react";
import { useApp } from "./LanguageProvider";
import { getTierForProductId, hasTierAccess, type PaidTier } from "@/lib/entitlements";
import type { ProductItem } from "@/lib/seo";

const TIER_CARD_STYLES: Record<PaidTier, { border: string; badge: string; btn: string }> = {
  PRO: {
    border: "border-slate-200",
    badge: "bg-emerald-50 text-emerald-800 border border-emerald-200",
    btn: "bg-slate-900 text-white hover:bg-slate-800",
  },
  KIT: {
    border: "border-indigo-400 ring-1 ring-indigo-300",
    badge: "bg-indigo-50 text-indigo-800 border border-indigo-200",
    btn: "bg-indigo-600 text-white hover:bg-indigo-700",
  },
  ALL: {
    border: "border-amber-400 ring-1 ring-amber-300",
    badge: "bg-amber-50 text-amber-900 border border-amber-200",
    btn: "bg-slate-900 text-white hover:bg-slate-800",
  },
};

export function HomePricingPreview({ products }: { products: ProductItem[] }) {
  const { locale, tier } = useApp();

  return (
    <section className="no-print mx-auto max-w-6xl px-4 py-10">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900">
            {locale === "vi"
              ? "3 Cấp Gói Khác Biệt Rõ Theo Nhu Cầu (Mua 1 Lần)"
              : "3 Distinct One-Time Tiers Built for Each Workflow"}
          </h2>
          <p className="text-sm text-slate-600">
            {locale === "vi"
              ? "Mỗi bậc giá mở khóa thêm cả tính năng chuyên sâu trong 4 công cụ lẫn bộ tài nguyên tải ngay (2 -> 5 -> 9 file)."
              : "Every tier unlocks deeper capabilities inside all 4 live tools PLUS instant downloadable kits (2 -> 5 -> 9 files)."}
          </p>
        </div>
        <Link href="/store" className="text-sm font-semibold text-indigo-600 hover:underline">
          {locale === "vi"
            ? "Xem bảng so sánh 4 tầng & Cổng tải file ->"
            : "View 4-tier matrix & Download Portal ->"}
        </Link>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {products.map((p) => {
          const cardTier = p.tier || getTierForProductId(p.id);
          const style = TIER_CARD_STYLES[cardTier];
          const owned = hasTierAccess(tier, cardTier);
          const fileCount = Array.isArray(p.deliverables) ? p.deliverables.length : 0;

          return (
            <div
              key={p.id}
              className={`flex flex-col justify-between rounded-2xl border bg-white p-6 shadow-sm ${style.border}`}
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className={`inline-block rounded-full px-2.5 py-0.5 text-xs font-bold ${style.badge}`}>
                    {locale === "vi" ? p.badgeVi : p.badgeEn}
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                    <FileText className="h-3 w-3" />
                    {fileCount} {locale === "vi" ? "file tải ngay" : "downloads"}
                  </span>
                </div>

                <h3 className="mt-3 text-lg font-bold text-slate-900">
                  {locale === "vi" ? p.nameVi : p.nameEn}
                </h3>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold text-slate-900">
                    {p.priceVnd.toLocaleString("vi-VN")}₫
                  </span>
                  <span className="text-sm font-semibold text-slate-500">
                    / ${p.priceUsd.toFixed(2)} USD
                  </span>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-600">
                  {locale === "vi" ? p.shortVi : p.shortEn}
                </p>

                <ul className="mt-4 space-y-2 text-xs text-slate-700">
                  {(locale === "vi" ? p.featuresVi : p.featuresEn).map((f, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-6 flex flex-col gap-2">
                {owned ? (
                  <Link
                    href="/store"
                    className="flex items-center justify-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2.5 text-center text-sm font-bold text-emerald-900 hover:bg-emerald-100"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {locale === "vi"
                      ? `Đã mở khóa (${cardTier}) — Mở Cổng tải file`
                      : `Unlocked (${cardTier}) — Open Downloads`}
                  </Link>
                ) : (
                  <>
                    <Link
                      href={`/checkout?product=${p.id}&market=VN`}
                      className={`rounded-xl px-4 py-2.5 text-center text-sm font-semibold ${style.btn}`}
                    >
                      {locale === "vi"
                        ? `Mua bằng VietQR (${p.priceVnd.toLocaleString("vi-VN")}₫)`
                        : `Pay with VietQR (${p.priceVnd.toLocaleString("vi-VN")} VND)`}
                    </Link>
                    <Link
                      href={`/checkout?product=${p.id}&market=GLOBAL`}
                      className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-center text-xs font-semibold text-slate-800 hover:bg-slate-50"
                    >
                      {locale === "vi"
                        ? `Quốc tế ($${p.priceUsd.toFixed(2)} — PayPal / Card)`
                        : `Global Checkout ($${p.priceUsd.toFixed(2)} — PayPal / Card)`}
                    </Link>
                    <Link
                      href={`/checkout?product=${p.id}&market=SOLANA_DEVNET`}
                      className="rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2 text-center text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
                    >
                      Solana Devnet USDC ({p.priceUsd.toFixed(2)} USDC)
                    </Link>
                  </>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}
