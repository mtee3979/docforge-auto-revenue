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

  useEffect(() => {
    if (!isPro || !licenseKey) {
      setDownloads([]);
      setDownloadStatus("idle");
      return;
    }
    let cancelled = false;
    setDownloadStatus("loading");
    fetch(`/api/license/verify?key=${encodeURIComponent(licenseKey)}`)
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
  }, [isPro, licenseKey, clearLicense]);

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
          {downloadStatus === "error" && (
            <p className="mt-3 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs text-amber-900">
              {locale === "vi"
                ? "Tạm thời không tải được danh sách file Pro (máy chủ bận). Vui lòng tải lại trang sau vài giây."
                : "Temporarily unable to load Pro downloads. Please refresh in a moment."}
            </p>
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
                  Global: ${p.priceUsd.toFixed(2)} USD (Card / PayPal via Gumroad)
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
            </div>
          </div>
        ))}
      </div>

      {!isPro && (
        <div className="mt-8 flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 text-xs text-slate-600">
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
