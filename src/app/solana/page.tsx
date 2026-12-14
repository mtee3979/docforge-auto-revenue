"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  Bot,
  CheckCircle2,
  Coins,
  Copy,
  ExternalLink,
  Lock,
  Play,
  RefreshCw,
  Search,
  ShieldCheck,
  Terminal,
  XCircle,
} from "lucide-react";
import { useApp } from "../components/LanguageProvider";
import { SolanaPayQr } from "../components/SolanaPayQr";
import productsData from "../../../data/products.json";

interface DevnetHealth {
  ok: boolean;
  network: string;
  rpcProvider: string;
  slot: number;
  usdcMint: string;
  usdcDecimals: number;
  usdcSupplyFormatted: string;
  recipientWallet: string;
  recipientConfigured: boolean;
  explorerMintUrl: string;
  explorerRecipientUrl: string;
  recentMintSignatures: Array<{
    signature: string;
    slot: number;
    blockTime: number | null;
    confirmationStatus: string | null;
    err: unknown;
    explorerUrl: string;
  }>;
  checkedAt: string;
  error?: string;
}

interface InspectReport {
  found: boolean;
  signature: string;
  slot: number | null;
  blockTimeIso: string | null;
  confirmationStatus: string | null;
  executionSuccess: boolean;
  feeLamports: number | null;
  payer: string | null;
  accountCount: number;
  memos: string[];
  tokenDeltas: Array<{
    owner: string;
    mint: string;
    decimals: number;
    deltaAmount: string;
    formattedDelta: string;
    isDevnetUsdc: boolean;
  }>;
  explorerUrl: string;
}

interface QuickOrderState {
  orderCode: string;
  productId: string;
  amountUsdc: number;
  amountMicroUsdc: string;
  recipientWallet: string;
  usdcMint: string;
  memo: string;
  privacyMemoTag: string;
  reference: string;
  orderToken: string | null;
  solanaPayUrl: string;
  solanaPayPrivacyUrl: string;
  faucetUsdcUrl: string;
  faucetSolUrl: string;
}

interface VerifyFeedback {
  ok: boolean;
  reasonCode?: string;
  message: string;
  licenseKey?: string;
  explorerUrl?: string;
  checks?: {
    finalityOk: boolean;
    executionOk: boolean;
    mintAndRecipientOk: boolean;
    amountSufficient: boolean;
    memoMatched: boolean;
    freshnessOk: boolean;
  };
}

const MCP_PRESETS: Array<{ id: string; label: string; payload: Record<string, unknown> }> = [
  {
    id: "init",
    label: "1. initialize",
    payload: {
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-03-26",
        clientInfo: { name: "superteam-demo-agent", version: "1.0.0" },
        capabilities: {},
      },
    },
  },
  {
    id: "list",
    label: "2. tools/list (7 tools)",
    payload: {
      jsonrpc: "2.0",
      id: 2,
      method: "tools/list",
    },
  },
  {
    id: "health",
    label: "3. solana_devnet_health",
    payload: {
      jsonrpc: "2.0",
      id: 3,
      method: "tools/call",
      params: { name: "solana_devnet_health", arguments: {} },
    },
  },
  {
    id: "order",
    label: "4. create_solana_checkout_order",
    payload: {
      jsonrpc: "2.0",
      id: 4,
      method: "tools/call",
      params: {
        name: "create_solana_checkout_order",
        arguments: { productId: "pro-pass", privacyMemoMode: true },
      },
    },
  },
  {
    id: "ats",
    label: "5. score_resume_ats",
    payload: {
      jsonrpc: "2.0",
      id: 5,
      method: "tools/call",
      params: {
        name: "score_resume_ats",
        arguments: {
          cvText:
            "Built Solana Devnet USDC payment verifier and TypeScript Next.js MCP server reducing verification latency by 60%. Contact: minh@iuh.edu.vn, +84912345678.",
          jdText: "Looking for TypeScript Next.js Solana Devnet MCP API engineer with security testing experience",
        },
      },
    },
  },
  {
    id: "csv",
    label: "6. clean_csv_owasp",
    payload: {
      jsonrpc: "2.0",
      id: 6,
      method: "tools/call",
      params: {
        name: "clean_csv_owasp",
        arguments: {
          csvText:
            "Name,Email,Phone,Note\nnguyen van a,A@GMIAL.COM,+84 912 345 678,=CMD|' /C calc'!A0\nnguyen van a,a@gmail.com,0912345678,=CMD|' /C calc'!A0",
        },
      },
    },
  },
  {
    id: "resource",
    label: "7. resources/read (solana/config)",
    payload: {
      jsonrpc: "2.0",
      id: 7,
      method: "resources/read",
      params: { uri: "docforge://solana/config" },
    },
  },
];

const safeReadJson = async <T = Record<string, unknown>>(res: Response): Promise<T | null> => {
  try {
    const text = await res.text();
    if (!text.trim()) return null;
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
};

export default function SolanaPaySolPage() {
  const { locale, activateLicense } = useApp();

  // Panel 1: Live Devnet RPC Health
  const [health, setHealth] = useState<DevnetHealth | null>(null);
  const [healthLoading, setHealthLoading] = useState(true);

  // Panel 2: Quick Order + 6-Gate Verifier
  const [productId, setProductId] = useState("pro-pass");
  const [creatingOrder, setCreatingOrder] = useState(false);
  const [order, setOrder] = useState<QuickOrderState | null>(null);
  const [privacyMemo, setPrivacyMemo] = useState(false);
  const [verifySig, setVerifySig] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState<VerifyFeedback | null>(null);
  const [pollingRef, setPollingRef] = useState(false);
  const [pollStatus, setPollStatus] = useState<{ checked: number; lastReason: string | null } | null>(null);
  const [copied, setCopied] = useState("");
  const activateLicenseRef = useRef(activateLicense);
  activateLicenseRef.current = activateLicense;
  const activeOrderCodeRef = useRef<string>("");
  activeOrderCodeRef.current = order?.orderCode || "";
  const pollInFlightRef = useRef(false);

  // Panel 3: Read-only Devnet Inspector
  const [inspectSig, setInspectSig] = useState("");
  const [inspecting, setInspecting] = useState(false);
  const [inspectError, setInspectError] = useState("");
  const [inspectReport, setInspectReport] = useState<InspectReport | null>(null);

  // Panel 4: Live MCP JSON-RPC 2.0 Playground
  const [mcpBody, setMcpBody] = useState(() => JSON.stringify(MCP_PRESETS[1].payload, null, 2));
  const [mcpLoading, setMcpLoading] = useState(false);
  const [mcpOutput, setMcpOutput] = useState("");
  const [mcpStatus, setMcpStatus] = useState<number | null>(null);

  const loadHealth = useCallback(async () => {
    setHealthLoading(true);
    try {
      const res = await fetch("/api/solana/health", { cache: "no-store" });
      const raw = await safeReadJson<Partial<DevnetHealth>>(res);
      if (!raw) {
        throw new Error(`Devnet health endpoint returned HTTP ${res.status} (non-JSON response)`);
      }
      setHealth({
        ok: Boolean(raw.ok),
        network: typeof raw.network === "string" ? raw.network : "devnet",
        rpcProvider: typeof raw.rpcProvider === "string" ? raw.rpcProvider : "Solana Devnet RPC",
        slot: typeof raw.slot === "number" && Number.isFinite(raw.slot) ? raw.slot : 0,
        usdcMint:
          typeof raw.usdcMint === "string" && raw.usdcMint
            ? raw.usdcMint
            : "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU",
        usdcDecimals: typeof raw.usdcDecimals === "number" ? raw.usdcDecimals : 6,
        usdcSupplyFormatted: typeof raw.usdcSupplyFormatted === "string" ? raw.usdcSupplyFormatted : "—",
        recipientWallet: typeof raw.recipientWallet === "string" ? raw.recipientWallet : "—",
        recipientConfigured: Boolean(raw.recipientConfigured),
        explorerMintUrl: typeof raw.explorerMintUrl === "string" ? raw.explorerMintUrl : "",
        explorerRecipientUrl: typeof raw.explorerRecipientUrl === "string" ? raw.explorerRecipientUrl : "",
        recentMintSignatures: Array.isArray(raw.recentMintSignatures) ? raw.recentMintSignatures : [],
        checkedAt: typeof raw.checkedAt === "string" ? raw.checkedAt : new Date().toISOString(),
        error: typeof raw.error === "string" ? raw.error : undefined,
      });
    } catch (err) {
      setHealth({
        ok: false,
        network: "devnet",
        rpcProvider: "Unavailable",
        slot: 0,
        usdcMint: "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU",
        usdcDecimals: 6,
        usdcSupplyFormatted: "—",
        recipientWallet: "—",
        recipientConfigured: false,
        explorerMintUrl: "",
        explorerRecipientUrl: "",
        recentMintSignatures: [],
        checkedAt: new Date().toISOString(),
        error: err instanceof Error ? err.message : "Could not reach /api/solana/health",
      });
    } finally {
      setHealthLoading(false);
    }
  }, []);

  useEffect(() => {
    loadHealth();
  }, [loadHealth]);

  function copyValue(label: string, text: string) {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopied(label);
    setTimeout(() => setCopied(""), 1600);
  }

  async function handleCreateQuickOrder() {
    setCreatingOrder(true);
    setVerifyResult(null);
    setVerifySig("");
    setPollStatus(null);
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId,
          market: "SOLANA_DEVNET",
          utmSource: "solana-hub",
        }),
      });
      const data = await safeReadJson<{
        error?: string;
        order?: { order_code: string; product_id: string };
        solana?: {
          amountUsdc: number;
          amountMicroUsdc: string;
          recipientWallet: string;
          usdcMint: string;
          memo: string;
          privacyMemoTag: string;
          reference: string;
          orderToken?: string | null;
          solanaPayUrl: string;
          solanaPayPrivacyUrl: string;
          faucetUsdcUrl: string;
          faucetSolUrl: string;
        };
      }>(res);
      if (!res.ok || !data?.order || !data?.solana) {
        throw new Error(data?.error || `Order creation failed (HTTP ${res.status})`);
      }
      setOrder({
        orderCode: data.order.order_code,
        productId: data.order.product_id,
        amountUsdc: data.solana.amountUsdc,
        amountMicroUsdc: data.solana.amountMicroUsdc,
        recipientWallet: data.solana.recipientWallet,
        usdcMint: data.solana.usdcMint,
        memo: data.solana.memo,
        privacyMemoTag: data.solana.privacyMemoTag,
        reference: data.solana.reference,
        orderToken: typeof data.solana.orderToken === "string" ? data.solana.orderToken : null,
        solanaPayUrl: data.solana.solanaPayUrl,
        solanaPayPrivacyUrl: data.solana.solanaPayPrivacyUrl,
        faucetUsdcUrl: data.solana.faucetUsdcUrl,
        faucetSolUrl: data.solana.faucetSolUrl,
      });
    } catch (err) {
      setVerifyResult({
        ok: false,
        message: err instanceof Error ? err.message : "Could not create Devnet order",
      });
    } finally {
      setCreatingOrder(false);
    }
  }

  const pollOrderReference = useCallback(async (orderCode: string, orderToken?: string | null) => {
    if (pollInFlightRef.current) return;
    pollInFlightRef.current = true;
    setPollingRef(true);
    try {
      const res = await fetch(`/api/solana/poll?orderCode=${encodeURIComponent(orderCode)}`, {
        cache: "no-store",
        headers: orderToken ? { "x-order-token": orderToken } : undefined,
      });
      const data = await safeReadJson<{
        status?: string;
        licenseKey?: string;
        tier?: string;
        explorerUrl?: string;
        checks?: VerifyFeedback["checks"];
        checkedSignatures?: number;
        lastReason?: string | null;
      }>(res);
      if (!data || activeOrderCodeRef.current !== orderCode) return;
      if (data.status === "PAID" && data.licenseKey) {
        setVerifyResult({
          ok: true,
          reasonCode: "VERIFIED",
          message: `Auto-discovered via Ed25519 reference! Issued HMAC-SHA256 License Key (${data.tier}).`,
          licenseKey: data.licenseKey,
          explorerUrl: data.explorerUrl,
          checks: data.checks,
        });
        await activateLicenseRef.current(data.licenseKey);
      } else if (typeof data.checkedSignatures === "number") {
        setPollStatus({
          checked: data.checkedSignatures,
          lastReason: data.lastReason || null,
        });
      }
    } catch {
      // Retry silently on next poll cycle
    } finally {
      pollInFlightRef.current = false;
      setPollingRef(false);
    }
  }, []);

  useEffect(() => {
    if (!order || verifyResult?.ok) return;
    const code = order.orderCode;
    const token = order.orderToken;
    const timer = setInterval(() => {
      pollOrderReference(code, token);
    }, 6000);
    return () => clearInterval(timer);
  }, [order, verifyResult?.ok, pollOrderReference]);

  async function runVerify(sigOverride?: string) {
    if (!order) return;
    const targetOrderCode = order.orderCode;
    const targetSig = (sigOverride ?? verifySig).trim();
    if (!targetSig) return;
    setVerifySig(targetSig);
    setVerifying(true);
    setVerifyResult(null);
    try {
      const res = await fetch("/api/solana/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderCode: targetOrderCode,
          signature: targetSig,
          ...(order.orderToken ? { orderToken: order.orderToken } : {}),
        }),
      });
      const data = await safeReadJson<{
        verified?: boolean;
        licenseKey?: string;
        tier?: string;
        explorerUrl?: string;
        reasonCode?: string;
        error?: string;
        checks?: VerifyFeedback["checks"];
        verification?: { explorerUrl?: string };
      }>(res);
      if (activeOrderCodeRef.current !== targetOrderCode) return;
      if (!data) {
        setVerifyResult({
          ok: false,
          reasonCode: `HTTP_${res.status}`,
          message: `Verification endpoint returned HTTP ${res.status} (non-JSON response). Please retry.`,
        });
        return;
      }
      if (res.ok && data.verified && data.licenseKey) {
        setVerifyResult({
          ok: true,
          reasonCode: "VERIFIED",
          message: `Verified on-chain! Issued HMAC-SHA256 License Key (${data.tier}).`,
          licenseKey: data.licenseKey,
          explorerUrl: data.explorerUrl,
          checks: data.checks,
        });
        await activateLicense(data.licenseKey);
      } else {
        setVerifyResult({
          ok: false,
          reasonCode: data.reasonCode,
          message: data.error || "Verification rejected by on-chain gates.",
          explorerUrl: data.verification?.explorerUrl || data.explorerUrl,
          checks: data.checks,
        });
      }
    } catch {
      if (activeOrderCodeRef.current !== targetOrderCode) return;
      setVerifyResult({ ok: false, message: "Network error calling /api/solana/verify" });
    } finally {
      setVerifying(false);
    }
  }

  async function runInspect(sigOverride?: string) {
    const targetSig = (sigOverride ?? inspectSig).trim();
    if (!targetSig) return;
    setInspectSig(targetSig);
    setInspecting(true);
    setInspectError("");
    setInspectReport(null);
    try {
      const res = await fetch("/api/solana/inspect", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ signature: targetSig }),
      });
      const data = await safeReadJson<InspectReport & { error?: string }>(res);
      if (!res.ok || !data) {
        throw new Error(data?.error || `Devnet tx inspection failed (HTTP ${res.status}). Please retry.`);
      }
      setInspectReport(data);
    } catch (err) {
      setInspectError(err instanceof Error ? err.message : "Failed to inspect tx");
    } finally {
      setInspecting(false);
    }
  }

  async function runMcpRequest(payloadStrOverride?: string) {
    const raw = payloadStrOverride ?? mcpBody;
    setMcpLoading(true);
    setMcpStatus(null);
    try {
      const res = await fetch("/api/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: raw,
      });
      setMcpStatus(res.status);
      const text = await res.text();
      try {
        setMcpOutput(JSON.stringify(JSON.parse(text), null, 2));
      } catch {
        setMcpOutput(text);
      }
    } catch (err) {
      setMcpOutput(err instanceof Error ? err.message : "MCP call failed");
    } finally {
      setMcpLoading(false);
    }
  }

  const activeUri = order ? (privacyMemo ? order.solanaPayPrivacyUrl : order.solanaPayUrl) : "";
  const activeMemo = order ? (privacyMemo ? order.privacyMemoTag : order.memo) : "";

  const claudeMcpConfigSnippet = JSON.stringify(
    {
      mcpServers: {
        "docforge-pay-sol": {
          command: "node",
          args: ["mcp/docforge-pay-sol-mcp.mjs"],
          env: {
            DOCFORGE_MCP_URL: "https://docforge-auto-revenue.vercel.app/api/mcp",
          },
        },
      },
    },
    null,
    2
  );

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 space-y-8">
      {/* Hero */}
      <section className="rounded-2xl border border-emerald-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-800">
                <Coins className="h-3.5 w-3.5" />
                DocForge Pay-Sol • Solana Devnet USDC + SPL Memo
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-800">
                <Bot className="h-3.5 w-3.5" />
                MCP JSON-RPC 2.0 (7 Live Tools)
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-700">
                <Lock className="h-3 w-3" />0 Capital • 0 PII On-Chain
              </span>
            </div>
            <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-slate-900 sm:text-4xl">
              {locale === "vi"
                ? "DocForge Pay-Sol: Xác thực USDC Solana Devnet & Cổng AI/MCP Thực Chiến"
                : "DocForge Pay-Sol: Solana Devnet USDC Verifier & AI/MCP Hub"}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600">
              {locale === "vi"
                ? "Kiểm tra trực tiếp finality trên Solana Devnet RPC (hỗ trợ Helius RPC), tính chênh lệch số dư SPL Token USDC bằng BigInt chuẩn 6 chữ số thập phân (chống giả mạo tự chuyển khoản & replay attack), đối chiếu SPL Memo 0-PII và tự động cấp License Key HMAC-SHA256."
                : "Live Solana Devnet RPC verification (Helius drop-in ready) with exact BigInt 6-decimal SPL USDC net-delta checks (blocking self-transfer wash & signature replay attacks), 0-PII SPL Memo matching, instant HMAC-SHA256 License Key delivery, and a spec-compliant MCP server."}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/checkout?product=pro-pass&market=SOLANA_DEVNET"
              className="rounded-xl bg-emerald-700 px-4 py-2.5 text-xs font-bold text-white hover:bg-emerald-800"
            >
              Open Full Devnet Checkout -&gt;
            </Link>
            <button
              type="button"
              onClick={loadHealth}
              disabled={healthLoading}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${healthLoading ? "animate-spin" : ""}`} />
              Refresh Devnet RPC
            </button>
          </div>
        </div>
      </section>

      {/* Panel 1: Live Devnet RPC Telemetry */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-emerald-600" />
            <h2 className="text-lg font-extrabold text-slate-900">
              1. Live Solana Devnet RPC &amp; Circle USDC Mint Status
            </h2>
          </div>
          {health && (
            <span
              className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                health.ok
                  ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                  : "border border-rose-200 bg-rose-50 text-rose-800"
              }`}
            >
              {health.ok ? `LIVE DEVNET • ${health.rpcProvider}` : "RPC ERROR"}
            </span>
          )}
        </div>

        {health?.error && (
          <p className="mt-3 rounded-lg bg-rose-50 p-3 text-xs text-rose-700">{health.error}</p>
        )}

        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-[11px] font-bold uppercase text-slate-500">Confirmed Devnet Slot</p>
            <p className="mt-1 font-mono text-xl font-extrabold text-slate-900">
              {healthLoading ? "Loading..." : health?.slot ? `#${health.slot.toLocaleString("en-US")}` : "Unavailable"}
            </p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-[11px] font-bold uppercase text-slate-500">Official Devnet USDC Mint</p>
            <p className="mt-1 font-mono text-xs font-bold text-slate-900 break-all">
              {health?.usdcMint || "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU"}
            </p>
            {health?.explorerMintUrl && (
              <a
                href={health.explorerMintUrl}
                target="_blank"
                rel="noreferrer"
                className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 underline"
              >
                Decimals: {health.usdcDecimals} • Explorer <ExternalLink className="h-3 w-3" />
              </a>
            )}
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-[11px] font-bold uppercase text-slate-500">On-Chain Devnet Supply</p>
            <p className="mt-1 font-mono text-sm font-bold text-slate-900">
              {health?.usdcSupplyFormatted || "..."}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">Verified via getAccountInfo(jsonParsed)</p>
          </div>
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
            <p className="text-[11px] font-bold uppercase text-slate-500">Merchant Devnet Treasury</p>
            <p className="mt-1 font-mono text-xs font-bold text-slate-900 break-all">
              {health?.recipientWallet || "..."}
            </p>
            <p className="mt-1 text-[11px] text-slate-500">
              {health?.recipientConfigured ? "Custom Wallet (ENV)" : "Default Ed25519 Demo Treasury"}
            </p>
          </div>
        </div>

        {/* Live recent Devnet USDC signatures */}
        {health && Array.isArray(health.recentMintSignatures) && health.recentMintSignatures.length > 0 && (
          <div className="mt-4 rounded-xl border border-slate-200 p-3.5">
            <p className="text-xs font-bold text-slate-800">
              Latest Real On-Chain Devnet USDC Signatures (Click to inspect live or test fail-closed rejection):
            </p>
            <div className="mt-2 space-y-1.5">
              {health.recentMintSignatures.map((s) => (
                <div
                  key={s.signature}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono text-[10px] font-bold text-emerald-900">
                      {s.confirmationStatus || "confirmed"}
                    </span>
                    <code className="font-mono text-[11px] text-slate-800">
                      {s.signature.slice(0, 18)}...{s.signature.slice(-12)}
                    </code>
                    <span className="text-[11px] text-slate-500">slot #{s.slot}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => runInspect(s.signature)}
                      className="rounded-md border border-slate-300 bg-white px-2 py-1 text-[11px] font-semibold text-slate-800 hover:bg-slate-100"
                    >
                      Inspect Tx
                    </button>
                    {order && (
                      <button
                        type="button"
                        onClick={() => runVerify(s.signature)}
                        className="rounded-md border border-rose-300 bg-rose-50 px-2 py-1 text-[11px] font-semibold text-rose-800 hover:bg-rose-100"
                      >
                        Test Reject on Order {order.orderCode}
                      </button>
                    )}
                    <a
                      href={s.explorerUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-indigo-600 underline"
                    >
                      Explorer <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </section>

      {/* Panel 2 + Panel 3 Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Panel 2: Order + 6-Gate Verifier */}
        <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-7 space-y-4">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-600" />
            <h2 className="text-lg font-extrabold text-slate-900">
              2. Solana Pay-Sol Order &amp; 6-Gate On-Chain Verifier
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              className="max-w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800"
            >
              {productsData.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nameEn} — {p.priceUsd.toFixed(2)} USDC
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={handleCreateQuickOrder}
              disabled={creatingOrder}
              className="rounded-xl bg-emerald-700 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-800 disabled:opacity-50"
            >
              {creatingOrder ? "Creating..." : "Create Live Devnet Order"}
            </button>
            {order && (
              <button
                type="button"
                onClick={() => setPrivacyMemo((v) => !v)}
                className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                  privacyMemo
                    ? "border-emerald-700 bg-emerald-50 text-emerald-900"
                    : "border-slate-300 bg-white text-slate-700"
                }`}
              >
                Memo: {privacyMemo ? `Hash (${order.privacyMemoTag})` : `Order (${order.memo})`}
              </button>
            )}
          </div>

          {order && (
            <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50 p-4">
              <div className="grid gap-4 sm:grid-cols-12 items-center">
                <div className="flex flex-col items-center sm:col-span-5">
                  <SolanaPayQr uri={activeUri} size={172} />
                  <button
                    type="button"
                    onClick={() => copyValue("Solana Pay URI", activeUri)}
                    className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 hover:underline"
                  >
                    <Copy className="h-3 w-3" />
                    {copied === "Solana Pay URI" ? "Copied URI!" : "Copy Solana Pay URI"}
                  </button>
                </div>
                <div className="space-y-1.5 text-xs sm:col-span-7">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                    <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-800">
                      <RefreshCw className={`h-3 w-3 ${verifyResult?.ok ? "" : "animate-spin"}`} />
                      {verifyResult?.ok
                        ? "Settled on Devnet"
                        : `Listening on Devnet RPC${pollStatus ? ` (${pollStatus.checked} ref tx checked)` : "..."}`}
                    </span>
                    {!verifyResult?.ok && (
                      <button
                        type="button"
                        onClick={() => pollOrderReference(order.orderCode, order.orderToken)}
                        disabled={pollingRef}
                        className="rounded-md border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                      >
                        {pollingRef ? "Polling..." : "Poll Reference Now"}
                      </button>
                    )}
                  </div>
                  <p>
                    <span className="text-slate-500">Order Code:</span>{" "}
                    <strong className="font-mono text-slate-900">{order.orderCode}</strong>
                  </p>
                  <p>
                    <span className="text-slate-500">Exact Amount:</span>{" "}
                    <strong className="font-mono text-emerald-700">
                      {order.amountUsdc.toFixed(2)} USDC ({order.amountMicroUsdc} base units)
                    </strong>
                  </p>
                  <p>
                    <span className="text-slate-500">Required SPL Memo:</span>{" "}
                    <code className="rounded bg-emerald-100 px-1.5 py-0.5 font-mono font-bold text-emerald-950">
                      {activeMemo}
                    </code>
                  </p>
                  <p className="break-all">
                    <span className="text-slate-500">Ed25519 Reference:</span>{" "}
                    <code className="font-mono text-[11px] text-slate-700">{order.reference}</code>
                  </p>
                  <div className="pt-1 flex flex-wrap gap-3 text-[11px]">
                    <a
                      href={order.faucetUsdcUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="font-semibold text-emerald-700 underline"
                    >
                      Circle Devnet USDC Faucet -&gt;
                    </a>
                    <a
                      href={order.faucetSolUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="font-semibold text-slate-600 underline"
                    >
                      Solana Devnet SOL Faucet -&gt;
                    </a>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-2 border-t border-slate-200 pt-3">
                <input
                  type="text"
                  value={verifySig}
                  onChange={(e) => setVerifySig(e.target.value)}
                  placeholder="Paste real Solana Devnet transaction signature to verify..."
                  className="flex-1 rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs focus:border-slate-900 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => runVerify()}
                  disabled={verifying || !verifySig.trim()}
                  className="rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {verifying ? "Verifying..." : "Verify & Issue Key"}
                </button>
              </div>
            </div>
          )}

          {verifyResult && (
            <div
              className={`rounded-xl border p-3.5 text-xs ${
                verifyResult.ok
                  ? "border-emerald-300 bg-emerald-50 text-emerald-900"
                  : "border-rose-300 bg-rose-50 text-rose-900"
              }`}
            >
              <p className="font-bold">
                {verifyResult.reasonCode ? `[${verifyResult.reasonCode}] ` : ""}
                {verifyResult.message}
              </p>
              {verifyResult.licenseKey && (
                <div className="mt-2 flex items-center justify-between rounded-lg border border-emerald-300 bg-white px-3 py-2">
                  <code className="font-mono font-bold text-emerald-950">{verifyResult.licenseKey}</code>
                  <button
                    type="button"
                    onClick={() => copyValue("key", verifyResult.licenseKey || "")}
                    className="rounded bg-emerald-700 px-2 py-1 text-[11px] font-semibold text-white"
                  >
                    {copied === "key" ? "Copied!" : "Copy Key"}
                  </button>
                </div>
              )}
              {verifyResult.checks && (
                <div className="mt-2.5 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                  {[
                    ["Finality", verifyResult.checks.finalityOk],
                    ["Execution OK", verifyResult.checks.executionOk],
                    ["USDC Mint/Wallet", verifyResult.checks.mintAndRecipientOk],
                    ["BigInt Amount", verifyResult.checks.amountSufficient],
                    ["SPL Memo Match", verifyResult.checks.memoMatched],
                    ["Freshness/Replay", verifyResult.checks.freshnessOk],
                  ].map(([lbl, pass]) => (
                    <span
                      key={String(lbl)}
                      className={`inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-semibold ${
                        pass ? "bg-emerald-100 text-emerald-900" : "bg-rose-100 text-rose-900"
                      }`}
                    >
                      {pass ? <CheckCircle2 className="h-3 w-3" /> : <XCircle className="h-3 w-3" />}
                      {String(lbl)}
                    </span>
                  ))}
                </div>
              )}
              {verifyResult.explorerUrl && (
                <a
                  href={verifyResult.explorerUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="mt-2 inline-flex items-center gap-1 text-[11px] font-semibold underline"
                >
                  Inspect on Solana Devnet Explorer <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          )}
        </section>

        {/* Panel 3: Read-only Devnet Tx Inspector */}
        <section className="min-w-0 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5 space-y-4">
          <div className="flex items-center gap-2">
            <Search className="h-5 w-5 text-indigo-600" />
            <h2 className="text-lg font-extrabold text-slate-900">
              3. Live Devnet Tx Inspector
            </h2>
          </div>
          <p className="text-xs text-slate-600">
            Read-only RPC audit of any real Solana Devnet signature: finality, SPL Memos, and BigInt SPL Token net balance deltas.
          </p>
          <div className="flex gap-2">
            <input
              type="text"
              value={inspectSig}
              onChange={(e) => setInspectSig(e.target.value)}
              placeholder="Paste Devnet tx signature..."
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 font-mono text-xs focus:border-slate-900 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => runInspect()}
              disabled={inspecting || !inspectSig.trim()}
              className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {inspecting ? "..." : "Inspect"}
            </button>
          </div>

          {inspectError && <p className="rounded-lg bg-rose-50 p-2.5 text-xs text-rose-700">{inspectError}</p>}

          {inspectReport && (
            <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-bold text-slate-900">
                  {inspectReport.found ? `Slot #${inspectReport.slot}` : "Not Found on Devnet"}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                    inspectReport.executionSuccess
                      ? "bg-emerald-100 text-emerald-900"
                      : "bg-rose-100 text-rose-900"
                  }`}
                >
                  {inspectReport.confirmationStatus || "unknown"} •{" "}
                  {inspectReport.executionSuccess ? "SUCCESS" : "FAILED"}
                </span>
              </div>

              {inspectReport.found && (
                <>
                  <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-600">
                    <div>Fee: {inspectReport.feeLamports ?? "—"} lamports</div>
                    <div>Accounts: {inspectReport.accountCount}</div>
                  </div>
                  <div>
                    <p className="font-bold text-slate-800">SPL Memos ({inspectReport.memos.length}):</p>
                    {inspectReport.memos.length === 0 ? (
                      <p className="text-[11px] text-slate-500">No SPL Memo instruction in this transaction.</p>
                    ) : (
                      <ul className="mt-1 space-y-1">
                        {inspectReport.memos.map((m, i) => (
                          <li key={i} className="rounded bg-white p-1.5 font-mono text-[11px] break-all border border-slate-200">
                            {m}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div>
                    <p className="font-bold text-slate-800">
                      Net SPL Token Deltas ({inspectReport.tokenDeltas.length}):
                    </p>
                    {inspectReport.tokenDeltas.length === 0 ? (
                      <p className="text-[11px] text-slate-500">No SPL Token balance changes.</p>
                    ) : (
                      <div className="mt-1 space-y-1.5 max-h-48 overflow-y-auto">
                        {inspectReport.tokenDeltas.map((d, i) => (
                          <div key={i} className="rounded border border-slate-200 bg-white p-2 text-[11px]">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-mono font-semibold text-slate-800">
                                {d.owner.slice(0, 6)}...{d.owner.slice(-6)}
                              </span>
                              <span
                                className={`font-mono font-bold ${
                                  d.deltaAmount.startsWith("-")
                                    ? "text-rose-700"
                                    : d.deltaAmount === "0"
                                    ? "text-slate-500"
                                    : "text-emerald-700"
                                }`}
                              >
                                {d.deltaAmount === "0" ? "0 (Net wash)" : d.formattedDelta}{" "}
                                {d.isDevnetUsdc ? "USDC (Devnet)" : "SPL"}
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  <a
                    href={inspectReport.explorerUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-700 underline"
                  >
                    Open in Solana Devnet Explorer <ExternalLink className="h-3 w-3" />
                  </a>
                </>
              )}
            </div>
          )}
        </section>
      </div>

      {/* Panel 4: Live AI/MCP JSON-RPC 2.0 Playground */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Terminal className="h-5 w-5 text-indigo-600" />
            <h2 className="text-lg font-extrabold text-slate-900">
              4. Live AI / Model Context Protocol (MCP) Server Playground — <code>/api/mcp</code>
            </h2>
          </div>
          <span className="rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-0.5 font-mono text-xs font-bold text-indigo-800">
            MCP 2025-03-26 • Streamable HTTP + Stdio Bridge
          </span>
        </div>

        <p className="text-xs text-slate-600">
          Any AI agent (Claude Desktop, Cursor, Antigravity, custom agent) can invoke DocForge Pay-Sol tools over standard JSON-RPC 2.0 to create 0-PII Devnet checkout orders, verify on-chain USDC finality, and unlock Pro ATS/CSV tools programmatically.
        </p>

        <div className="flex flex-wrap gap-1.5">
          {MCP_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => {
                const str = JSON.stringify(preset.payload, null, 2);
                setMcpBody(str);
                runMcpRequest(str);
              }}
              className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-900 hover:text-white transition"
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="grid gap-4 lg:grid-cols-2">
          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-700">
              <span>JSON-RPC 2.0 Request (POST /api/mcp)</span>
              <button
                type="button"
                onClick={() => runMcpRequest()}
                disabled={mcpLoading}
                className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" />
                {mcpLoading ? "Executing..." : "Run Live MCP Call"}
              </button>
            </div>
            <textarea
              rows={12}
              value={mcpBody}
              onChange={(e) => setMcpBody(e.target.value)}
              className="w-full rounded-xl border border-slate-300 bg-slate-950 p-3 font-mono text-xs text-emerald-300 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="min-w-0 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-700">
              <span>
                Live MCP Response {mcpStatus !== null ? `(HTTP ${mcpStatus})` : ""}
              </span>
              {mcpOutput && (
                <button
                  type="button"
                  onClick={() => copyValue("mcp-out", mcpOutput)}
                  className="text-indigo-600 hover:underline"
                >
                  {copied === "mcp-out" ? "Copied!" : "Copy JSON"}
                </button>
              )}
            </div>
            <pre className="h-[252px] w-full max-w-full overflow-auto whitespace-pre-wrap break-words rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] text-slate-800">
              {mcpOutput || 'Click any preset button above or "Run Live MCP Call" to execute JSON-RPC 2.0 against /api/mcp.'}
            </pre>
          </div>
        </div>

        <div className="min-w-0 rounded-xl border border-slate-200 bg-slate-50 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold text-slate-800 break-words">
              Connect Claude Desktop / Cursor / Antigravity (<code>mcp/docforge-pay-sol-mcp.mjs</code>):
            </p>
            <button
              type="button"
              onClick={() => copyValue("mcp-cfg", claudeMcpConfigSnippet)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 hover:underline"
            >
              <Copy className="h-3.5 w-3.5" />
              {copied === "mcp-cfg" ? "Copied Config!" : "Copy MCP Config"}
            </button>
          </div>
          <pre className="mt-2 w-full max-w-full overflow-x-auto rounded-lg bg-white p-3 font-mono text-[11px] text-slate-800 border border-slate-200">
            {claudeMcpConfigSnippet}
          </pre>
        </div>
      </section>
    </div>
  );
}
