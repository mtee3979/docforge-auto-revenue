"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Coins,
  Copy,
  CreditCard,
  ExternalLink,
  Lock,
  QrCode,
  RefreshCw,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { useApp } from "../components/LanguageProvider";
import { SolanaPayQr } from "../components/SolanaPayQr";
import productsData from "../../../data/products.json";

type CheckoutMarket = "VN" | "GLOBAL" | "SOLANA_DEVNET";

interface SolanaVerifyChecks {
  finalityOk: boolean;
  executionOk: boolean;
  mintAndRecipientOk: boolean;
  amountSufficient: boolean;
  memoMatched: boolean;
  freshnessOk: boolean;
}

interface OrderResponse {
  order: {
    order_code: string;
    product_id: string;
    product_name: string;
    market: CheckoutMarket;
    currency: "VND" | "USD" | "USDC";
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
  solana: {
    network: "devnet";
    rpcProvider: string;
    usdcMint: string;
    usdcDecimals: number;
    recipientWallet: string;
    recipientConfigured: boolean;
    amountUsdc: number;
    amountMicroUsdc: string;
    memo: string;
    privacyMemoTag: string;
    reference: string;
    orderToken?: string | null;
    solanaPayUrl: string;
    solanaPayPrivacyUrl: string;
    explorerRecipientUrl: string;
    faucetUsdcUrl: string;
    faucetSolUrl: string;
  };
}

async function safeReadJson<T = Record<string, unknown>>(res: Response): Promise<T | null> {
  try {
    const text = await res.text();
    if (!text.trim()) return null;
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

function CheckoutContent() {
  const searchParams = useSearchParams();
  const { locale, utmSource, activateLicense } = useApp();
  const activateLicenseRef = useRef(activateLicense);
  activateLicenseRef.current = activateLicense;

  const rawProductParam = (searchParams.get("product") || "").trim();
  const initialProduct = productsData.some((p) => p.id === rawProductParam)
    ? rawProductParam
    : productsData[0].id;
  const rawMarketParam = (searchParams.get("market") || "VN").toUpperCase();
  const initialMarket: CheckoutMarket =
    rawMarketParam === "SOLANA_DEVNET"
      ? "SOLANA_DEVNET"
      : rawMarketParam === "GLOBAL"
      ? "GLOBAL"
      : "VN";

  const [productId, setProductId] = useState(initialProduct);
  const [market, setMarket] = useState<CheckoutMarket>(initialMarket);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [created, setCreated] = useState<OrderResponse | null>(null);
  const [paidKey, setPaidKey] = useState<string | null>(null);
  const [paidExplorerUrl, setPaidExplorerUrl] = useState<string | null>(null);
  const [copiedField, setCopiedField] = useState("");

  // Solana Devnet verification state
  const [privacyMemoMode, setPrivacyMemoMode] = useState(false);
  const [solanaSig, setSolanaSig] = useState("");
  const [verifyingSolana, setVerifyingSolana] = useState(false);
  const [solanaFeedback, setSolanaFeedback] = useState<{
    ok: boolean;
    message: string;
    reasonCode?: string;
    checks?: SolanaVerifyChecks;
    explorerUrl?: string;
  } | null>(null);

  const selectedProduct = productsData.find((p) => p.id === productId) || productsData[0];

  function resetDraftOrder() {
    setCreated(null);
    setError("");
    setPaidKey(null);
    setPaidExplorerUrl(null);
    setSolanaFeedback(null);
    setSolanaSig("");
  }

  async function handleCreateOrder(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");
    setPaidKey(null);
    setPaidExplorerUrl(null);
    setSolanaFeedback(null);
    setSolanaSig("");
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: selectedProduct.id,
          market,
          email,
          name,
          utmSource,
        }),
      });
      const data = await safeReadJson<OrderResponse & { error?: string }>(res);
      if (!res.ok || !data?.order) {
        throw new Error(data?.error || `Order creation failed (HTTP ${res.status})`);
      }
      setCreated(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create order");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerifySolanaTx(e: React.FormEvent) {
    e.preventDefault();
    if (!created) return;
    setVerifyingSolana(true);
    setSolanaFeedback(null);
    try {
      const res = await fetch("/api/solana/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderCode: created.order.order_code,
          signature: solanaSig.trim(),
          ...(created.solana.orderToken ? { orderToken: created.solana.orderToken } : {}),
        }),
      });
      const data = await safeReadJson<{
        verified?: boolean;
        licenseKey?: string;
        explorerUrl?: string;
        reasonCode?: string;
        error?: string;
        checks?: SolanaVerifyChecks;
        verification?: { explorerUrl?: string };
      }>(res);
      if (!data) {
        setSolanaFeedback({
          ok: false,
          reasonCode: `HTTP_${res.status}`,
          message:
            locale === "vi"
              ? `Máy chủ trả về HTTP ${res.status}. Vui lòng thử xác thực lại.`
              : `Verification returned HTTP ${res.status}. Please retry.`,
        });
        return;
      }
      if (res.ok && data.verified && data.licenseKey) {
        setPaidKey(data.licenseKey);
        setPaidExplorerUrl(data.explorerUrl || null);
        setSolanaFeedback({
          ok: true,
          message:
            locale === "vi"
              ? "Đã xác thực giao dịch Solana Devnet on-chain và cấp License Key HMAC-SHA256!"
              : "Solana Devnet transaction verified on-chain! HMAC-SHA256 License Key issued.",
          checks: data.checks,
          explorerUrl: data.explorerUrl,
        });
        await activateLicense(data.licenseKey);
      } else {
        setSolanaFeedback({
          ok: false,
          reasonCode: data.reasonCode,
          message: data.error || "Transaction failed on-chain verification gates.",
          checks: data.checks,
          explorerUrl: data.verification?.explorerUrl || data.explorerUrl,
        });
      }
    } catch {
      setSolanaFeedback({
        ok: false,
        message: locale === "vi" ? "Lỗi kết nối Solana Devnet RPC." : "Failed to reach Solana Devnet RPC.",
      });
    } finally {
      setVerifyingSolana(false);
    }
  }

  // Poll order status (Casso/Gumroad via /api/orders/[code], Solana Pay reference auto-discovery via /api/solana/poll)
  useEffect(() => {
    if (!created || paidKey) return;
    const code = created.order.order_code;
    const isSolana = created.order.market === "SOLANA_DEVNET";
    const orderToken = isSolana ? created.solana.orderToken || null : null;
    const intervalMs = isSolana ? 5500 : 4000;
    let cancelled = false;
    let inFlight = false;

    const timer = setInterval(async () => {
      if (cancelled || inFlight) return;
      inFlight = true;
      try {
        const endpoint = isSolana
          ? `/api/solana/poll?orderCode=${encodeURIComponent(code)}`
          : `/api/orders/${encodeURIComponent(code)}`;
        const res = await fetch(endpoint, {
          cache: "no-store",
          headers: isSolana && orderToken ? { "x-order-token": orderToken } : undefined,
        });
        const data = await safeReadJson<{
          status?: string;
          licenseKey?: string;
          license_key?: string;
          explorerUrl?: string;
          explorer_url?: string;
        }>(res);
        if (cancelled || !data) return;
        const key = data.licenseKey || data.license_key;
        if (data.status === "PAID" && key) {
          setPaidKey(key);
          setPaidExplorerUrl(data.explorerUrl || data.explorer_url || null);
          await activateLicenseRef.current(key);
        }
      } catch {
        // Retry silently on next tick
      } finally {
        inFlight = false;
      }
    }, intervalMs);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [created, paidKey]);

  function copyText(label: string, text: string) {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedField(label);
    setTimeout(() => setCopiedField(""), 1800);
  }

  const activeSolanaPayUri = created
    ? privacyMemoMode
      ? created.solana.solanaPayPrivacyUrl
      : created.solana.solanaPayUrl
    : "";
  const activeSolanaMemo = created
    ? privacyMemoMode
      ? created.solana.privacyMemoTag
      : created.solana.memo
    : "";

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-900">
            {locale === "vi"
              ? "Thanh toán Tự động 24/7 (VietQR, Global & Solana Devnet)"
              : "Automated 24/7 Checkout (VietQR, Global & Solana Devnet)"}
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {locale === "vi"
              ? "Xác nhận thanh toán tự động qua Webhook ngân hàng, Gumroad/PayPal hoặc Solana Devnet RPC on-chain (0đ vốn) -> cấp License Key HMAC-SHA256 tức thì."
              : "Instant automated verification via VietQR Webhook, Gumroad/PayPal, or real Solana Devnet USDC + SPL Memo RPC verification -> cryptographic HMAC-SHA256 License Key."}
          </p>
        </div>
        <Link
          href="/solana"
          className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-900 hover:bg-emerald-100"
        >
          <Coins className="h-4 w-4" />
          DocForge Pay-Sol &amp; MCP Hub -&gt;
        </Link>
      </div>

      <div className="mt-6 grid gap-6 md:grid-cols-12">
        {/* Left: Product & Market Selection */}
        <form
          onSubmit={handleCreateOrder}
          className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:col-span-5"
        >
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
                        resetDraftOrder();
                      }}
                    />
                    <div>
                      <p className="text-sm font-bold text-slate-900">
                        {locale === "vi" ? p.nameVi : p.nameEn}
                      </p>
                      <p className="text-xs text-slate-500">
                        {market === "VN"
                          ? `${p.priceVnd.toLocaleString("vi-VN")} VNĐ`
                          : market === "SOLANA_DEVNET"
                          ? `${p.priceUsd.toFixed(2)} USDC (Solana Devnet)`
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
              {locale === "vi" ? "2. Chọn cổng thanh toán" : "2. Payment Rail"}
            </label>
            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
              <button
                type="button"
                onClick={() => {
                  setMarket("VN");
                  resetDraftOrder();
                }}
                className={`flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2.5 text-xs font-bold transition ${
                  market === "VN"
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <QrCode className="h-4 w-4 shrink-0" />
                VietQR
              </button>
              <button
                type="button"
                onClick={() => {
                  setMarket("GLOBAL");
                  resetDraftOrder();
                }}
                className={`flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2.5 text-xs font-bold transition ${
                  market === "GLOBAL"
                    ? "border-slate-900 bg-slate-900 text-white"
                    : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
                }`}
              >
                <CreditCard className="h-4 w-4 shrink-0" />
                Global
              </button>
              <button
                type="button"
                onClick={() => {
                  setMarket("SOLANA_DEVNET");
                  resetDraftOrder();
                }}
                className={`flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2.5 text-xs font-bold transition ${
                  market === "SOLANA_DEVNET"
                    ? "border-emerald-700 bg-emerald-700 text-white"
                    : "border-emerald-300 bg-emerald-50 text-emerald-900 hover:bg-emerald-100"
                }`}
              >
                <Coins className="h-4 w-4 shrink-0" />
                Solana Devnet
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
              required={market !== "SOLANA_DEVNET"}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={
                market === "SOLANA_DEVNET"
                  ? locale === "vi"
                    ? "Email (tùy chọn — 0 PII ghi lên blockchain)"
                    : "Email (optional — 0 PII written on-chain)"
                  : locale === "vi"
                  ? "Email nhận biên lai & Key *"
                  : "Email address *"
              }
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-slate-900 focus:outline-none"
            />
          </div>

          {error && <p className="rounded-lg bg-rose-50 p-2.5 text-xs text-rose-700">{error}</p>}

          <button
            type="submit"
            disabled={loading}
            className={`w-full rounded-xl px-4 py-3 text-sm font-bold text-white disabled:opacity-50 ${
              market === "SOLANA_DEVNET"
                ? "bg-emerald-700 hover:bg-emerald-800"
                : "bg-indigo-600 hover:bg-indigo-700"
            }`}
          >
            {loading
              ? "..."
              : market === "VN"
              ? `Tạo mã VietQR (${selectedProduct.priceVnd.toLocaleString("vi-VN")} VNĐ)`
              : market === "SOLANA_DEVNET"
              ? `Create Solana Devnet Order (${selectedProduct.priceUsd.toFixed(2)} USDC)`
              : `Create Global Order ($${selectedProduct.priceUsd.toFixed(2)} USD)`}
          </button>
        </form>

        {/* Right: Payment Box & Live Fulfillment */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:col-span-7">
          {!created ? (
            <div className="flex h-full flex-col items-center justify-center text-center text-slate-500 py-8">
              <ShieldCheck className="h-12 w-12 text-slate-300" />
              <p className="mt-3 text-sm font-semibold text-slate-700">
                {locale === "vi" ? "Sẵn sàng tạo đơn tự động" : "Ready to generate checkout"}
              </p>
              <p className="mt-1 max-w-sm text-xs">
                {locale === "vi"
                  ? "Chọn VietQR (VNĐ), Global (USD) hoặc Solana Devnet USDC (0đ vốn — xác thực trực tiếp trên Solana Devnet RPC)."
                  : "Choose VietQR (VND), Global (USD), or Solana Devnet USDC (zero mainnet capital — verified live via Solana Devnet RPC)."}
              </p>
            </div>
          ) : paidKey ? (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-emerald-700">
                <CheckCircle2 className="h-7 w-7" />
                <h2 className="text-xl font-extrabold">
                  {locale === "vi" ? "Thanh toán đã xác nhận!" : "Payment Confirmed!"}
                </h2>
              </div>
              <p className="text-sm text-slate-600">
                {locale === "vi"
                  ? "Hệ thống đã tự động kích hoạt chế độ PRO trên trình duyệt của bạn. Lưu lại mã Key dưới đây để dùng trên máy khác hoặc qua AI/MCP:"
                  : "PRO Mode has been automatically activated in your browser. Save your cryptographic HMAC-SHA256 License Key below:"}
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
              {paidExplorerUrl && (
                <a
                  href={paidExplorerUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 underline"
                >
                  View Verified Solana Devnet Transaction on Explorer
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              )}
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
          ) : created.order.market === "SOLANA_DEVNET" ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-bold uppercase text-slate-500">
                    Order: <strong className="font-mono text-slate-900">{created.order.order_code}</strong>
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-[11px] font-bold text-emerald-800">
                    <Lock className="h-3 w-3" />0 PII On-Chain
                  </span>
                </div>
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                  <RefreshCw className="h-3 w-3 animate-spin" />
                  Listening on Devnet RPC...
                </span>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs">
                <span className="font-semibold text-slate-700">SPL Memo Privacy Mode:</span>
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPrivacyMemoMode(false)}
                    className={`rounded-lg px-2.5 py-1 font-semibold ${
                      !privacyMemoMode
                        ? "bg-slate-900 text-white"
                        : "border border-slate-300 bg-white text-slate-700"
                    }`}
                  >
                    Order Code ({created.solana.memo})
                  </button>
                  <button
                    type="button"
                    onClick={() => setPrivacyMemoMode(true)}
                    className={`rounded-lg px-2.5 py-1 font-semibold ${
                      privacyMemoMode
                        ? "bg-emerald-700 text-white"
                        : "border border-slate-300 bg-white text-slate-700"
                    }`}
                  >
                    Hash Tag ({created.solana.privacyMemoTag})
                  </button>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-12 items-center">
                <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-3 sm:col-span-5">
                  <SolanaPayQr uri={activeSolanaPayUri} size={184} />
                  <p className="mt-2 text-center text-[11px] font-semibold text-slate-600">
                    Solana Pay Devnet QR (Local SVG/PNG)
                  </p>
                </div>

                <div className="space-y-2 rounded-xl border border-slate-200 p-3 text-xs sm:col-span-7">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Network / RPC:</span>
                    <span className="font-semibold text-emerald-800">
                      Devnet ({created.solana.rpcProvider})
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Amount:</span>
                    <span className="font-mono font-bold text-emerald-700">
                      {created.solana.amountUsdc.toFixed(2)} USDC ({created.solana.amountMicroUsdc} micro-USDC)
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Merchant Wallet:</span>
                    <button
                      type="button"
                      onClick={() => copyText("wallet", created.solana.recipientWallet)}
                      className="flex items-center gap-1 font-mono font-semibold text-slate-900"
                      title={created.solana.recipientWallet}
                    >
                      {created.solana.recipientWallet.slice(0, 6)}...{created.solana.recipientWallet.slice(-6)}
                      <Copy className="h-3 w-3 text-slate-400" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500">Devnet USDC Mint:</span>
                    <button
                      type="button"
                      onClick={() => copyText("mint", created.solana.usdcMint)}
                      className="flex items-center gap-1 font-mono text-slate-700"
                      title={created.solana.usdcMint}
                    >
                      {created.solana.usdcMint.slice(0, 6)}...{created.solana.usdcMint.slice(-6)}
                      <Copy className="h-3 w-3 text-slate-400" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2">
                    <span className="text-slate-500">Required SPL Memo:</span>
                    <button
                      type="button"
                      onClick={() => copyText("memo", activeSolanaMemo)}
                      className="flex items-center gap-1 rounded bg-emerald-50 px-2 py-0.5 font-mono font-bold text-emerald-900"
                    >
                      {activeSolanaMemo}
                      <Copy className="h-3 w-3" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => copyText("Solana Pay URI", activeSolanaPayUri)}
                      className="text-[11px] font-semibold text-indigo-600 hover:underline"
                    >
                      Copy Solana Pay URI
                    </button>
                    <div className="flex items-center gap-2 text-[11px]">
                      <a
                        href={created.solana.faucetUsdcUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="font-semibold text-emerald-700 underline"
                      >
                        Free USDC Faucet
                      </a>
                      <span className="text-slate-300">|</span>
                      <a
                        href={created.solana.faucetSolUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="font-semibold text-slate-600 underline"
                      >
                        SOL Faucet
                      </a>
                    </div>
                  </div>
                  {copiedField && (
                    <p className="text-right text-[11px] font-semibold text-emerald-600">
                      Copied {copiedField}!
                    </p>
                  )}
                </div>
              </div>

              {/* Direct On-Chain Signature Verification Box */}
              <form
                onSubmit={handleVerifySolanaTx}
                className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3.5"
              >
                <label className="block text-xs font-bold text-slate-800">
                  {locale === "vi"
                    ? "Xác thực trực tiếp chữ ký giao dịch Solana Devnet (6 cổng kiểm tra on-chain):"
                    : "Verify Real Solana Devnet Tx Signature (6 On-Chain Security Gates):"}
                </label>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    required
                    value={solanaSig}
                    onChange={(e) => setSolanaSig(e.target.value)}
                    placeholder="Paste 64-byte Base58 Solana Devnet transaction signature..."
                    className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs focus:border-slate-900 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={verifyingSolana}
                    className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    {verifyingSolana
                      ? "Verifying RPC..."
                      : locale === "vi"
                      ? "Xác thực On-Chain"
                      : "Verify On-Chain"}
                  </button>
                </div>

                {solanaFeedback && (
                  <div
                    className={`rounded-lg border p-2.5 text-xs ${
                      solanaFeedback.ok
                        ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                        : "border-rose-300 bg-rose-50 text-rose-900"
                    }`}
                  >
                    <p className="font-semibold">
                      {solanaFeedback.reasonCode ? `[${solanaFeedback.reasonCode}] ` : ""}
                      {solanaFeedback.message}
                    </p>
                    {solanaFeedback.checks && (
                      <div className="mt-2 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                        {[
                          ["Finality (Confirmed)", solanaFeedback.checks.finalityOk],
                          ["Execution OK", solanaFeedback.checks.executionOk],
                          ["USDC Mint & Wallet", solanaFeedback.checks.mintAndRecipientOk],
                          ["Amount >= Required", solanaFeedback.checks.amountSufficient],
                          ["SPL Memo Match", solanaFeedback.checks.memoMatched],
                          ["Order Freshness", solanaFeedback.checks.freshnessOk],
                        ].map(([label, ok]) => (
                          <span
                            key={String(label)}
                            className={`inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-medium ${
                              ok ? "bg-emerald-100 text-emerald-900" : "bg-rose-100 text-rose-900"
                            }`}
                          >
                            {ok ? (
                              <CheckCircle2 className="h-3 w-3 shrink-0" />
                            ) : (
                              <XCircle className="h-3 w-3 shrink-0" />
                            )}
                            {String(label)}
                          </span>
                        ))}
                      </div>
                    )}
                    {solanaFeedback.explorerUrl && (
                      <a
                        href={solanaFeedback.explorerUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold underline"
                      >
                        Inspect on Solana Devnet Explorer <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                )}
              </form>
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
                  Global payment method is temporarily being configured. Please use VietQR or Solana Devnet USDC.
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
    <Suspense fallback={<div className="mx-auto max-w-5xl px-4 py-12 text-sm text-slate-500">Loading checkout...</div>}>
      <CheckoutContent />
    </Suspense>
  );
}
