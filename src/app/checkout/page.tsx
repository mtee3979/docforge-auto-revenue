"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, Copy, CreditCard, ExternalLink, QrCode, RefreshCw, ShieldCheck } from "lucide-react";
import { useApp } from "../components/LanguageProvider";
import productsData from "../../../data/products.json";

interface OrderResponse {
  order: {
    order_code: string;
    product_id: string;
    product_name: string;
    market: "VN" | "GLOBAL";
    currency: "VND" | "USD";
    amount: number;
    status: string;
  };
  vietqr: {
    qrUrl: string;
    bankId: string;
    accountNo: string;
    accountName: string;
    amountVnd: number;
    memo: string;
  };
  global: {
    gumroadUrl: string;
    paypalMeUrl: string;
    amountUsd: number;
  };
}

function CheckoutContent() {
  const searchParams = useSearchParams();
  const { locale, utmSource, activateLicense } = useApp();

  const initialProduct = searchParams.get("product") || "pro-pass";
  const initialMarket = searchParams.get("market") === "GLOBAL" ? "GLOBAL" : "VN";

  const [productId, setProductId] = useState(initialProduct);
  const [market, setMarket] = useState<"VN" | "GLOBAL">(initialMarket);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [created, setCreated] = useState<OrderResponse | null>(null);
  const [paidKey, setPaidKey] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState("");

  const selectedProduct = productsData.find((p) => p.id === productId) || productsData[0];

  async function handleCreateOrder(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setPaidKey(null);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId,
          market,
          email,
          name,
          utmSource,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Order failed");
      setCreated(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create order");
    } finally {
      setLoading(false);
    }
  }

  // Poll order status every 4 seconds until webhook marks PAID
  useEffect(() => {
    if (!created || paidKey) return;
    const code = created.order.order_code;
    const timer = setInterval(async () => {
      try {
        const res = await fetch(`/api/orders/${encodeURIComponent(code)}`, { cache: "no-store" });
        const data = await res.json();
        if (data.status === "PAID" && data.license_key) {
          setPaidKey(data.license_key);
          await activateLicense(data.license_key);
        }
      } catch {
        // Retry silently on next tick
      }
    }, 4000);
    return () => clearInterval(timer);
  }, [created, paidKey, activateLicense]);

  function copyText(label: string, text: string) {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedField(label);
    setTimeout(() => setCopiedField(""), 1800);
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10">
      <h1 className="text-3xl font-extrabold text-slate-900">
        {locale === "vi" ? "Thanh toán Tự động 24/7 (VN & Quốc tế)" : "Automated 24/7 Checkout (VN & Global)"}
      </h1>
      <p className="mt-2 text-sm text-slate-600">
        {locale === "vi"
          ? "Hệ thống webhook tự động đối soát tiền vào và cấp mã License Key Pro trong vài giây."
          : "Automated webhook verification delivers your Pro License Key immediately upon payment."}
      </p>

      <div className="mt-6 grid gap-6 md:grid-cols-12">
        {/* Left: Product & Market Selection */}
        <form onSubmit={handleCreateOrder} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:col-span-6">
          <div>
            <label className="block text-xs font-bold uppercase text-slate-500">
              {locale === "vi" ? "1. Chọn gói sản phẩm" : "1. Select Plan"}
            </label>
            <div className="mt-2 space-y-2">
              {productsData.map((p) => (
                <label
                  key={p.id}
                  className={`flex cursor-pointer items-center justify-between rounded-xl border p-3 transition ${
                    productId === p.id
                      ? "border-slate-900 bg-slate-50"
                      : "border-slate-200 hover:bg-slate-50"
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <input
                      type="radio"
                      name="product"
                      checked={productId === p.id}
                      onChange={() => {
                        setProductId(p.id);
                        setCreated(null);
                      }}
                    />
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {locale === "vi" ? p.nameVi : p.nameEn}
                      </p>
                      <p className="text-xs text-slate-500">
                        {market === "VN"
                          ? `${p.priceVnd.toLocaleString("vi-VN")} VNĐ`
                          : `$${p.priceUsd.toFixed(2)} USD`}
                      </p>
                    </div>
                  </div>
                </label>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold uppercase text-slate-500">
              {locale === "vi" ? "2. Chọn cổng thanh toán" : "2. Payment Market"}
            </label>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  setMarket("VN");
                  setCreated(null);
                }}
                className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                  market === "VN"
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <QrCode className="h-4 w-4" />
                VietQR (VNĐ)
              </button>
              <button
                type="button"
                onClick={() => {
                  setMarket("GLOBAL");
                  setCreated(null);
                }}
                className={`flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-bold transition ${
                  market === "GLOBAL"
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <CreditCard className="h-4 w-4" />
                Global (USD)
              </button>
            </div>
          </div>

          <div className="space-y-3">
            <label className="block text-xs font-bold uppercase text-slate-500">
              {locale === "vi" ? "3. Thông tin nhận License Key" : "3. Buyer Details"}
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={locale === "vi" ? "Tên của bạn (tùy chọn)" : "Your name (optional)"}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={locale === "vi" ? "Email nhận biên lai & Key *" : "Email address *"}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>

          {error && <p className="rounded-lg bg-rose-50 p-2.5 text-xs text-rose-700">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl bg-indigo-600 px-4 py-3 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {loading
              ? "..."
              : market === "VN"
              ? `Tạo mã VietQR (${selectedProduct.priceVnd.toLocaleString("vi-VN")} VNĐ)`
              : `Create Global Order ($${selectedProduct.priceUsd.toFixed(2)} USD)`}
          </button>
        </form>

        {/* Right: Payment Box & Live Fulfillment */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:col-span-6">
          {!created ? (
            <div className="flex h-full flex-col items-center justify-center text-center text-slate-500">
              <ShieldCheck className="h-12 w-12 text-slate-300" />
              <p className="mt-3 text-sm font-semibold text-slate-700">
                {locale === "vi" ? "Sẵn sàng tạo đơn tự động" : "Ready to generate checkout"}
              </p>
              <p className="mt-1 max-w-xs text-xs">
                {locale === "vi"
                  ? "Điền email và bấm nút bên trái để nhận mã VietQR động hoặc link Gumroad/PayPal quốc tế."
                  : "Enter your email on the left to generate a live VietQR code or Global Gumroad/PayPal checkout."}
              </p>
            </div>
          ) : paidKey ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-emerald-700">
                <CheckCircle2 className="h-7 w-7" />
                <h2 className="text-xl font-extrabold">
                  {locale === "vi" ? "Thanh toán thành công!" : "Payment Confirmed!"}
                </h2>
              </div>
              <p className="text-sm text-slate-600">
                {locale === "vi"
                  ? "Hệ thống đã tự động kích hoạt chế độ PRO trên trình duyệt của bạn. Lưu lại mã Key dưới đây để dùng trên máy khác:"
                  : "PRO Mode has been automatically activated in your browser. Save your License Key below:"}
              </p>
              <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4">
                <p className="text-xs font-semibold uppercase text-emerald-800">License Key</p>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <code className="font-mono text-sm font-bold text-emerald-950 break-all">{paidKey}</code>
                  <button
                    type="button"
                    onClick={() => copyText("key", paidKey)}
                    className="rounded-lg bg-emerald-700 px-2.5 py-1.5 text-xs font-semibold text-white"
                  >
                    {copiedField === "key" ? "Copied!" : "Copy"}
                  </button>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  href="/store"
                  className="rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-bold text-white hover:bg-slate-800"
                >
                  {locale === "vi" ? "Tải bộ tài nguyên Pro ->" : "Download Pro Kits ->"}
                </Link>
                <Link
                  href="/#tools"
                  className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
                >
                  {locale === "vi" ? "Dùng 4 công cụ Pro" : "Open Pro Tools"}
                </Link>
              </div>
            </div>
          ) : created.order.market === "VN" ? (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase text-slate-500">
                  Mã đơn: <strong className="font-mono text-slate-900">{created.order.order_code}</strong>
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 border border-amber-200">
                  <RefreshCw className="h-3 w-3 animate-spin" />
                  Đang chờ chuyển khoản...
                </span>
              </div>

              <div className="flex justify-center rounded-xl border border-slate-200 bg-slate-50 p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={created.vietqr.qrUrl}
                  alt="VietQR Payment"
                  className="h-56 w-56 rounded-lg object-contain bg-white p-1"
                />
              </div>

              <div className="space-y-2 rounded-xl border border-slate-200 p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Ngân hàng / STK:</span>
                  <button
                    type="button"
                    onClick={() => copyText("acc", created.vietqr.accountNo)}
                    className="flex items-center gap-1 font-mono font-bold text-slate-900"
                  >
                    {created.vietqr.bankId} — {created.vietqr.accountNo}
                    <Copy className="h-3 w-3 text-slate-400" />
                  </button>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Chủ tài khoản:</span>
                  <span className="font-semibold text-slate-900">{created.vietqr.accountName}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500">Số tiền chính xác:</span>
                  <span className="font-bold text-emerald-700">
                    {created.vietqr.amountVnd.toLocaleString("vi-VN")} VNĐ
                  </span>
                </div>
                <div className="flex items-center justify-between border-t border-slate-100 pt-2">
                  <span className="text-slate-500">Nội dung CK bắt buộc:</span>
                  <button
                    type="button"
                    onClick={() => copyText("memo", created.vietqr.memo)}
                    className="flex items-center gap-1 rounded bg-indigo-50 px-2 py-0.5 font-mono font-bold text-indigo-800"
                  >
                    {created.vietqr.memo}
                    <Copy className="h-3 w-3" />
                  </button>
                </div>
                {copiedField && (
                  <p className="text-right text-[11px] font-semibold text-emerald-600">
                    Đã sao chép {copiedField}!
                  </p>
                )}
              </div>

              <p className="text-[11px] leading-relaxed text-slate-500">
                Giữ nguyên trang này sau khi quét QR. Khi ngân hàng báo biến động qua Casso/PayOS/SePay Webhook, License Key sẽ tự hiện ngay tại đây (thường 3–10 giây).
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase text-slate-500">
                  Order: <strong className="font-mono text-slate-900">{created.order.order_code}</strong>
                </span>
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 border border-amber-200">
                  <RefreshCw className="h-3 w-3 animate-spin" />
                  Awaiting Global Payment...
                </span>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
                <p className="font-bold text-slate-900">
                  Amount: ${created.global.amountUsd.toFixed(2)} USD
                </p>
                <p className="mt-1 text-xs text-slate-600">
                  {created.global.gumroadUrl
                    ? "Pay securely via Visa, Mastercard, Apple Pay, or PayPal on Gumroad for instant automated License Key delivery."
                    : "Pay securely via PayPal below and include your Order Code in the PayPal note so your Pro License Key is activated cleanly."}
                </p>
                <div className="mt-2 flex items-center justify-between rounded-lg bg-white px-3 py-2 text-xs border border-slate-200">
                  <span className="text-slate-500">Required Note / Memo:</span>
                  <button
                    type="button"
                    onClick={() => copyText("memo", created.order.order_code)}
                    className="flex items-center gap-1 font-mono font-bold text-indigo-700"
                  >
                    {created.order.order_code}
                    <Copy className="h-3 w-3" />
                  </button>
                </div>
              </div>

              {created.global.gumroadUrl && (
                <a
                  href={created.global.gumroadUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-sm font-bold text-white hover:bg-slate-800"
                >
                  Pay ${created.global.amountUsd.toFixed(2)} via Gumroad (Card / PayPal)
                  <ExternalLink className="h-4 w-4" />
                </a>
              )}

              {created.global.paypalMeUrl && (
                <a
                  href={created.global.paypalMeUrl}
                  target="_blank"
                  rel="noreferrer"
                  className={`flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold ${
                    created.global.gumroadUrl
                      ? "border border-slate-300 bg-white text-slate-800 hover:bg-slate-50 text-xs py-2.5"
                      : "bg-[#0070BA] text-white hover:bg-[#005EA6]"
                  }`}
                >
                  Pay ${created.global.amountUsd.toFixed(2)} USD via PayPal (Note: {created.order.order_code})
                  <ExternalLink className="h-4 w-4" />
                </a>
              )}

              {!created.global.gumroadUrl && !created.global.paypalMeUrl && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  Global payment method is temporarily being configured. Please use VietQR or retry shortly.
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-4xl px-4 py-12 text-sm text-slate-500">Loading checkout...</div>}>
      <CheckoutContent />
    </Suspense>
  );
}
