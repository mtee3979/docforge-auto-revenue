"use client";

import React, { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  CheckCircle2,
  Coins,
  Copy,
  CreditCard,
  ExternalLink,
  KeyRound,
  Lock,
  QrCode,
  RefreshCw,
  Search,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { useApp } from "../components/LanguageProvider";
import { SolanaPayQr } from "../components/SolanaPayQr";
import { VietQrCard } from "../components/VietQrCard";
import { getTierDisplayName, getTierEntitlements, getTierForProductId, type PlanTier } from "@/lib/entitlements";
import productsData from "../../../data/products.json";

type CheckoutMarket = "VN" | "GLOBAL" | "SOLANA_DEVNET";

const ACTIVE_CHECKOUT_STORAGE_KEY = "docforge_active_checkout_v1";
const ACTIVE_CHECKOUT_TTL_MS = 24 * 60 * 60 * 1000;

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
    emvQrPayload?: string | null;
    bankId: string;
    bankBin?: string | null;
    accountNo: string;
    accountName: string;
    configured?: boolean;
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

interface SavedCheckoutDraft {
  savedAt: number;
  created: OrderResponse;
  paidKey: string | null;
  paidExplorerUrl: string | null;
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

function formatTimeShort(date: Date): string {
  return date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function CheckoutContent() {
  const searchParams = useSearchParams();
  const { locale, utmSource, activateLicense } = useApp();
  const activateLicenseRef = useRef(activateLicense);
  activateLicenseRef.current = activateLicense;

  const rawProductParam = (searchParams.get("product") || "").trim();
  const hasExplicitProductParam = productsData.some((p) => p.id === rawProductParam);
  const initialProduct = hasExplicitProductParam ? rawProductParam : productsData[0].id;
  const rawMarketParam = (searchParams.get("market") || "").trim().toUpperCase();
  const hasExplicitMarketParam =
    rawMarketParam === "SOLANA_DEVNET" || rawMarketParam === "GLOBAL" || rawMarketParam === "VN";
  const initialMarket: CheckoutMarket =
    rawMarketParam === "SOLANA_DEVNET"
      ? "SOLANA_DEVNET"
      : rawMarketParam === "GLOBAL"
      ? "GLOBAL"
      : "VN";
  const urlOrderParam = (searchParams.get("order") || "").trim().toUpperCase();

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
  const [copyFailedField, setCopyFailedField] = useState("");
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeOrderCodeRef = useRef<string>("");
  activeOrderCodeRef.current = created?.order.order_code || "";

  // Active polling & manual check feedback
  const [checkingStatus, setCheckingStatus] = useState(false);
  const [statusNote, setStatusNote] = useState<string>("");
  const [pollMissCount, setPollMissCount] = useState(0);

  // Order recovery lookup & inline direct key activation
  const [lookupCode, setLookupCode] = useState(urlOrderParam);
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupMsg, setLookupMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [inlineKeyInput, setInlineKeyInput] = useState("");
  const [inlineKeyMsg, setInlineKeyMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [activatingInlineKey, setActivatingInlineKey] = useState(false);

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

  const clearSavedDraft = useCallback(() => {
    try {
      localStorage.removeItem(ACTIVE_CHECKOUT_STORAGE_KEY);
    } catch {}
  }, []);

  const persistDraft = useCallback(
    (nextCreated: OrderResponse | null, nextPaidKey: string | null, nextExplorerUrl: string | null) => {
      try {
        if (!nextCreated) {
          localStorage.removeItem(ACTIVE_CHECKOUT_STORAGE_KEY);
          return;
        }
        const payload: SavedCheckoutDraft = {
          savedAt: Date.now(),
          created: nextCreated,
          paidKey: nextPaidKey,
          paidExplorerUrl: nextExplorerUrl,
        };
        localStorage.setItem(ACTIVE_CHECKOUT_STORAGE_KEY, JSON.stringify(payload));
      } catch {}
    },
    []
  );

  // Sync URL params if user navigates client-side between plans/markets and clear mismatched active draft
  // so the right-hand QR/PayPal box can NEVER display an old plan/amount for a newly chosen product.
  useEffect(() => {
    if (hasExplicitProductParam) setProductId(initialProduct);
    if (hasExplicitMarketParam) setMarket(initialMarket);
    setCreated((prev) => {
      if (!prev) return prev;
      const prodMismatch = hasExplicitProductParam && prev.order.product_id !== initialProduct;
      const mktMismatch = hasExplicitMarketParam && prev.order.market !== initialMarket;
      if (prodMismatch || mktMismatch) {
        setPaidKey(null);
        setPaidExplorerUrl(null);
        setSolanaFeedback(null);
        setStatusNote("");
        setPollMissCount(0);
        clearSavedDraft();
        return null;
      }
      return prev;
    });
  }, [hasExplicitProductParam, hasExplicitMarketParam, initialProduct, initialMarket, clearSavedDraft]);

  // Restore saved active checkout after mobile banking app switch / browser reload
  useEffect(() => {
    try {
      const raw = localStorage.getItem(ACTIVE_CHECKOUT_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<SavedCheckoutDraft>;
      if (
        !parsed ||
        typeof parsed.savedAt !== "number" ||
        Date.now() - parsed.savedAt > ACTIVE_CHECKOUT_TTL_MS ||
        !parsed.created?.order?.order_code
      ) {
        localStorage.removeItem(ACTIVE_CHECKOUT_STORAGE_KEY);
        return;
      }
      // Only restore if URL didn't explicitly ask for a different product/market
      const savedOrder = parsed.created.order;
      const matchesRequestedProduct = !hasExplicitProductParam || savedOrder.product_id === initialProduct;
      const matchesRequestedMarket = !hasExplicitMarketParam || savedOrder.market === initialMarket;
      if (matchesRequestedProduct && matchesRequestedMarket) {
        setCreated(parsed.created);
        setProductId(savedOrder.product_id);
        setMarket(savedOrder.market);
        if (parsed.paidKey) {
          setPaidKey(parsed.paidKey);
          setPaidExplorerUrl(parsed.paidExplorerUrl || null);
        }
      }
    } catch {
      // Ignore malformed localStorage entries
    }
    // Run once on initial mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Persist updates whenever created/paidKey changes
  useEffect(() => {
    if (created) {
      persistDraft(created, paidKey, paidExplorerUrl);
    }
  }, [created, paidKey, paidExplorerUrl, persistDraft]);

  function resetDraftOrder() {
    setCreated(null);
    setError("");
    setPaidKey(null);
    setPaidExplorerUrl(null);
    setSolanaFeedback(null);
    setSolanaSig("");
    setStatusNote("");
    setPollMissCount(0);
    setInlineKeyMsg(null);
    clearSavedDraft();
  }

  async function handleCreateOrder(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    setLoading(true);
    setError("");
    setPaidKey(null);
    setPaidExplorerUrl(null);
    setSolanaFeedback(null);
    setSolanaSig("");
    setStatusNote("");
    setPollMissCount(0);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: selectedProduct.id,
          market,
          email: email.trim(),
          name: name.trim(),
          utmSource,
        }),
      });
      const data = await safeReadJson<OrderResponse & { error?: string }>(res);
      if (!res.ok || !data?.order) {
        throw new Error(data?.error || `Order creation failed (HTTP ${res.status})`);
      }
      setCreated(data);
      persistDraft(data, null, null);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : locale === "vi"
          ? "Không thể tạo đơn thanh toán. Vui lòng thử lại."
          : "Could not create order. Please retry."
      );
    } finally {
      setLoading(false);
    }
  }

  const checkOrderStatusOnce = useCallback(
    async (target: OrderResponse, isManual: boolean) => {
      const code = target.order.order_code;
      const isSolana = target.order.market === "SOLANA_DEVNET";
      const orderToken = isSolana ? target.solana.orderToken || null : null;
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
        error?: string;
      }>(res);

      // Ignore stale responses if the user switched plans or reset the draft order while fetch was in flight
      if (activeOrderCodeRef.current !== code) return false;

      if (!res.ok || !data) {
        setPollMissCount((n) => n + 1);
        if (isManual) {
          setStatusNote(
            res.status === 404
              ? locale === "vi"
                ? `Đã kiểm tra lúc ${formatTimeShort(new Date())}: Chưa đồng bộ trạng thái đơn ${code} trên máy chủ. Nếu bạn đã chuyển khoản đúng STK & nội dung ${code}, vui lòng đợi thêm hoặc gửi mã đơn để nhận Key ngay.`
                : `Checked at ${formatTimeShort(new Date())}: Order ${code} is not synced on this server instance yet. If you already paid, keep your receipt & Order Code or paste your License Key below.`
              : locale === "vi"
              ? `Máy chủ tạm bận (HTTP ${res.status}). Hệ thống sẽ tự kiểm tra lại sau vài giây.`
              : `Server temporarily busy (HTTP ${res.status}). Retrying automatically.`
          );
        }
        return false;
      }

      setPollMissCount(0);
      const key = data.licenseKey || data.license_key;
      if (data.status === "PAID" && key) {
        setPaidKey(key);
        setPaidExplorerUrl(data.explorerUrl || data.explorer_url || null);
        setStatusNote("");
        await activateLicenseRef.current(key);
        return true;
      }

      if (isManual) {
        setStatusNote(
          locale === "vi"
            ? `Đã kiểm tra lúc ${formatTimeShort(new Date())}: Đơn ${code} đang chờ xác nhận thanh toán. Hệ thống vẫn tự kiểm tra mỗi ${isSolana ? "5" : "4"} giây.`
            : `Checked at ${formatTimeShort(new Date())}: Order ${code} is still pending payment confirmation. Auto-checking every ${isSolana ? "5" : "4"}s.`
        );
      }
      return false;
    },
    [locale]
  );

  async function handleManualCheckStatus() {
    if (!created || paidKey || checkingStatus) return;
    setCheckingStatus(true);
    try {
      await checkOrderStatusOnce(created, true);
    } catch {
      setPollMissCount((n) => n + 1);
      setStatusNote(
        locale === "vi"
          ? "Mất kết nối mạng tạm thời. Vui lòng kiểm tra Wi-Fi/4G rồi bấm kiểm tra lại."
          : "Temporary network error. Please check your connection and try again."
      );
    } finally {
      setCheckingStatus(false);
    }
  }

  async function handleLookupOrder(e?: React.FormEvent, codeOverride?: string) {
    if (e) e.preventDefault();
    const cleaned = (codeOverride ?? lookupCode).trim().toUpperCase();
    if (!/^DF[A-Z0-9]{6,16}$/.test(cleaned)) {
      setLookupMsg({
        ok: false,
        text:
          locale === "vi"
            ? "Mã đơn không hợp lệ (ví dụ: DFVP... hoặc DF...)."
            : "Invalid Order Code format (expected DF...).",
      });
      return;
    }
    setLookupLoading(true);
    setLookupMsg(null);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(cleaned)}`, { cache: "no-store" });
      const data = await safeReadJson<{
        order_code?: string;
        product_id?: string;
        product_name?: string;
        market?: CheckoutMarket;
        currency?: "VND" | "USD" | "USDC";
        amount?: number;
        status?: string;
        license_key?: string | null;
        explorer_url?: string | null;
        error?: string;
      }>(res);
      if (!res.ok || !data) {
        setLookupMsg({
          ok: false,
          text:
            res.status === 404
              ? locale === "vi"
                ? `Không tìm thấy đơn ${cleaned} trên phiên máy chủ hiện tại. Nếu bạn đã thanh toán, vui lòng nhập mã License Key trực tiếp hoặc liên hệ hỗ trợ kèm mã đơn ${cleaned}.`
                : `Order ${cleaned} was not found on this server instance. If you already paid, paste your License Key or contact support with code ${cleaned}.`
              : data?.error || `Lookup failed (HTTP ${res.status})`,
        });
        return;
      }
      if (data.status === "PAID" && data.license_key) {
        const resolvedCode = data.order_code || cleaned;
        setPaidKey(data.license_key);
        setPaidExplorerUrl(data.explorer_url || null);
        if (!created || created.order.order_code !== resolvedCode) {
          const matchedProd = productsData.find((p) => p.id === data.product_id) || productsData[0];
          const resolvedMarket: CheckoutMarket =
            data.market === "GLOBAL" || data.market === "SOLANA_DEVNET" ? data.market : "VN";
          setProductId(matchedProd.id);
          setMarket(resolvedMarket);
          setCreated({
            order: {
              order_code: resolvedCode,
              product_id: matchedProd.id,
              product_name: data.product_name || matchedProd.nameVi,
              market: resolvedMarket,
              currency:
                data.currency || (resolvedMarket === "VN" ? "VND" : resolvedMarket === "GLOBAL" ? "USD" : "USDC"),
              amount: typeof data.amount === "number" ? data.amount : matchedProd.priceVnd,
              status: "PAID",
            },
            vietqr: {
              qrUrl: "",
              bankId: "",
              accountNo: "",
              accountName: "",
              amountVnd: matchedProd.priceVnd,
              memo: resolvedCode,
            },
            global: { gumroadUrl: "", paypalMeUrl: "", amountUsd: matchedProd.priceUsd },
            solana: {
              network: "devnet",
              rpcProvider: "",
              usdcMint: "",
              usdcDecimals: 6,
              recipientWallet: "",
              recipientConfigured: false,
              amountUsdc: matchedProd.priceUsd,
              amountMicroUsdc: "0",
              memo: resolvedCode,
              privacyMemoTag: "",
              reference: "",
              orderToken: null,
              solanaPayUrl: "",
              solanaPayPrivacyUrl: "",
              explorerRecipientUrl: "",
              faucetUsdcUrl: "",
              faucetSolUrl: "",
            },
          });
        }
        const activated = await activateLicenseRef.current(data.license_key);
        const activatedTierLabel = activated.tier
          ? getTierDisplayName(activated.tier, locale)
          : "PRO";
        setLookupMsg({
          ok: true,
          text:
            locale === "vi"
              ? `Đơn ${cleaned} ĐÃ THANH TOÁN! Đã kích hoạt gói ${activatedTierLabel} tự động.`
              : `Order ${cleaned} is PAID! ${activatedTierLabel} has been activated.`,
        });
      } else {
        setLookupMsg({
          ok: false,
          text:
            locale === "vi"
              ? `Đơn ${cleaned} hiện đang ở trạng thái ${data.status || "PENDING"} (chưa nhận được xác nhận thanh toán).`
              : `Order ${cleaned} is currently ${data.status || "PENDING"} (awaiting payment confirmation).`,
        });
      }
    } catch {
      setLookupMsg({
        ok: false,
        text: locale === "vi" ? "Lỗi kết nối khi tra cứu đơn hàng." : "Network error looking up order.",
      });
    } finally {
      setLookupLoading(false);
    }
  }

  // Auto-lookup if user arrives via /checkout?order=DF...
  useEffect(() => {
    if (urlOrderParam && /^DF[A-Z0-9]{6,16}$/.test(urlOrderParam)) {
      handleLookupOrder(undefined, urlOrderParam);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlOrderParam]);

  async function handleInlineKeyActivate(e: React.FormEvent) {
    e.preventDefault();
    if (activatingInlineKey) return;
    setActivatingInlineKey(true);
    setInlineKeyMsg(null);
    const cleaned = inlineKeyInput
      .trim()
      .replace(/^["'`\u201C\u201D\u2018\u2019]+|["'`\u201C\u201D\u2018\u2019]+$/g, "")
      .trim()
      .toUpperCase();
    const res = await activateLicense(cleaned);
    setInlineKeyMsg({ ok: res.ok, text: res.message });
    if (res.ok) {
      setPaidKey(cleaned);
      setInlineKeyInput("");
    }
    setActivatingInlineKey(false);
  }

  async function handleVerifySolanaTx(e: React.FormEvent) {
    e.preventDefault();
    if (!created || verifyingSolana) return;
    const targetOrderCode = created.order.order_code;
    setVerifyingSolana(true);
    setSolanaFeedback(null);
    try {
      const res = await fetch("/api/solana/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderCode: targetOrderCode,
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
      if (activeOrderCodeRef.current !== targetOrderCode) return;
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

  // Poll order status (Casso/PayPal/Gumroad via /api/orders/[code], Solana Pay reference auto-discovery via /api/solana/poll)
  useEffect(() => {
    if (!created || paidKey) return;
    const isSolana = created.order.market === "SOLANA_DEVNET";
    const intervalMs = isSolana ? 5500 : 4000;
    let cancelled = false;
    let inFlight = false;

    const timer = setInterval(async () => {
      if (cancelled || inFlight) return;
      inFlight = true;
      try {
        await checkOrderStatusOnce(created, false);
      } catch {
        if (!cancelled) setPollMissCount((n) => n + 1);
      } finally {
        inFlight = false;
      }
    }, intervalMs);

    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, [created, paidKey, checkOrderStatusOnce]);

  function fallbackCopyExecCommand(text: string): boolean {
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      ta.style.pointerEvents = "none";
      document.body.appendChild(ta);
      ta.select();
      ta.setSelectionRange(0, text.length);
      const ok = document.execCommand("copy");
      ta.remove();
      return Boolean(ok);
    } catch {
      return false;
    }
  }

  async function copyText(label: string, text: string) {
    let copied = false;
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(text);
        copied = true;
      } catch {
        copied = fallbackCopyExecCommand(text);
      }
    } else {
      copied = fallbackCopyExecCommand(text);
    }

    if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
    if (copied) {
      setCopyFailedField("");
      setCopiedField(label);
    } else {
      setCopiedField("");
      setCopyFailedField(label);
    }
    copyTimerRef.current = setTimeout(() => {
      setCopiedField("");
      setCopyFailedField("");
    }, 2200);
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

  const supportSummary = created
    ? `DocForge Order: ${created.order.order_code} | Plan: ${created.order.product_id} | Rail: ${created.order.market} | Amount: ${
        created.order.currency === "VND"
          ? `${created.order.amount.toLocaleString("vi-VN")} VND`
          : `${created.order.amount} ${created.order.currency}`
      }`
    : "";

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-2xl font-extrabold text-slate-900 sm:text-3xl">
            {locale === "vi"
              ? "Thanh toán Tự động 24/7 (VietQR, Global & Solana Devnet)"
              : "Automated 24/7 Checkout (VietQR, Global & Solana Devnet)"}
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            {locale === "vi"
              ? "Xác nhận thanh toán tự động qua Webhook ngân hàng, PayPal/Gumroad hoặc Solana Devnet RPC on-chain -> cấp License Key HMAC-SHA256 tức thì."
              : "Instant automated verification via VietQR Webhook, PayPal/Gumroad, or live Solana Devnet USDC + SPL Memo RPC -> cryptographic HMAC-SHA256 License Key."}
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
        <div className="min-w-0 space-y-4 md:col-span-5">
          <form
            onSubmit={handleCreateOrder}
            className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
          >
            <div>
              <label className="block text-xs font-bold uppercase text-slate-500">
                {locale === "vi" ? "1. Chọn gói sản phẩm" : "1. Select Plan"}
              </label>
              <div className="mt-2 space-y-2">
                {productsData.map((p) => {
                  const pTier = getTierForProductId(p.id);
                  const fileCount = Array.isArray(p.deliverables) ? p.deliverables.length : 0;
                  return (
                    <label
                      key={p.id}
                      className={`flex cursor-pointer items-start justify-between gap-2 rounded-xl border p-3 transition ${
                        productId === p.id
                          ? "border-slate-900 bg-slate-50"
                          : "border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <input
                          type="radio"
                          name="product"
                          className="mt-1"
                          checked={productId === p.id}
                          onChange={() => {
                            if (productId !== p.id) {
                              setProductId(p.id);
                              resetDraftOrder();
                            }
                          }}
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                                pTier === "ALL"
                                  ? "bg-amber-100 text-amber-900"
                                  : pTier === "KIT"
                                  ? "bg-indigo-100 text-indigo-800"
                                  : "bg-emerald-100 text-emerald-800"
                              }`}
                            >
                              {pTier}
                            </span>
                            <span className="text-[10px] font-semibold text-slate-500">
                              {fileCount} {locale === "vi" ? "file tải ngay" : "files"}
                            </span>
                          </div>
                          <p className="mt-0.5 text-sm font-bold text-slate-900">
                            {locale === "vi" ? p.nameVi : p.nameEn}
                          </p>
                          <p className="text-xs font-semibold text-slate-700">
                            {market === "VN"
                              ? `${p.priceVnd.toLocaleString("vi-VN")} VNĐ`
                              : market === "SOLANA_DEVNET"
                              ? `${p.priceUsd.toFixed(2)} USDC (Solana Devnet)`
                              : `$${p.priceUsd.toFixed(2)} USD`}
                          </p>
                          <p className="mt-0.5 text-[11px] leading-snug text-slate-500">
                            {locale === "vi" ? p.shortVi : p.shortEn}
                          </p>
                        </div>
                      </div>
                    </label>
                  );
                })}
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
                    if (market !== "VN") {
                      setMarket("VN");
                      resetDraftOrder();
                    }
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
                    if (market !== "GLOBAL") {
                      setMarket("GLOBAL");
                      resetDraftOrder();
                    }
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
                    if (market !== "SOLANA_DEVNET") {
                      setMarket("SOLANA_DEVNET");
                      resetDraftOrder();
                    }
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

            {error && <p className="rounded-lg bg-rose-50 p-2.5 text-xs font-medium text-rose-700">{error}</p>}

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
                ? locale === "vi"
                  ? "Đang tạo đơn thanh toán..."
                  : "Creating checkout order..."
                : market === "VN"
                ? locale === "vi"
                  ? `Tạo mã VietQR (${selectedProduct.priceVnd.toLocaleString("vi-VN")} VNĐ)`
                  : `Generate VietQR (${selectedProduct.priceVnd.toLocaleString("vi-VN")} VND)`
                : market === "SOLANA_DEVNET"
                ? locale === "vi"
                  ? `Tạo đơn Solana Devnet (${selectedProduct.priceUsd.toFixed(2)} USDC)`
                  : `Create Solana Devnet Order (${selectedProduct.priceUsd.toFixed(2)} USDC)`
                : locale === "vi"
                ? `Tạo đơn Quốc tế ($${selectedProduct.priceUsd.toFixed(2)} USD)`
                : `Create Global Order ($${selectedProduct.priceUsd.toFixed(2)} USD)`}
            </button>
          </form>

          {/* Order Lookup / Recovery Box */}
          <form
            onSubmit={handleLookupOrder}
            className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm space-y-2.5"
          >
            <div className="flex items-center gap-1.5 text-xs font-bold text-slate-700">
              <Search className="h-3.5 w-3.5 text-slate-500" />
              {locale === "vi"
                ? "Đã tạo đơn trước đó? Tra cứu trạng thái & nhận lại Key"
                : "Already created an order? Check status & recover Key"}
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={lookupCode}
                onChange={(e) => setLookupCode(e.target.value)}
                placeholder="DFVP..."
                className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-1.5 font-mono text-xs uppercase focus:border-slate-900 focus:outline-none"
              />
              <button
                type="submit"
                disabled={lookupLoading}
                className="rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {lookupLoading ? "..." : locale === "vi" ? "Tra cứu" : "Lookup"}
              </button>
            </div>
            {lookupMsg && (
              <p
                className={`rounded-lg px-2.5 py-2 text-[11px] font-medium ${
                  lookupMsg.ok
                    ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                    : "border border-amber-200 bg-amber-50 text-amber-900"
                }`}
              >
                {lookupMsg.text}
              </p>
            )}
          </form>
        </div>

        {/* Right: Payment Box & Live Fulfillment */}
        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm md:col-span-7">
          {!created ? (
            <div className="flex h-full flex-col items-center justify-center py-8 text-center text-slate-500">
              <ShieldCheck className="h-12 w-12 text-slate-300" />
              <p className="mt-3 text-sm font-semibold text-slate-700">
                {locale === "vi" ? "Sẵn sàng tạo đơn tự động" : "Ready to generate checkout"}
              </p>
              <p className="mt-1 max-w-sm text-xs">
                {locale === "vi"
                  ? "Chọn VietQR (VNĐ), Global (PayPal / USD) hoặc Solana Devnet USDC -> đơn hàng được lưu tự động để bạn chuyển sang app ngân hàng mà không mất trang."
                  : "Choose VietQR (VND), Global (PayPal / USD), or Solana Devnet USDC -> your active order is auto-saved so switching payment apps never loses checkout state."}
              </p>
            </div>
          ) : paidKey ? (
            (() => {
              const keyTierMatch = paidKey.match(/^DFPRO-(PRO|KIT|ALL)-/);
              const unlockedTier: PlanTier =
                (keyTierMatch?.[1] as PlanTier | undefined) ||
                getTierForProductId(created.order.product_id);
              const unlockedEnt = getTierEntitlements(unlockedTier);
              const tierLabel = getTierDisplayName(unlockedTier, locale);
              return (
            <div className="space-y-4">
              <div className="flex items-center gap-2 text-emerald-700">
                <CheckCircle2 className="h-7 w-7 shrink-0" />
                <h2 className="text-xl font-extrabold">
                  {locale === "vi" ? "Thanh toán đã xác nhận!" : "Payment Confirmed!"}
                </h2>
              </div>
              <p className="text-sm text-slate-600">
                {locale === "vi"
                  ? `Hệ thống đã tự động kích hoạt gói ${tierLabel} (${unlockedEnt.deliverableCount} file tải ngay + quyền lợi công cụ tầng ${unlockedTier}). Lưu lại mã Key dưới đây để dùng trên máy khác hoặc qua AI/MCP:`
                  : `${tierLabel} has been automatically activated (${unlockedEnt.deliverableCount} instant downloads + ${unlockedTier}-tier tool capabilities unlocked). Save your cryptographic HMAC-SHA256 License Key below:`}
              </p>
              <div className="rounded-xl border border-emerald-300 bg-emerald-50 p-4">
                <p className="text-xs font-semibold uppercase text-emerald-800">
                  License Key ({unlockedTier})
                </p>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <code className="break-all font-mono text-sm font-bold text-emerald-950">{paidKey}</code>
                  <button
                    type="button"
                    onClick={() => copyText("key", paidKey)}
                    className="shrink-0 rounded-lg bg-emerald-700 px-2.5 py-1.5 text-xs font-semibold text-white"
                  >
                    {copiedField === "key" ? (locale === "vi" ? "Đã copy!" : "Copied!") : "Copy"}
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
                  {locale === "vi"
                    ? `Tải ${unlockedEnt.deliverableCount} tài nguyên (${unlockedTier}) ->`
                    : `Download ${unlockedEnt.deliverableCount} Files (${unlockedTier}) ->`}
                </Link>
                <Link
                  href="/#tools"
                  className="rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50"
                >
                  {locale === "vi" ? `Mở 4 công cụ (${unlockedTier})` : `Open 4 Tools (${unlockedTier})`}
                </Link>
                <button
                  type="button"
                  onClick={resetDraftOrder}
                  className="rounded-xl border border-slate-200 px-3 py-2.5 text-xs font-semibold text-slate-500 hover:bg-slate-50"
                >
                  {locale === "vi" ? "Tạo đơn mới" : "New Order"}
                </button>
              </div>
            </div>
              );
            })()
          ) : created.order.market === "SOLANA_DEVNET" ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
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
                <div className="flex flex-wrap gap-1.5">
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

              <div className="grid items-center gap-4 sm:grid-cols-12">
                <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-3 sm:col-span-5">
                  <SolanaPayQr uri={activeSolanaPayUri} size={184} />
                  <p className="mt-2 text-center text-[11px] font-semibold text-slate-600">
                    Solana Pay Devnet QR (Local PNG)
                  </p>
                </div>

                <div className="min-w-0 space-y-2 rounded-xl border border-slate-200 p-3 text-xs sm:col-span-7">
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
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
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
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="block text-xs font-bold text-slate-800">
                    {locale === "vi"
                      ? "Xác thực trực tiếp chữ ký giao dịch Solana Devnet (6 cổng kiểm tra on-chain):"
                      : "Verify Real Solana Devnet Tx Signature (6 On-Chain Security Gates):"}
                  </label>
                  <button
                    type="button"
                    onClick={handleManualCheckStatus}
                    disabled={checkingStatus}
                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                  >
                    {checkingStatus ? "Checking..." : "Poll Reference Now"}
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    type="text"
                    required
                    value={solanaSig}
                    onChange={(e) => setSolanaSig(e.target.value)}
                    placeholder="Paste 64-byte Base58 Solana Devnet transaction signature..."
                    className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs focus:border-slate-900 focus:outline-none"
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

                {statusNote && (
                  <p className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] text-slate-600">
                    {statusNote}
                  </p>
                )}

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
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase text-slate-500">
                  {locale === "vi" ? "Mã đơn:" : "Order:"}{" "}
                  <strong className="font-mono text-slate-900">{created.order.order_code}</strong>
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                  <RefreshCw className="h-3 w-3 animate-spin" />
                  {locale === "vi" ? "Đang chờ chuyển khoản..." : "Awaiting bank transfer..."}
                </span>
              </div>

              <VietQrCard
                qrUrl={created.vietqr.qrUrl}
                emvQrPayload={created.vietqr.emvQrPayload}
                configured={created.vietqr.configured !== false}
                bankId={created.vietqr.bankId}
                accountNo={created.vietqr.accountNo}
                memo={created.vietqr.memo}
                locale={locale}
              />

              {created.vietqr.configured !== false && (
              <>
              <div className="space-y-2 rounded-xl border border-slate-200 p-3.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-slate-500">
                    {locale === "vi" ? "Ngân hàng / STK:" : "Bank / Account No:"}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText("acc", created.vietqr.accountNo)}
                    className="inline-flex items-center gap-1.5 rounded-md bg-slate-100 px-2 py-0.5 font-mono font-bold text-slate-900 hover:bg-slate-200"
                  >
                    {created.vietqr.bankId} — {created.vietqr.accountNo}
                    <Copy className="h-3 w-3 text-slate-500" />
                    {copiedField === "acc" && (
                      <span className="text-[10px] text-emerald-700">
                        {locale === "vi" ? "Đã copy" : "Copied"}
                      </span>
                    )}
                    {copyFailedField === "acc" && (
                      <span className="text-[10px] text-amber-700">
                        {locale === "vi" ? "Copy tay" : "Copy manually"}
                      </span>
                    )}
                  </button>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-slate-500">
                    {locale === "vi" ? "Chủ tài khoản:" : "Account Holder:"}
                  </span>
                  <span className="font-semibold text-slate-900">{created.vietqr.accountName}</span>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-slate-500">
                    {locale === "vi" ? "Số tiền chính xác:" : "Exact Amount:"}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText("amount", String(created.vietqr.amountVnd))}
                    className="inline-flex items-center gap-1.5 rounded-md bg-emerald-50 px-2 py-0.5 font-bold text-emerald-800 hover:bg-emerald-100"
                    title={locale === "vi" ? "Copy số tiền nguyên" : "Copy exact amount"}
                  >
                    {created.vietqr.amountVnd.toLocaleString("vi-VN")} VNĐ
                    <Copy className="h-3 w-3 text-emerald-600" />
                    {copiedField === "amount" && (
                      <span className="text-[10px] text-emerald-700">
                        {locale === "vi" ? "Đã copy" : "Copied"}
                      </span>
                    )}
                    {copyFailedField === "amount" && (
                      <span className="text-[10px] text-amber-700">
                        {locale === "vi" ? "Copy tay" : "Copy manually"}
                      </span>
                    )}
                  </button>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2">
                  <span className="font-semibold text-slate-700">
                    {locale === "vi" ? "Nội dung CK bắt buộc:" : "Required Transfer Memo:"}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText("memo", created.vietqr.memo)}
                    className="inline-flex items-center gap-1.5 rounded-md bg-indigo-50 px-2.5 py-1 font-mono font-bold text-indigo-800 hover:bg-indigo-100"
                  >
                    {created.vietqr.memo}
                    <Copy className="h-3 w-3" />
                    {copiedField === "memo" && (
                      <span className="text-[10px] text-emerald-700">
                        {locale === "vi" ? "Đã copy!" : "Copied!"}
                      </span>
                    )}
                    {copyFailedField === "memo" && (
                      <span className="text-[10px] text-amber-700">
                        {locale === "vi" ? "Copy tay" : "Copy manually"}
                      </span>
                    )}
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleManualCheckStatus}
                  disabled={checkingStatus}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${checkingStatus ? "animate-spin" : ""}`} />
                  {checkingStatus
                    ? locale === "vi"
                      ? "Đang kiểm tra trạng thái..."
                      : "Checking payment status..."
                    : locale === "vi"
                    ? "Tôi đã chuyển khoản — Kiểm tra ngay"
                    : "I've Paid — Check Status Now"}
                </button>
                <button
                  type="button"
                  onClick={() => copyText("receipt", supportSummary)}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Copy className="h-3.5 w-3.5" />
                  {copiedField === "receipt"
                    ? locale === "vi"
                      ? "Đã copy đơn!"
                      : "Copied!"
                    : locale === "vi"
                    ? "Copy mã đơn"
                    : "Copy Receipt"}
                </button>
              </div>

              {statusNote && (
                <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                  {statusNote}
                </p>
              )}

              {pollMissCount >= 6 && (
                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900 space-y-1.5">
                  <p className="font-bold">
                    {locale === "vi"
                      ? "Chưa thấy tín hiệu tự động? Đừng lo, tiền của bạn hoàn toàn an toàn!"
                      : "Auto-sync taking longer than usual? Your payment is safe."}
                  </p>
                  <p className="text-[11px] leading-relaxed">
                    {locale === "vi"
                      ? `Đảm bảo bạn đã chuyển đúng ${created.vietqr.amountVnd.toLocaleString("vi-VN")} VNĐ kèm nội dung ${created.vietqr.memo}. Nếu đã nhận mã Key từ hỗ trợ/email, bạn có thể nhập ngay bên dưới để mở khóa gói ${getTierForProductId(created.order.product_id)} lập tức.`
                      : `Ensure you transferred ${created.vietqr.amountVnd.toLocaleString("vi-VN")} VND with exact memo ${created.vietqr.memo}. Once confirmed, paste your License Key below to unlock ${getTierForProductId(created.order.product_id)} immediately.`}
                  </p>
                </div>
              )}

              <p className="text-[11px] leading-relaxed text-slate-500">
                {locale === "vi"
                  ? `Mẹo trên điện thoại: Bấm 'Tải ảnh QR (.png)' -> mở App ngân hàng -> Chọn ảnh QR từ thư viện. Không sửa nội dung chuyển khoản để mở khóa gói ${getTierForProductId(created.order.product_id)} tự động trong 3–10 giây.`
                  : `Mobile tip: Tap 'Save QR (.png)' -> open your banking app -> Scan QR from photo gallery. Keep the exact transfer memo so ${getTierForProductId(created.order.product_id)} unlocks automatically in 3–10 seconds.`}
              </p>
              </>
              )}

              {/* Inline direct License Key activation shortcut */}
              <form
                onSubmit={handleInlineKeyActivate}
                className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2"
              >
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
                  <KeyRound className="h-3.5 w-3.5 text-slate-500" />
                  {locale === "vi"
                    ? "Đã nhận được License Key? Kích hoạt trực tiếp tại đây:"
                    : "Already received your License Key? Activate directly here:"}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={inlineKeyInput}
                    onChange={(e) => setInlineKeyInput(e.target.value)}
                    placeholder={`DFPRO-${getTierForProductId(created.order.product_id)}-XXXXXX-XXXXXXXX`}
                    className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs uppercase focus:border-slate-900 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={activatingInlineKey}
                    className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                  >
                    {activatingInlineKey ? "..." : locale === "vi" ? "Kích hoạt" : "Activate"}
                  </button>
                </div>
                {inlineKeyMsg && (
                  <p
                    className={`text-[11px] font-medium ${
                      inlineKeyMsg.ok ? "text-emerald-700" : "text-rose-700"
                    }`}
                  >
                    {inlineKeyMsg.text}
                  </p>
                )}
              </form>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase text-slate-500">
                  Order: <strong className="font-mono text-slate-900">{created.order.order_code}</strong>
                </span>
                <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                  <RefreshCw className="h-3 w-3 animate-spin" />
                  {locale === "vi" ? "Đang chờ thanh toán Quốc tế..." : "Awaiting Global Payment..."}
                </span>
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm space-y-2">
                <p className="font-bold text-slate-900">
                  {locale === "vi" ? "Số tiền:" : "Amount:"} ${created.global.amountUsd.toFixed(2)} USD
                </p>
                <p className="text-xs text-slate-600">
                  {created.global.gumroadUrl
                    ? locale === "vi"
                      ? "Thanh toán bằng Visa/Mastercard, Apple Pay hoặc PayPal qua Gumroad để nhận License Key tự động."
                      : "Pay securely via Visa, Mastercard, Apple Pay, or PayPal on Gumroad for instant automated License Key delivery."
                    : locale === "vi"
                    ? `Thanh toán an toàn qua PayPal bên dưới và dán chính xác Mã đơn (Order Code) vào phần ghi chú (Note) của PayPal để kích hoạt gói ${getTierForProductId(created.order.product_id)} nhanh chóng.`
                    : `Pay securely via PayPal below and paste your exact Order Code in the PayPal note so your ${getTierForProductId(created.order.product_id)} License Key is activated cleanly.`}
                </p>
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs">
                  <span className="text-slate-500">
                    {locale === "vi" ? "Ghi chú PayPal bắt buộc (Note):" : "Required PayPal Note / Memo:"}
                  </span>
                  <button
                    type="button"
                    onClick={() => copyText("memo", created.order.order_code)}
                    className="inline-flex items-center gap-1.5 rounded bg-indigo-50 px-2 py-0.5 font-mono font-bold text-indigo-700 hover:bg-indigo-100"
                  >
                    {created.order.order_code}
                    <Copy className="h-3 w-3" />
                    {copiedField === "memo" && (
                      <span className="text-[10px] text-emerald-700">
                        {locale === "vi" ? "Đã copy!" : "Copied!"}
                      </span>
                    )}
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
                      ? "border border-slate-300 bg-white py-2.5 text-xs text-slate-800 hover:bg-slate-50"
                      : "bg-[#0070BA] text-white hover:bg-[#005EA6]"
                  }`}
                >
                  Pay ${created.global.amountUsd.toFixed(2)} USD via PayPal (Note: {created.order.order_code})
                  <ExternalLink className="h-4 w-4" />
                </a>
              )}

              {!created.global.gumroadUrl && !created.global.paypalMeUrl && (
                <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  {locale === "vi"
                    ? "Cổng thanh toán quốc tế đang tạm cấu hình. Vui lòng dùng VietQR hoặc Solana Devnet USDC."
                    : "Global payment method is temporarily being configured. Please use VietQR or Solana Devnet USDC."}
                </p>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleManualCheckStatus}
                  disabled={checkingStatus}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${checkingStatus ? "animate-spin" : ""}`} />
                  {checkingStatus
                    ? locale === "vi"
                      ? "Đang kiểm tra..."
                      : "Checking status..."
                    : locale === "vi"
                    ? "Tôi đã thanh toán — Kiểm tra ngay"
                    : "I've Paid — Check Status Now"}
                </button>
                <button
                  type="button"
                  onClick={() => copyText("receipt", supportSummary)}
                  className="inline-flex items-center gap-1 rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Copy className="h-3.5 w-3.5" />
                  {copiedField === "receipt" ? "Copied!" : "Copy Receipt"}
                </button>
              </div>

              {!created.global.gumroadUrl && created.global.paypalMeUrl && (
                <p className="rounded-lg border border-sky-200 bg-sky-50 px-3 py-2 text-[11px] leading-relaxed text-sky-900">
                  {locale === "vi"
                    ? `Lưu ý PayPal.me: Luôn dán mã ${created.order.order_code} vào ô Note của PayPal và giữ lại mã đơn (bấm Copy Receipt) để nhận License Key qua email/kích hoạt ngay khi giao dịch được xác nhận.`
                    : `PayPal.me note: Always paste ${created.order.order_code} in the PayPal note field and keep your receipt (Copy Receipt) — your License Key will unlock automatically once confirmed or can be pasted below.`}
                </p>
              )}

              {statusNote && (
                <p className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-700">
                  {statusNote}
                </p>
              )}

              {/* Inline direct License Key activation shortcut */}
              <form
                onSubmit={handleInlineKeyActivate}
                className="rounded-xl border border-slate-200 bg-slate-50 p-3 space-y-2"
              >
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-700">
                  <KeyRound className="h-3.5 w-3.5 text-slate-500" />
                  {locale === "vi"
                    ? "Đã nhận được License Key? Nhập tại đây để mở khóa ngay:"
                    : "Received your License Key? Activate immediately here:"}
                </div>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={inlineKeyInput}
                    onChange={(e) => setInlineKeyInput(e.target.value)}
                    placeholder={`DFPRO-${getTierForProductId(created.order.product_id)}-XXXXXX-XXXXXXXX`}
                    className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 font-mono text-xs uppercase focus:border-slate-900 focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={activatingInlineKey}
                    className="rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-50"
                  >
                    {activatingInlineKey ? "..." : locale === "vi" ? "Kích hoạt" : "Activate"}
                  </button>
                </div>
                {inlineKeyMsg && (
                  <p
                    className={`text-[11px] font-medium ${
                      inlineKeyMsg.ok ? "text-emerald-700" : "text-rose-700"
                    }`}
                  >
                    {inlineKeyMsg.text}
                  </p>
                )}
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense
      fallback={<div className="mx-auto max-w-5xl px-4 py-12 text-sm text-slate-500">Loading checkout...</div>}
    >
      <CheckoutContent />
    </Suspense>
  );
}
