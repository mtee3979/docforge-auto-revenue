"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sparkles, KeyRound, Globe, BarChart3, ShoppingBag, BookOpen, Wrench, X, History, Coins } from "lucide-react";
import { useApp } from "./LanguageProvider";

export function Navbar() {
  const pathname = usePathname();
  const { locale, setLocale, isPro, proTier, licenseKey, activateLicense, clearLicense } = useApp();
  const [showKeyModal, setShowKeyModal] = useState(false);
  const [keyInput, setKeyInput] = useState("");
  const [feedback, setFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [loading, setLoading] = useState(false);

  const navItems = [
    { href: "/", labelVi: "4 Công cụ AI", labelEn: "4 AI Tools", icon: Wrench },
    { href: "/solana", labelVi: "Pay-Sol & MCP", labelEn: "Pay-Sol & MCP", icon: Coins },
    { href: "/store", labelVi: "Cửa hàng Số", labelEn: "Digital Store", icon: ShoppingBag },
    { href: "/blog", labelVi: "Thư viện SEO", labelEn: "SEO Guides", icon: BookOpen },
    { href: "/changelog", labelVi: "Cập nhật", labelEn: "Updates", icon: History },
    { href: "/dashboard", labelVi: "P&L", labelEn: "P&L", icon: BarChart3 },
  ];

  async function handleActivate(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const res = await activateLicense(keyInput);
    setFeedback(res);
    setLoading(false);
    if (res.ok) {
      setKeyInput("");
    }
  }

  return (
    <>
      <header className="no-print sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <Link href="/" className="flex items-center gap-2 font-bold text-slate-900">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white">
              <Sparkles className="h-4 w-4" />
            </span>
            <span className="text-lg tracking-tight">DocForge AI</span>
            <span className="hidden rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700 border border-emerald-200 sm:inline-block">
              24/7 Cloud
            </span>
          </Link>

          <nav className="hidden items-center gap-1 md:flex">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium transition ${
                    active
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  {locale === "vi" ? item.labelVi : item.labelEn}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setLocale(locale === "vi" ? "en" : "vi")}
              className="flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              title="Switch language / Đổi ngôn ngữ"
            >
              <Globe className="h-3.5 w-3.5" />
              {locale === "vi" ? "VI" : "EN"}
            </button>

            <button
              type="button"
              onClick={() => {
                setFeedback(null);
                setShowKeyModal(true);
              }}
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                isPro
                  ? "bg-emerald-600 text-white hover:bg-emerald-700"
                  : "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50"
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" />
              {isPro
                ? `PRO (${proTier})`
                : locale === "vi"
                ? "Nhập Key Pro"
                : "Enter Pro Key"}
            </button>

            {!isPro && (
              <Link
                href="/checkout?product=pro-pass"
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                {locale === "vi" ? "Nâng cấp Pro" : "Upgrade Pro"}
              </Link>
            )}
          </div>
        </div>

        {/* Mobile Nav */}
        <div className="flex items-center gap-1 overflow-x-auto border-t border-slate-100 px-4 py-2 md:hidden">
          {navItems.map((item) => {
            const active = pathname === item.href;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium ${
                  active ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-700"
                }`}
              >
                {locale === "vi" ? item.labelVi : item.labelEn}
              </Link>
            );
          })}
        </div>
      </header>

      {showKeyModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                {locale === "vi" ? "Kích hoạt mã License Pro" : "Activate Pro License Key"}
              </h3>
              <button
                type="button"
                onClick={() => setShowKeyModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {isPro ? (
              <div className="mt-4 space-y-3">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
                  <p className="font-semibold">
                    {locale === "vi" ? "Tài khoản đang ở chế độ PRO" : "PRO Mode is Active"} ({proTier})
                  </p>
                  <p className="mt-1 font-mono text-xs break-all">{licenseKey}</p>
                </div>
                <div className="flex justify-between gap-2">
                  <Link
                    href="/store"
                    onClick={() => setShowKeyModal(false)}
                    className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
                  >
                    {locale === "vi" ? "Tải tài nguyên Pro" : "Download Pro Files"}
                  </Link>
                  <button
                    type="button"
                    onClick={clearLicense}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50"
                  >
                    {locale === "vi" ? "Gỡ Key" : "Remove Key"}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleActivate} className="mt-4 space-y-3">
                <p className="text-sm text-slate-600">
                  {locale === "vi"
                    ? "Dán mã Key bạn nhận được sau khi thanh toán VietQR hoặc Gumroad/PayPal:"
                    : "Paste the License Key delivered after VietQR, Gumroad, or PayPal checkout:"}
                </p>
                <input
                  type="text"
                  value={keyInput}
                  onChange={(e) => setKeyInput(e.target.value)}
                  placeholder="DFPRO-PRO-XXXXXX-XXXXXXXX"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm focus:border-slate-900 focus:outline-none"
                />
                {feedback && (
                  <p
                    className={`rounded-lg p-2.5 text-xs font-medium ${
                      feedback.ok
                        ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                        : "bg-rose-50 text-rose-800 border border-rose-200"
                    }`}
                  >
                    {feedback.message}
                  </p>
                )}
                <div className="flex items-center justify-between pt-2">
                  <Link
                    href="/checkout?product=pro-pass"
                    onClick={() => setShowKeyModal(false)}
                    className="text-xs font-semibold text-indigo-600 hover:underline"
                  >
                    {locale === "vi" ? "Chưa có Key? Mua ngay (49k / 4.99 USD)" : "Need a key? Buy now ($4.99)"}
                  </Link>
                  <button
                    type="submit"
                    disabled={loading}
                    className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    {loading
                      ? "..."
                      : locale === "vi"
                      ? "Kích hoạt"
                      : "Activate"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
