"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sparkles, KeyRound, Globe, BarChart3, ShoppingBag, BookOpen, Wrench, X, History, Coins, ArrowUpRight } from "lucide-react";
import { useApp } from "./LanguageProvider";
import { getTierDisplayName } from "@/lib/entitlements";

export function Navbar() {
  const pathname = usePathname();
  const { locale, setLocale, isPro, tier, entitlements, licenseKey, activateLicense, clearLicense } = useApp();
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

  const tierPillStyle =
    tier === "ALL"
      ? "bg-amber-600 text-white hover:bg-amber-700"
      : tier === "KIT"
      ? "bg-indigo-600 text-white hover:bg-indigo-700"
      : tier === "PRO"
      ? "bg-emerald-600 text-white hover:bg-emerald-700"
      : "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50";

  const tierShortLabel =
    tier === "ALL"
      ? "ALL • Playbook"
      : tier === "KIT"
      ? "KIT • Career"
      : tier === "PRO"
      ? "PRO Active"
      : locale === "vi"
      ? "Nhập Key"
      : "Enter Key";

  const nextUpgradeId = entitlements.nextUpgradeProductId;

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
              className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${tierPillStyle}`}
            >
              <KeyRound className="h-3.5 w-3.5" />
              {tierShortLabel}
            </button>

            {nextUpgradeId && (
              <Link
                href={`/checkout?product=${nextUpgradeId}`}
                className="hidden rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 sm:inline-flex sm:items-center sm:gap-1"
              >
                {tier === "FREE"
                  ? locale === "vi"
                    ? "Nâng cấp"
                    : "Upgrade"
                  : tier === "PRO"
                  ? locale === "vi"
                    ? "Lên KIT"
                    : "Go KIT"
                  : locale === "vi"
                  ? "Lên ALL"
                  : "Go ALL"}
                <ArrowUpRight className="h-3.5 w-3.5" />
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
                {locale === "vi" ? "Quản lý mã License Key" : "Manage License Key"}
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
                <div
                  className={`rounded-xl border p-4 text-sm ${
                    tier === "ALL"
                      ? "border-amber-200 bg-amber-50 text-amber-950"
                      : tier === "KIT"
                      ? "border-indigo-200 bg-indigo-50 text-indigo-950"
                      : "border-emerald-200 bg-emerald-50 text-emerald-950"
                  }`}
                >
                  <p className="font-bold">
                    {locale === "vi" ? "Gói đang kích hoạt:" : "Active Plan:"}{" "}
                    {getTierDisplayName(tier, locale)}
                  </p>
                  <p className="mt-1 font-mono text-xs break-all opacity-90">{licenseKey}</p>
                  <p className="mt-2 text-xs">
                    {locale === "vi"
                      ? `Đã mở khóa ${entitlements.deliverableCount}/9 tài nguyên số tải ngay tại Cửa hàng.`
                      : `Unlocked ${entitlements.deliverableCount}/9 instant digital downloads in Store.`}
                  </p>
                </div>

                {nextUpgradeId && (
                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
                    <p className="font-semibold text-slate-900">
                      {tier === "PRO"
                        ? locale === "vi"
                          ? "Muốn thêm kiểm toán 6 mục CV, phân tích cột CSV, hóa đơn đa tiền tệ & 5 file mẫu?"
                          : "Want 6-section ATS audit, CSV column profiler, multi-currency invoices & 5 kit files?"
                        : locale === "vi"
                        ? "Muốn mở khóa so khớp 5 JD, lọc dòng lỗi CSV, thi thử bấm giờ, hóa đơn HTML & đủ 9 file?"
                        : "Want 5-JD batch match, CSV anomaly split, timed exam, standalone HTML invoices & all 9 files?"}
                    </p>
                    <Link
                      href={`/checkout?product=${nextUpgradeId}`}
                      onClick={() => setShowKeyModal(false)}
                      className="mt-2 inline-flex items-center gap-1 font-bold text-indigo-700 hover:underline"
                    >
                      {tier === "PRO"
                        ? locale === "vi"
                          ? "Nâng cấp lên gói KIT (79k / $7.99) ->"
                          : "Upgrade to KIT ($7.99) ->"
                        : locale === "vi"
                        ? "Nâng cấp lên gói ALL (129k / $12.99) ->"
                        : "Upgrade to ALL ($12.99) ->"}
                    </Link>
                  </div>
                )}

                <form onSubmit={handleActivate} className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2">
                  <label className="block text-xs font-semibold text-slate-800">
                    {locale === "vi"
                      ? "Đổi / Nâng cấp sang License Key mới (PRO / KIT / ALL):"
                      : "Switch or Upgrade to a new License Key (PRO / KIT / ALL):"}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={keyInput}
                      onChange={(e) => setKeyInput(e.target.value)}
                      placeholder="DFPRO-KIT-... / DFPRO-ALL-..."
                      className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs focus:border-slate-900 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={loading || !keyInput.trim()}
                      className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                    >
                      {loading ? "..." : locale === "vi" ? "Đổi Key" : "Switch"}
                    </button>
                  </div>
                  {feedback && (
                    <p
                      className={`rounded-lg p-2 text-xs font-medium ${
                        feedback.ok
                          ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                          : "border border-rose-200 bg-rose-50 text-rose-800"
                      }`}
                    >
                      {feedback.message}
                    </p>
                  )}
                </form>

                <div className="flex justify-between gap-2">
                  <Link
                    href="/store"
                    onClick={() => setShowKeyModal(false)}
                    className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800"
                  >
                    {locale === "vi"
                      ? `Tải ${entitlements.deliverableCount} file tài nguyên`
                      : `Download ${entitlements.deliverableCount} Files`}
                  </Link>
                  <button
                    type="button"
                    onClick={() => {
                      setFeedback(null);
                      clearLicense();
                    }}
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
                    ? "Dán mã License Key (PRO / KIT / ALL) bạn nhận được sau khi thanh toán VietQR, PayPal, Gumroad hoặc Solana Devnet:"
                    : "Paste your PRO / KIT / ALL License Key delivered after VietQR, PayPal, Gumroad, or Solana Devnet checkout:"}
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
                    href="/store"
                    onClick={() => setShowKeyModal(false)}
                    className="text-xs font-semibold text-indigo-600 hover:underline"
                  >
                    {locale === "vi" ? "So sánh 3 gói PRO / KIT / ALL ->" : "Compare PRO / KIT / ALL ->"}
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
