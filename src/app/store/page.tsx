"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Download, Lock, ShoppingBag } from "lucide-react";
import { useApp } from "../components/LanguageProvider";
import productsData from "../../../data/products.json";

interface DownloadItem {
  id: string;
  filename: string;
  titleVi: string;
  titleEn: string;
  minTier: string;
}

export default function StorePage() {
  const { locale, isPro, licenseKey, proTier, clearLicense } = useApp();
  const [downloads, setDownloads] = useState<DownloadItem[]>([]);
  const [downloadStatus, setDownloadStatus] = useState<"idle" | "loading" | "error">("idle");
  const [reloadSeq, setReloadSeq] = useState(0);

  useEffect(() => {
    if (!isPro || !licenseKey) {
      setDownloads([]);
      setDownloadStatus("idle");
      return;
    }
    let cancelled = false;
    setDownloadStatus("loading");
    fetch(`/api/license/verify?key=${encodeURIComponent(licenseKey)}`, { cache: "no-store" })
      .then(async (r) => ({ ok: r.ok, data: await r.json().catch(() => ({})) }))
      .then(({ ok, data }) => {
        if (cancelled) return;
        if (ok && data.valid && Array.isArray(data.deliverables)) {
          setDownloads(data.deliverables);
          setDownloadStatus("idle");
        } else if (ok && data.valid === false) {
          setDownloads([]);
          setDownloadStatus("idle");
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

  return (
    <div className="mx-auto max-w-6xl px-4 py-10">
      <div className="mb-8">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-800 border border-emerald-200">
          <ShoppingBag className="h-3.5 w-3.5" />
          {locale === "vi" ? "Cửa hàng Sản phẩm Số tự giao hàng 24/7" : "24/7 Automated Digital Products Store"}
        </span>
        <h1 className="mt-3 text-3xl font-extrabold text-slate-900">
          {locale === "vi" ? "Mở khóa DocForge Pro & Bộ Tài Nguyên Thực Chiến" : "Unlock DocForge Pro & Productivity Kits"}
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-600">
          {locale === "vi"
            ? "Thanh toán tự động bằng VietQR (ngân hàng Việt Nam) hoặc Gumroad/PayPal (Quốc tế). License Key và link tải tài nguyên mở khóa ngay sau 3 giây."
            : "Instant checkout via VietQR (Vietnam) or Gumroad/PayPal (Global). Your License Key and downloadable kits unlock immediately."}
        </p>
      </div>

      {/* Pro Downloads Portal if user has active license */}
      {isPro && (
        <div className="mb-10 rounded-2xl border border-emerald-300 bg-emerald-50 p-6">
          <h2 className="text-lg font-bold text-emerald-950">
            {locale === "vi"
              ? `Cổng tải Tài nguyên Pro của bạn (Gói ${proTier})`
              : `Your Active Pro Downloads (${proTier})`}
          </h2>
          <p className="mt-1 font-mono text-xs text-emerald-800">License Key: {licenseKey}</p>
          {downloadStatus === "loading" && (
            <p className="mt-3 text-xs font-medium text-emerald-800">
              {locale === "vi" ? "Đang tải danh sách tài nguyên Pro..." : "Loading your Pro downloads..."}
            </p>
          )}
          {downloadStatus === "error" && (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              <span>
                {locale === "vi"
                  ? "Tạm thời không tải được danh sách file Pro (máy chủ bận). Vui lòng thử lại."
                  : "Temporarily unable to load Pro downloads. Please retry."}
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
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {downloads.map((item) => (
              <a
                key={item.id}
                href={`/api/download?id=${encodeURIComponent(item.id)}&key=${encodeURIComponent(licenseKey)}`}
                referrerPolicy="no-referrer"
                className="flex items-center justify-between rounded-xl border border-emerald-200 bg-white px-4 py-3 text-sm font-semibold text-slate-900 hover:bg-emerald-100/40"
              >
                <div>
                  <p>{locale === "vi" ? item.titleVi : item.titleEn}</p>
                  <p className="text-xs font-normal text-slate-500">{item.filename}</p>
                </div>
                <Download className="h-4 w-4 text-emerald-700" />
              </a>
            ))}
          </div>
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-3">
        {productsData.map((p) => (
          <div key={p.id} className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
            <div>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                {locale === "vi" ? p.badgeVi : p.badgeEn}
              </span>
              <h2 className="mt-3 text-xl font-bold text-slate-900">
                {locale === "vi" ? p.nameVi : p.nameEn}
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                {locale === "vi" ? p.shortVi : p.shortEn}
              </p>

              <div className="mt-4 border-y border-slate-100 py-3">
                <p className="text-2xl font-extrabold text-slate-900">
                  {p.priceVnd.toLocaleString("vi-VN")} VNĐ
                </p>
                <p className="text-xs font-semibold text-slate-500">
                  Global: ${p.priceUsd.toFixed(2)} USD (PayPal / Card)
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
            </div>

            <div className="mt-6 space-y-2">
              <Link
                href={`/checkout?product=${p.id}&market=VN`}
                className="block rounded-xl bg-slate-900 px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-slate-800"
              >
                {locale === "vi" ? "Thanh toán VietQR (VN)" : "Pay with VietQR (VN)"}
              </Link>
              <Link
                href={`/checkout?product=${p.id}&market=GLOBAL`}
                className="block rounded-xl border border-slate-300 bg-white px-4 py-2 text-center text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                {locale === "vi" ? "Thanh toán Quốc tế (Gumroad / PayPal)" : "Global Checkout (Gumroad / PayPal)"}
              </Link>
              <Link
                href={`/checkout?product=${p.id}&market=SOLANA_DEVNET`}
                className="block rounded-xl border border-emerald-300 bg-emerald-50 px-4 py-2 text-center text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
              >
                {locale === "vi"
                  ? `Thanh toán Solana Devnet (${p.priceUsd.toFixed(2)} USDC)`
                  : `Pay with Solana Devnet (${p.priceUsd.toFixed(2)} USDC)`}
              </Link>
            </div>
          </div>
        ))}
      </div>

      {/* Free vs Pro Comparison Matrix (Baymard SaaS CRO Best Practice) */}
      <div className="mt-10 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold text-slate-900">
              {locale === "vi"
                ? "So sánh nhanh: Bản Miễn phí vs Gói Pro (Mua 1 lần)"
                : "Quick Comparison: Free Tier vs One-Time Pro Pass"}
            </h2>
            <p className="text-xs text-slate-500">
              {locale === "vi"
                ? "Không thu phí duy trì hàng tháng — cập nhật liên tục mọi nâng cấp mới của Cỗ máy 1."
                : "Zero monthly subscription — includes every daily Machine 1 upgrade automatically."}
            </p>
          </div>
          <Link
            href="/changelog"
            className="text-xs font-semibold text-indigo-600 hover:underline"
          >
            {locale === "vi" ? "Xem nhật ký cập nhật hàng ngày ->" : "View daily changelog ->"}
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 text-slate-600">
              <tr>
                <th className="px-3 py-2.5 font-bold">{locale === "vi" ? "Tính năng" : "Capability"}</th>
                <th className="px-3 py-2.5 font-bold">{locale === "vi" ? "Miễn phí (0₫)" : "Free ($0)"}</th>
                <th className="px-3 py-2.5 font-bold text-indigo-800">{locale === "vi" ? "Pro Pass (49k / 4.99 USD)" : "Pro Pass ($4.99)"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              <tr>
                <td className="px-3 py-2.5 font-semibold">1. ATS CV Scorer</td>
                <td className="px-3 py-2.5">{locale === "vi" ? "Điểm tổng + 5 từ khóa thiếu" : "Score + top 5 missing keywords"}</td>
                <td className="px-3 py-2.5 font-semibold text-emerald-700">{locale === "vi" ? "Đầy đủ từ khóa + Mẫu viết Google XYZ + Xuất báo cáo .txt" : "Full keyword gap + Google XYZ rewrites + .txt export"}</td>
              </tr>
              <tr>
                <td className="px-3 py-2.5 font-semibold">2. Excel/CSV Cleaner</td>
                <td className="px-3 py-2.5">{locale === "vi" ? "Tối đa 50 dòng + Sửa lỗi tên miền Email" : "Up to 50 rows + Email typo auto-fix"}</td>
                <td className="px-3 py-2.5 font-semibold text-emerald-700">{locale === "vi" ? "Không giới hạn số dòng + OWASP CSV Safe + UTF-8 BOM" : "Unlimited rows + OWASP Formula Defense + UTF-8 BOM"}</td>
              </tr>
              <tr>
                <td className="px-3 py-2.5 font-semibold">3. Study Quiz &amp; Anki</td>
                <td className="px-3 py-2.5">{locale === "vi" ? "Tối đa 5 câu trắc nghiệm" : "Up to 5 interactive questions"}</td>
                <td className="px-3 py-2.5 font-semibold text-emerald-700">{locale === "vi" ? "Không giới hạn + Xuất Anki 2.1.54+ Basic & Cloze + Tags" : "Unlimited + Anki 2.1.54+ Basic & Cloze CSV + Tags"}</td>
              </tr>
              <tr>
                <td className="px-3 py-2.5 font-semibold">4. Invoice + VietQR PDF</td>
                <td className="px-3 py-2.5">{locale === "vi" ? "Có dòng watermark nhỏ cuối trang" : "Includes small footer watermark"}</td>
                <td className="px-3 py-2.5 font-semibold text-emerald-700">{locale === "vi" ? "Sạch 100% không watermark + Bộ 35 Checklist Báo giá/CV" : "100% watermark-free + 35-Point ATS & Proposal Checklist"}</td>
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
              ? "Đã có mã License Key? Bấm nút 'Nhập Key Pro' ở góc trên phải để mở khóa Cổng tải tài nguyên ngay lập tức."
              : "Already purchased? Click 'Enter Pro Key' in the top bar to unlock your downloads instantly."}
          </span>
        </div>
      )}
    </div>
  );
}
