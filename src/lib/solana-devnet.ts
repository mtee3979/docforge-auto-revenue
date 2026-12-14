import crypto from "crypto";
import { appConfig } from "./config";

export const SOLANA_DEVNET_USDC_MINT = "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU";
export const SPL_TOKEN_PROGRAM_ID = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
export const SPL_TOKEN_2022_PROGRAM_ID = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";
export const SPL_MEMO_PROGRAM_V2 = "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr";
export const SPL_MEMO_PROGRAM_V1 = "Memo1UhkJRfHyvLMcVucJwxXeuD728EqVDDwQDxFMNo";
export const SPL_MEMO_PROGRAM_IDS = new Set([SPL_MEMO_PROGRAM_V2, SPL_MEMO_PROGRAM_V1]);
export const USDC_DECIMALS = 6;
export const CIRCLE_DEVNET_FAUCET_URL = "https://faucet.circle.com/";
export const SOLANA_DEVNET_FAUCET_URL = "https://faucet.solana.com/";

const BASE58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const BASE58_MAP = new Map<string, number>();
for (let i = 0; i < BASE58_ALPHABET.length; i++) {
  BASE58_MAP.set(BASE58_ALPHABET[i], i);
}

// RFC 8410 PKCS#8 DER prefix for a 32-byte raw Ed25519 private seed
const ED25519_PKCS8_PREFIX = Buffer.from("302e020100300506032b657004220420", "hex");

export function decodeBase58(input: unknown, maxChars = 128): Uint8Array | null {
  if (typeof input !== "string") return null;
  const trimmed = input.trim();
  if (!trimmed || trimmed.length > maxChars) return null;

  let leadingZeros = 0;
  while (leadingZeros < trimmed.length && trimmed[leadingZeros] === "1") {
    leadingZeros++;
  }

  let acc = 0n;
  for (let i = 0; i < trimmed.length; i++) {
    const val = BASE58_MAP.get(trimmed[i]);
    if (val === undefined) return null;
    acc = acc * 58n + BigInt(val);
  }

  const bodyBytes: number[] = [];
  while (acc > 0n) {
    bodyBytes.push(Number(acc & 0xffn));
    acc >>= 8n;
  }
  bodyBytes.reverse();

  const out = new Uint8Array(leadingZeros + bodyBytes.length);
  for (let i = 0; i < bodyBytes.length; i++) {
    out[leadingZeros + i] = bodyBytes[i];
  }
  return out;
}

export function encodeBase58(bytes: Uint8Array): string {
  if (bytes.length === 0) return "";
  let leadingZeros = 0;
  while (leadingZeros < bytes.length && bytes[leadingZeros] === 0) {
    leadingZeros++;
  }

  let acc = 0n;
  for (let i = 0; i < bytes.length; i++) {
    acc = (acc << 8n) | BigInt(bytes[i]);
  }

  let encoded = "";
  while (acc > 0n) {
    const rem = Number(acc % 58n);
    encoded = BASE58_ALPHABET[rem] + encoded;
    acc /= 58n;
  }

  return "1".repeat(leadingZeros) + encoded;
}

export function isValidSolanaAddress(address: unknown): boolean {
  const bytes = decodeBase58(address, 64);
  return bytes !== null && bytes.length === 32;
}

export function isValidSolanaSignature(signature: unknown): boolean {
  const bytes = decodeBase58(signature, 100);
  return bytes !== null && bytes.length === 64;
}

/**
 * Deterministically derives a valid on-curve 32-byte Ed25519 Solana Pay `reference` pubkey
 * per orderCode without requiring new database columns or storing extra private keys.
 */
export function deriveSolanaPayReference(orderCode: string, secret = appConfig.appSecret): string {
  const normalized = String(orderCode ?? "").trim().toUpperCase();
  if (!normalized) {
    throw new Error("Order code is required to derive Solana Pay reference");
  }
  const seed = crypto
    .createHmac("sha256", secret)
    .update(`solpay-ref:${normalized}`)
    .digest();
  const pkcs8 = Buffer.concat([ED25519_PKCS8_PREFIX, seed]);
  const privKey = crypto.createPrivateKey({ key: pkcs8, format: "der", type: "pkcs8" });
  const pubRaw = crypto
    .createPublicKey(privKey)
    .export({ type: "spki", format: "der" })
    .subarray(-32);
  return encodeBase58(new Uint8Array(pubRaw));
}

/**
 * Generates an unlinkable pseudonymous hash-committed memo tag (`DFH:XXXXXXXXXXXX`)
 * so merchants can verify order settlement with 0 PII and no sequential order ID leakage on-chain.
 */
export function computePrivacyMemoTag(orderCode: string, secret = appConfig.appSecret): string {
  const normalized = String(orderCode ?? "").trim().toUpperCase();
  const digest = crypto
    .createHmac("sha256", secret)
    .update(`solpay-memo:${normalized}`)
    .digest("hex")
    .slice(0, 12)
    .toUpperCase();
  return `DFH:${digest}`;
}

export interface SignedSolanaOrderPayload {
  orderCode: string;
  productId: string;
  market: "SOLANA_DEVNET";
  currency: "USDC";
  amount: number;
  createdAt: string;
  utmSource: string;
}

const SOLANA_ORDER_TOKEN_CODE_RE = /^DF[A-Z0-9]{6,16}$/;
const SOLANA_ORDER_TOKEN_MAX_LEN = 1024;
export const SOLANA_ORDER_TOKEN_MAX_AGE_MS = 24 * 60 * 60 * 1000;
export const SOLANA_ORDER_TOKEN_FUTURE_SKEW_MS = 5 * 60 * 1000;

/**
 * Signs a compact, 0-PII HMAC-SHA256 order token for Solana Devnet orders so serverless
 * deployments running without an external DB (isolated /tmp per Lambda) can verify and
 * settle orders across /api/orders, /api/solana/verify, /api/solana/poll, and /api/mcp.
 */
export function signSolanaOrderToken(
  payload: SignedSolanaOrderPayload,
  secret = appConfig.appSecret
): string {
  const orderCode = String(payload.orderCode ?? "").trim().toUpperCase();
  const productId = String(payload.productId ?? "").trim();
  const createdAt = String(payload.createdAt ?? "").trim();
  const utmSource = String(payload.utmSource ?? "direct").trim().slice(0, 80) || "direct";

  if (!SOLANA_ORDER_TOKEN_CODE_RE.test(orderCode)) {
    throw new Error("Invalid orderCode for Solana order token");
  }
  if (!productId || productId.length > 64) {
    throw new Error("Invalid productId for Solana order token");
  }
  if (payload.market !== "SOLANA_DEVNET" || payload.currency !== "USDC") {
    throw new Error("Solana order token can only be issued for SOLANA_DEVNET/USDC orders");
  }
  if (typeof payload.amount !== "number" || !Number.isFinite(payload.amount) || payload.amount <= 0) {
    throw new Error("Invalid USDC amount for Solana order token");
  }
  if (!Number.isFinite(Date.parse(createdAt))) {
    throw new Error("Invalid createdAt timestamp for Solana order token");
  }

  const compact = {
    o: orderCode,
    p: productId,
    m: "SOLANA_DEVNET" as const,
    c: "USDC" as const,
    a: payload.amount,
    t: createdAt,
    u: utmSource,
  };
  const bodyB64 = Buffer.from(JSON.stringify(compact), "utf8").toString("base64url");
  const sigB64 = crypto
    .createHmac("sha256", secret)
    .update(`sol-order:v1:${bodyB64}`)
    .digest("base64url");
  return `v1.${bodyB64}.${sigB64}`;
}

export function verifySolanaOrderToken(
  token: unknown,
  expectedOrderCode: string,
  secret = appConfig.appSecret,
  options?: {
    nowMs?: number;
    maxAgeMs?: number;
    maxFutureSkewMs?: number;
  }
): SignedSolanaOrderPayload | null {
  if (typeof token !== "string") return null;
  const trimmed = token.trim();
  if (!trimmed || trimmed.length > SOLANA_ORDER_TOKEN_MAX_LEN) return null;

  const parts = trimmed.split(".");
  if (parts.length !== 3 || parts[0] !== "v1" || !parts[1] || !parts[2]) return null;
  const [, bodyB64, sigB64] = parts;

  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(`sol-order:v1:${bodyB64}`)
    .digest("base64url");

  const sigBuf = Buffer.from(sigB64, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  let parsed: Record<string, unknown>;
  try {
    const raw = JSON.parse(Buffer.from(bodyB64, "base64url").toString("utf8"));
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
    parsed = raw as Record<string, unknown>;
  } catch {
    return null;
  }

  const orderCode = typeof parsed.o === "string" ? parsed.o.trim().toUpperCase() : "";
  const wantCode = String(expectedOrderCode ?? "").trim().toUpperCase();
  if (!SOLANA_ORDER_TOKEN_CODE_RE.test(orderCode) || orderCode !== wantCode) return null;
  if (parsed.m !== "SOLANA_DEVNET" || parsed.c !== "USDC") return null;
  if (typeof parsed.p !== "string" || !parsed.p.trim() || parsed.p.trim().length > 64) return null;
  if (typeof parsed.a !== "number" || !Number.isFinite(parsed.a) || parsed.a <= 0) return null;
  const createdAtMs = typeof parsed.t === "string" ? Date.parse(parsed.t) : Number.NaN;
  if (!Number.isFinite(createdAtMs)) return null;

  const nowMs = options?.nowMs ?? Date.now();
  const maxAgeMs = options?.maxAgeMs ?? SOLANA_ORDER_TOKEN_MAX_AGE_MS;
  const maxFutureSkewMs = options?.maxFutureSkewMs ?? SOLANA_ORDER_TOKEN_FUTURE_SKEW_MS;
  if (nowMs - createdAtMs > maxAgeMs) return null;
  if (createdAtMs - nowMs > maxFutureSkewMs) return null;

  return {
    orderCode,
    productId: parsed.p.trim(),
    market: "SOLANA_DEVNET",
    currency: "USDC",
    amount: parsed.a,
    createdAt: parsed.t as string,
    utmSource: typeof parsed.u === "string" && parsed.u.trim() ? parsed.u.trim().slice(0, 80) : "solana-devnet",
  };
}

/**
 * Converts a USD / USDC decimal amount into exact 6-decimal integer micro-USDC (BigInt),
 * avoiding IEEE-754 floating-point drift on values like 4.99 or 19.99.
 */
export function usdToMicroUsdc(amount: number | string): bigint {
  if (typeof amount === "number") {
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new Error("USDC amount must be a positive finite number");
    }
    amount = amount.toFixed(USDC_DECIMALS);
  }
  const cleaned = String(amount ?? "").trim();
  if (!cleaned || cleaned.length > 32) {
    throw new Error(`Invalid USDC decimal amount: "${cleaned.slice(0, 32)}"`);
  }
  const match = cleaned.match(/^(\d+)(?:\.(\d+))?$/);
  if (!match) {
    throw new Error(`Invalid USDC decimal amount: "${cleaned}"`);
  }
  const wholePart = match[1];
  const fracPart = match[2] || "";
  if (fracPart.length > USDC_DECIMALS) {
    const trimmed = fracPart.replace(/0+$/, "");
    if (trimmed.length > USDC_DECIMALS) {
      throw new Error(`USDC amount exceeds ${USDC_DECIMALS} decimal places`);
    }
  }
  const fracPadded = fracPart.slice(0, USDC_DECIMALS).padEnd(USDC_DECIMALS, "0");
  const result = BigInt(wholePart) * 1_000_000n + BigInt(fracPadded);
  if (result <= 0n) {
    throw new Error("USDC amount must be greater than zero");
  }
  return result;
}

export function formatMicroUsdc(microUsdc: bigint): string {
  const negative = microUsdc < 0n;
  const abs = negative ? -microUsdc : microUsdc;
  const whole = abs / 1_000_000n;
  const fracRaw = (abs % 1_000_000n).toString().padStart(USDC_DECIMALS, "0");
  const fracTrimmed = fracRaw.replace(/0+$/, "");
  const fracDisplay = fracTrimmed.length < 2 ? fracRaw.slice(0, 2) : fracTrimmed;
  return `${negative ? "-" : ""}${whole.toString()}.${fracDisplay}`;
}

export function buildSolanaPayUrl(params: {
  recipient: string;
  amountUsdc: number | string;
  splToken?: string;
  reference?: string;
  memo: string;
  label?: string;
  message?: string;
}): string {
  const recipient = params.recipient.trim();
  if (!isValidSolanaAddress(recipient)) {
    throw new Error("Invalid Solana recipient wallet address");
  }
  const splToken = (params.splToken || appConfig.solana.usdcMint).trim();
  if (!isValidSolanaAddress(splToken)) {
    throw new Error("Invalid Solana SPL token mint address");
  }
  if (params.reference && !isValidSolanaAddress(params.reference)) {
    throw new Error("Invalid Solana Pay reference pubkey");
  }
  const micro = usdToMicroUsdc(params.amountUsdc);
  const amountStr = formatMicroUsdc(micro);
  const safeMemo = params.memo.replace(/[\r\n\t\x00-\x1f]/g, "").trim().slice(0, 80);
  if (!safeMemo) {
    throw new Error("Memo is required for Solana Pay checkout URL");
  }

  // Solana Pay URI Spec requires RFC-3986 percent-encoding (%20 for spaces, not form '+' encoding)
  const queryParts: string[] = [
    `amount=${encodeURIComponent(amountStr)}`,
    `spl-token=${encodeURIComponent(splToken)}`,
  ];
  if (params.reference) queryParts.push(`reference=${encodeURIComponent(params.reference.trim())}`);
  if (params.label) {
    const cleanLabel = params.label.replace(/[\r\n\x00-\x1f]/g, "").trim().slice(0, 60);
    if (cleanLabel) queryParts.push(`label=${encodeURIComponent(cleanLabel)}`);
  }
  if (params.message) {
    const cleanMsg = params.message.replace(/[\r\n\x00-\x1f]/g, "").trim().slice(0, 120);
    if (cleanMsg) queryParts.push(`message=${encodeURIComponent(cleanMsg)}`);
  }
  queryParts.push(`memo=${encodeURIComponent(safeMemo)}`);

  return `solana:${recipient}?${queryParts.join("&")}`;
}

export function buildExplorerTxUrl(signature: string): string {
  return `https://explorer.solana.com/tx/${encodeURIComponent(signature.trim())}${appConfig.solana.explorerClusterParam}`;
}

export function buildExplorerAddressUrl(address: string): string {
  return `https://explorer.solana.com/address/${encodeURIComponent(address.trim())}${appConfig.solana.explorerClusterParam}`;
}

export function redactRpcError(message: string): string {
  return String(message ?? "")
    .replace(/([?&](?:api[-_]?key|key|token)=)[^&\s"']+/gi, "$1REDACTED")
    .replace(/https?:\/\/[^\s"']+\?[^\s"']+/gi, "[RPC_URL_REDACTED]");
}

// ============================================================================
// ON-CHAIN PARSING & DETERMINISTIC VERIFICATION ENGINE
// ============================================================================

export interface SolanaTokenBalanceEntry {
  accountIndex: number;
  mint: string;
  owner?: string;
  programId?: string;
  uiTokenAmount?: {
    amount?: string;
    decimals?: number;
    uiAmount?: number | null;
    uiAmountString?: string;
  };
}

export interface SolanaParsedInstruction {
  program?: string;
  programId?: string;
  parsed?: unknown;
  data?: string;
  accounts?: string[];
}

export interface SolanaParsedTransaction {
  slot: number;
  blockTime?: number | null;
  meta: {
    err: unknown;
    fee?: number;
    preTokenBalances?: SolanaTokenBalanceEntry[];
    postTokenBalances?: SolanaTokenBalanceEntry[];
    innerInstructions?: Array<{
      index: number;
      instructions: SolanaParsedInstruction[];
    }>;
    loadedAddresses?: {
      writable?: string[];
      readonly?: string[];
    };
  } | null;
  transaction: {
    signatures?: string[];
    message: {
      accountKeys?: Array<string | { pubkey: string; signer?: boolean; writable?: boolean }>;
      instructions?: SolanaParsedInstruction[];
    };
  };
}

export interface SolanaSignatureStatus {
  slot?: number;
  confirmations?: number | null;
  err: unknown;
  confirmationStatus?: "processed" | "confirmed" | "finalized" | null;
}

export interface TokenDeltaSummary {
  owner: string;
  mint: string;
  decimals: number;
  preAmount: bigint;
  postAmount: bigint;
  deltaAmount: bigint;
  isDevnetUsdc: boolean;
}

export type SolanaVerifyReasonCode =
  | "VERIFIED"
  | "INVALID_SIGNATURE"
  | "INVALID_VERIFICATION_INPUT"
  | "INVALID_TX_SIGNATURE_MISMATCH"
  | "TX_NOT_FOUND"
  | "NOT_FINALIZED"
  | "TX_FAILED"
  | "INVALID_TOKEN_DECIMALS"
  | "INVALID_TOKEN_BALANCE"
  | "ACCOUNT_OWNER_REASSIGNED"
  | "INSUFFICIENT_OR_NO_USDC"
  | "UNDERPAID_USDC"
  | "MEMO_MISSING"
  | "MEMO_MISMATCH"
  | "TX_PRECEDES_ORDER";

export interface SolanaPaymentVerificationResult {
  verified: boolean;
  reasonCode: SolanaVerifyReasonCode;
  reason: string;
  checks: {
    finalityOk: boolean;
    executionOk: boolean;
    mintAndRecipientOk: boolean;
    amountSufficient: boolean;
    memoMatched: boolean;
    freshnessOk: boolean;
  };
  signature: string;
  slot: number | null;
  blockTime: number | null;
  confirmationStatus: string | null;
  netReceivedMicroUsdc: string;
  netReceivedUsdc: string;
  expectedMicroUsdc: string;
  expectedUsdc: string;
  memos: string[];
  matchedMemoType: "ORDER_CODE" | "PRIVACY_HASH" | null;
  referenceMatched: boolean;
  payer: string | null;
  explorerUrl: string;
}

function escapeRegExp(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function matchesTokenBoundary(memo: string, token: string): boolean {
  const cleanedToken = token.trim().toUpperCase();
  if (!cleanedToken) return false;
  const pattern = new RegExp(`(?<![A-Z0-9])${escapeRegExp(cleanedToken)}(?![A-Z0-9])`, "i");
  return pattern.test(memo);
}

function parseMemoInstruction(ix: SolanaParsedInstruction): string | null {
  // If programId is explicitly present, require it to be an official SPL Memo program ID
  const isMemoProgram =
    typeof ix.programId === "string"
      ? SPL_MEMO_PROGRAM_IDS.has(ix.programId)
      : ix.program === "spl-memo";
  if (!isMemoProgram) return null;

  if (typeof ix.parsed === "string") {
    return ix.parsed;
  }
  if (typeof ix.data === "string" && ix.data.trim()) {
    const raw = decodeBase58(ix.data, 1024);
    if (raw) {
      return Buffer.from(raw).toString("utf8");
    }
  }
  return null;
}

export function extractMemosFromParsedTx(tx: SolanaParsedTransaction | null | undefined): string[] {
  if (!tx) return [];
  const memos: string[] = [];

  const topLevel = tx.transaction?.message?.instructions || [];
  for (const ix of topLevel) {
    const text = parseMemoInstruction(ix);
    if (text !== null) memos.push(text);
  }

  const innerGroups = tx.meta?.innerInstructions || [];
  for (const group of innerGroups) {
    for (const ix of group.instructions || []) {
      const text = parseMemoInstruction(ix);
      if (text !== null) memos.push(text);
    }
  }

  return memos;
}

export function extractAccountKeys(tx: SolanaParsedTransaction | null | undefined): string[] {
  if (!tx) return [];
  const keys: string[] = [];
  for (const entry of tx.transaction?.message?.accountKeys || []) {
    if (typeof entry === "string") {
      keys.push(entry);
    } else if (entry && typeof entry.pubkey === "string") {
      keys.push(entry.pubkey);
    }
  }
  for (const addr of tx.meta?.loadedAddresses?.writable || []) {
    if (typeof addr === "string") keys.push(addr);
  }
  for (const addr of tx.meta?.loadedAddresses?.readonly || []) {
    if (typeof addr === "string") keys.push(addr);
  }
  return keys;
}

function parseBigIntSafe(raw: unknown): bigint {
  if (typeof raw !== "string" || !/^\d+$/.test(raw.trim())) return 0n;
  return BigInt(raw.trim());
}

/**
 * Computes aggregated net SPL token deltas grouped by (owner, mint) across ALL token accounts
 * in preTokenBalances & postTokenBalances.
 * Neutralizes self-transfer wash attacks (where two ATAs of the same owner cancel out to 0n)
 * and prevents IEEE-754 precision loss on balances > Number.MAX_SAFE_INTEGER.
 */
export function computeTokenBalanceDeltas(
  tx: SolanaParsedTransaction | null | undefined,
  devnetUsdcMint = appConfig.solana.usdcMint
): TokenDeltaSummary[] {
  if (!tx?.meta) return [];

  const preList = tx.meta.preTokenBalances || [];
  const postList = tx.meta.postTokenBalances || [];

  interface AccState {
    owner: string;
    mint: string;
    decimals: number;
    pre: bigint;
    post: bigint;
  }

  const byOwnerMint = new Map<string, AccState>();

  function touch(entry: SolanaTokenBalanceEntry, side: "pre" | "post") {
    const owner = entry.owner || "";
    const mint = entry.mint || "";
    if (!owner || !mint) return;
    const key = `${owner}::${mint}`;
    const amount = parseBigIntSafe(entry.uiTokenAmount?.amount);
    const decimals = typeof entry.uiTokenAmount?.decimals === "number" ? entry.uiTokenAmount.decimals : 0;
    const existing = byOwnerMint.get(key);
    if (!existing) {
      byOwnerMint.set(key, {
        owner,
        mint,
        decimals,
        pre: side === "pre" ? amount : 0n,
        post: side === "post" ? amount : 0n,
      });
    } else {
      if (side === "pre") existing.pre += amount;
      else existing.post += amount;
      if (decimals > 0) existing.decimals = decimals;
    }
  }

  for (const e of preList) touch(e, "pre");
  for (const e of postList) touch(e, "post");

  const deltas: TokenDeltaSummary[] = [];
  for (const st of byOwnerMint.values()) {
    deltas.push({
      owner: st.owner,
      mint: st.mint,
      decimals: st.decimals,
      preAmount: st.pre,
      postAmount: st.post,
      deltaAmount: st.post - st.pre,
      isDevnetUsdc: st.mint === devnetUsdcMint,
    });
  }
  return deltas;
}

export function evaluateSolanaUsdcPayment(params: {
  signature: string;
  tx: SolanaParsedTransaction | null;
  signatureStatus: SolanaSignatureStatus | null;
  recipientWallet: string;
  usdcMint?: string;
  expectedMicroUsdc: bigint;
  orderCode: string;
  privacyMemoTag?: string;
  reference?: string;
  orderCreatedAtIso?: string;
  requireMemo?: boolean;
  allowPreOrderTx?: boolean;
}): SolanaPaymentVerificationResult {
  const usdcMint = (params.usdcMint || appConfig.solana.usdcMint).trim();
  const recipientWallet = params.recipientWallet.trim();
  const explorerUrl = buildExplorerTxUrl(params.signature);
  const expectedUsdc = formatMicroUsdc(params.expectedMicroUsdc);

  const baseFailure = (
    reasonCode: SolanaVerifyReasonCode,
    reason: string,
    partial?: Partial<SolanaPaymentVerificationResult>
  ): SolanaPaymentVerificationResult => ({
    verified: false,
    reasonCode,
    reason,
    checks: {
      finalityOk: false,
      executionOk: false,
      mintAndRecipientOk: false,
      amountSufficient: false,
      memoMatched: false,
      freshnessOk: false,
      ...(partial?.checks || {}),
    },
    signature: params.signature,
    slot: partial?.slot ?? params.tx?.slot ?? null,
    blockTime: partial?.blockTime ?? params.tx?.blockTime ?? null,
    confirmationStatus: partial?.confirmationStatus ?? params.signatureStatus?.confirmationStatus ?? null,
    netReceivedMicroUsdc: partial?.netReceivedMicroUsdc ?? "0",
    netReceivedUsdc: partial?.netReceivedUsdc ?? "0.00",
    expectedMicroUsdc: params.expectedMicroUsdc.toString(),
    expectedUsdc,
    memos: partial?.memos ?? [],
    matchedMemoType: partial?.matchedMemoType ?? null,
    referenceMatched: partial?.referenceMatched ?? false,
    payer: partial?.payer ?? null,
    explorerUrl,
  });

  if (!isValidSolanaSignature(params.signature)) {
    return baseFailure("INVALID_SIGNATURE", "Invalid Solana transaction signature format (must be 64-byte Base58).");
  }

  if (
    params.expectedMicroUsdc <= 0n ||
    !isValidSolanaAddress(recipientWallet) ||
    !isValidSolanaAddress(usdcMint)
  ) {
    return baseFailure(
      "INVALID_VERIFICATION_INPUT",
      "Verification requires a positive USDC amount and valid 32-byte Base58 merchant wallet and mint."
    );
  }

  if (!params.tx) {
    return baseFailure("TX_NOT_FOUND", "Transaction not found on Solana Devnet (or not yet confirmed).");
  }

  if (
    Array.isArray(params.tx.transaction?.signatures) &&
    params.tx.transaction.signatures.length > 0 &&
    !params.tx.transaction.signatures.includes(params.signature)
  ) {
    return baseFailure(
      "INVALID_TX_SIGNATURE_MISMATCH",
      "Returned transaction signatures do not match the requested transaction signature."
    );
  }

  const confirmationStatus = params.signatureStatus?.confirmationStatus ?? null;
  const statusErr = params.signatureStatus?.err ?? null;
  const finalityOk =
    statusErr === null &&
    (confirmationStatus === "confirmed" || confirmationStatus === "finalized");

  const executionOk = Boolean(params.tx.meta) && params.tx.meta?.err === null;
  const accountKeys = extractAccountKeys(params.tx);
  const payer = accountKeys[0] || null;
  const referenceMatched = Boolean(params.reference && accountKeys.includes(params.reference.trim()));
  const memos = extractMemosFromParsedTx(params.tx);

  // Strict fail-closed inspection of ALL recipient token balance entries for the configured USDC mint
  const preList = params.tx.meta?.preTokenBalances || [];
  const postList = params.tx.meta?.postTokenBalances || [];
  const matchingEntries = [...preList, ...postList].filter(
    (e) => e.mint === usdcMint && e.owner === recipientWallet
  );

  // Guard 1: Every matching entry must explicitly report exact USDC decimals (6) — missing decimals fails closed
  const hasInvalidDecimals = matchingEntries.some(
    (e) => e.uiTokenAmount?.decimals !== USDC_DECIMALS
  );

  // Guard 2: Every matching entry must have a valid unsigned integer base-unit amount string — never coerce missing pre-balance to 0n
  const hasMalformedBalance = matchingEntries.some(
    (e) =>
      typeof e.uiTokenAmount?.amount !== "string" ||
      !/^\d+$/.test(e.uiTokenAmount.amount.trim())
  );

  // Guard 3: Block SetAuthority(AccountOwner) ownership-swap hijacks where an existing token account owned by another wallet is reassigned to recipientWallet
  const preByAccountIndex = new Map<number, SolanaTokenBalanceEntry>();
  for (const pre of preList) {
    preByAccountIndex.set(pre.accountIndex, pre);
  }
  const hasOwnerReassignment = postList.some((post) => {
    if (post.mint !== usdcMint || post.owner !== recipientWallet) return false;
    const pre = preByAccountIndex.get(post.accountIndex);
    return Boolean(pre && pre.owner && pre.owner !== recipientWallet);
  });

  const deltas = computeTokenBalanceDeltas(params.tx, usdcMint);
  const recipientUsdcDelta = deltas.find(
    (d) => d.owner === recipientWallet && d.mint === usdcMint
  );
  const netDelta =
    hasMalformedBalance || hasOwnerReassignment
      ? 0n
      : recipientUsdcDelta
      ? recipientUsdcDelta.deltaAmount
      : 0n;
  const netReceivedMicroUsdc = netDelta.toString();
  const netReceivedUsdc = formatMicroUsdc(netDelta);

  const mintAndRecipientOk =
    !hasInvalidDecimals && !hasMalformedBalance && !hasOwnerReassignment && netDelta > 0n;
  const amountSufficient = mintAndRecipientOk && netDelta >= params.expectedMicroUsdc;

  // Match SPL Memo against exact ephemeral orderCode OR privacy hash tag
  let matchedMemoType: "ORDER_CODE" | "PRIVACY_HASH" | null = null;
  for (const m of memos) {
    if (matchesTokenBoundary(m, params.orderCode)) {
      matchedMemoType = "ORDER_CODE";
      break;
    }
    if (params.privacyMemoTag && matchesTokenBoundary(m, params.privacyMemoTag)) {
      matchedMemoType = "PRIVACY_HASH";
      break;
    }
  }
  const requireMemo = params.requireMemo !== false;
  const memoMatched = requireMemo ? matchedMemoType !== null : true;

  // Order freshness / anti-historical-tx-replay check (allow 120s clock skew)
  let freshnessOk = true;
  if (params.orderCreatedAtIso && !params.allowPreOrderTx) {
    const orderCreatedSec = Math.floor(Date.parse(params.orderCreatedAtIso) / 1000);
    if (Number.isFinite(orderCreatedSec)) {
      const txBlockTime = typeof params.tx.blockTime === "number" ? params.tx.blockTime : null;
      if (txBlockTime === null || txBlockTime < orderCreatedSec - 120) {
        freshnessOk = false;
      }
    }
  }

  const checks = {
    finalityOk,
    executionOk,
    mintAndRecipientOk,
    amountSufficient,
    memoMatched,
    freshnessOk,
  };

  const shared = {
    checks,
    slot: params.tx.slot ?? null,
    blockTime: params.tx.blockTime ?? null,
    confirmationStatus,
    netReceivedMicroUsdc,
    netReceivedUsdc,
    memos,
    matchedMemoType,
    referenceMatched,
    payer,
  };

  if (!finalityOk) {
    return baseFailure(
      "NOT_FINALIZED",
      `Transaction finality is "${confirmationStatus || "unknown"}" (confirmed or finalized required).`,
      shared
    );
  }
  if (!executionOk) {
    return baseFailure("TX_FAILED", "On-chain transaction failed execution (meta.err !== null).", shared);
  }
  if (hasInvalidDecimals) {
    return baseFailure("INVALID_TOKEN_DECIMALS", `Token mint decimals mismatch or missing (expected ${USDC_DECIMALS}).`, shared);
  }
  if (hasMalformedBalance) {
    return baseFailure(
      "INVALID_TOKEN_BALANCE",
      "Malformed or missing SPL token balance amount in RPC response (fail-closed).",
      shared
    );
  }
  if (hasOwnerReassignment) {
    return baseFailure(
      "ACCOUNT_OWNER_REASSIGNED",
      "Blocked SPL token account owner reassignment (SetAuthority swap is not accepted as a USDC transfer).",
      shared
    );
  }
  if (!mintAndRecipientOk) {
    return baseFailure(
      "INSUFFICIENT_OR_NO_USDC",
      `No positive net Devnet USDC (${usdcMint.slice(0, 6)}...) inflow detected for merchant wallet ${recipientWallet.slice(0, 6)}... (net delta: ${netReceivedUsdc} USDC).`,
      shared
    );
  }
  if (!amountSufficient) {
    return baseFailure(
      "UNDERPAID_USDC",
      `Underpaid Devnet USDC: received ${netReceivedUsdc} USDC, required at least ${expectedUsdc} USDC.`,
      shared
    );
  }
  if (!memoMatched) {
    return baseFailure(
      memos.length === 0 ? "MEMO_MISSING" : "MEMO_MISMATCH",
      memos.length === 0
        ? `No on-chain SPL Memo instruction found. Expected order memo "${params.orderCode}".`
        : `On-chain SPL Memo did not match order code "${params.orderCode}" (found ${memos.length} memo instruction(s)).`,
      shared
    );
  }
  if (!freshnessOk) {
    return baseFailure(
      "TX_PRECEDES_ORDER",
      "Transaction blockTime predates order creation (historical transaction replay blocked).",
      shared
    );
  }

  return {
    verified: true,
    reasonCode: "VERIFIED",
    reason: `Verified ${netReceivedUsdc} Devnet USDC settled on slot #${params.tx.slot} (${confirmationStatus}) with matching on-chain SPL Memo.`,
    ...shared,
    signature: params.signature,
    expectedMicroUsdc: params.expectedMicroUsdc.toString(),
    expectedUsdc,
    explorerUrl,
  };
}

// ============================================================================
// LIVE SOLANA DEVNET JSON-RPC 2.0 CLIENT
// ============================================================================

const RETRYABLE_RPC_STATUSES = new Set([429, 502, 503, 504]);
const RETRYABLE_JSONRPC_CODES = new Set([429, -32005]);

class NonRetryableRpcError extends Error {}

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function solanaRpcCall<T>(
  method: string,
  params: unknown[] = [],
  options: { timeoutMs?: number; totalTimeoutMs?: number; retries?: number } = {}
): Promise<T> {
  // Keep total retry wall-time safely below Vercel's 10s default Serverless Function timeout
  const totalTimeoutMs = options.totalTimeoutMs ?? 8_000;
  const perAttemptCapMs = options.timeoutMs ?? 4_200;
  const retries = options.retries ?? 1;
  const deadline = Date.now() + totalTimeoutMs;
  let lastError: Error | null = null;

  for (let attempt = 0; attempt <= retries; attempt++) {
    const remainingBeforeAttempt = deadline - Date.now();
    if (remainingBeforeAttempt < 500) {
      throw lastError || new Error("Solana Devnet RPC request timed out");
    }
    const attemptTimeoutMs = Math.min(perAttemptCapMs, remainingBeforeAttempt);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), attemptTimeoutMs);
    try {
      const res = await fetch(appConfig.solana.rpcUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method,
          params,
        }),
        cache: "no-store",
        signal: controller.signal,
      });
      if (!res.ok) {
        const msg = `Solana Devnet RPC HTTP ${res.status}`;
        if (!RETRYABLE_RPC_STATUSES.has(res.status)) {
          throw new NonRetryableRpcError(msg);
        }
        throw new Error(msg);
      }

      const rawJson: unknown = await res.json();
      if (!rawJson || typeof rawJson !== "object" || Array.isArray(rawJson)) {
        throw new NonRetryableRpcError("Solana Devnet RPC returned malformed JSON-RPC envelope");
      }
      const json = rawJson as { result?: T; error?: { code?: number; message?: string } };
      if (json.error) {
        const rpcErrMsg = `Solana RPC error (${json.error.code ?? "unknown"}): ${json.error.message || "RPC failed"}`;
        if (typeof json.error.code === "number" && RETRYABLE_JSONRPC_CODES.has(json.error.code)) {
          throw new Error(rpcErrMsg);
        }
        throw new NonRetryableRpcError(rpcErrMsg);
      }
      return json.result as T;
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Solana Devnet RPC request failed";
      const redactedErr = new Error(redactRpcError(msg));
      lastError = redactedErr;

      if (err instanceof NonRetryableRpcError || attempt >= retries) {
        throw redactedErr;
      }

      const backoffMs = 300 * (attempt + 1);
      if (deadline - Date.now() <= backoffMs + 600) {
        throw redactedErr;
      }
      await sleepMs(backoffMs);
    } finally {
      clearTimeout(timeout);
    }
  }

  throw lastError || new Error("Solana Devnet RPC request failed");
}

export interface DevnetHealthReport {
  ok: boolean;
  network: "devnet";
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

export function buildFallbackDevnetHealth(errorMessage: string): DevnetHealthReport {
  const usdcMint = appConfig.solana.usdcMint;
  const recipientWallet = appConfig.solana.recipientWallet;
  return {
    ok: false,
    network: "devnet",
    rpcProvider: appConfig.solana.rpcProviderLabel,
    slot: 0,
    usdcMint,
    usdcDecimals: USDC_DECIMALS,
    usdcSupplyFormatted: "—",
    recipientWallet,
    recipientConfigured: appConfig.solana.recipientConfigured,
    explorerMintUrl: buildExplorerAddressUrl(usdcMint),
    explorerRecipientUrl: buildExplorerAddressUrl(recipientWallet),
    recentMintSignatures: [],
    checkedAt: new Date().toISOString(),
    error: redactRpcError(errorMessage || "Solana Devnet RPC unreachable"),
  };
}

export async function fetchDevnetHealth(): Promise<DevnetHealthReport> {
  const usdcMint = appConfig.solana.usdcMint;

  // Fetch critical slot + mint status in parallel with non-fatal recent signatures
  // so public Devnet RPC rate-limiting on getSignaturesForAddress(usdcMint) never kills health telemetry.
  const [slot, mintAccount, recentSigs] = await Promise.all([
    solanaRpcCall<number>("getSlot", [{ commitment: "confirmed" }]),
    solanaRpcCall<{
      value?: {
        data?: {
          parsed?: {
            info?: { decimals?: number; supply?: string; isInitialized?: boolean };
            type?: string;
          };
        };
      } | null;
    }>("getAccountInfo", [usdcMint, { encoding: "jsonParsed", commitment: "confirmed" }]),
    solanaRpcCall<
      Array<{
        signature: string;
        slot: number;
        blockTime?: number | null;
        confirmationStatus?: string | null;
        err: unknown;
      }>
    >("getSignaturesForAddress", [usdcMint, { limit: 3, commitment: "confirmed" }], {
      timeoutMs: 4_500,
      retries: 0,
    }).catch(() => []),
  ]);

  const parsedInfo = mintAccount?.value?.data?.parsed?.info;
  const decimals = typeof parsedInfo?.decimals === "number" ? parsedInfo.decimals : USDC_DECIMALS;
  const supplyBig = parseBigIntSafe(parsedInfo?.supply);
  const divisor = decimals > 0 ? 10n ** BigInt(decimals) : 1n;
  const supplyWhole = supplyBig / divisor;

  return {
    ok: Number.isFinite(slot) && slot > 0 && Boolean(parsedInfo?.isInitialized),
    network: "devnet",
    rpcProvider: appConfig.solana.rpcProviderLabel,
    slot,
    usdcMint,
    usdcDecimals: decimals,
    usdcSupplyFormatted: `${supplyWhole.toLocaleString("en-US")} USDC`,
    recipientWallet: appConfig.solana.recipientWallet,
    recipientConfigured: appConfig.solana.recipientConfigured,
    explorerMintUrl: buildExplorerAddressUrl(usdcMint),
    explorerRecipientUrl: buildExplorerAddressUrl(appConfig.solana.recipientWallet),
    recentMintSignatures: (recentSigs || []).map((s) => ({
      signature: s.signature,
      slot: s.slot,
      blockTime: s.blockTime ?? null,
      confirmationStatus: s.confirmationStatus ?? null,
      err: s.err ?? null,
      explorerUrl: buildExplorerTxUrl(s.signature),
    })),
    checkedAt: new Date().toISOString(),
  };
}

export async function verifySolanaPaymentOnChain(params: {
  signature: string;
  recipientWallet?: string;
  usdcMint?: string;
  expectedMicroUsdc: bigint;
  orderCode: string;
  privacyMemoTag?: string;
  reference?: string;
  orderCreatedAtIso?: string;
  requireMemo?: boolean;
  allowPreOrderTx?: boolean;
}): Promise<SolanaPaymentVerificationResult> {
  const signature = params.signature.trim();
  const recipientWallet = (params.recipientWallet || appConfig.solana.recipientWallet).trim();
  const usdcMint = (params.usdcMint || appConfig.solana.usdcMint).trim();

  if (!isValidSolanaSignature(signature)) {
    return evaluateSolanaUsdcPayment({
      signature,
      tx: null,
      signatureStatus: null,
      recipientWallet,
      usdcMint,
      expectedMicroUsdc: params.expectedMicroUsdc,
      orderCode: params.orderCode,
      privacyMemoTag: params.privacyMemoTag,
      reference: params.reference,
      orderCreatedAtIso: params.orderCreatedAtIso,
      requireMemo: params.requireMemo,
      allowPreOrderTx: params.allowPreOrderTx,
    });
  }

  const [statusResp, txResp] = await Promise.all([
    solanaRpcCall<{ value: Array<SolanaSignatureStatus | null> }>("getSignatureStatuses", [
      [signature],
      { searchTransactionHistory: true },
    ]),
    solanaRpcCall<SolanaParsedTransaction | null>("getTransaction", [
      signature,
      {
        encoding: "jsonParsed",
        commitment: "confirmed",
        maxSupportedTransactionVersion: 0,
      },
    ]),
  ]);

  const signatureStatus = statusResp?.value?.[0] ?? null;

  return evaluateSolanaUsdcPayment({
    signature,
    tx: txResp,
    signatureStatus,
    recipientWallet,
    usdcMint,
    expectedMicroUsdc: params.expectedMicroUsdc,
    orderCode: params.orderCode,
    privacyMemoTag: params.privacyMemoTag,
    reference: params.reference,
    orderCreatedAtIso: params.orderCreatedAtIso,
    requireMemo: params.requireMemo,
    allowPreOrderTx: params.allowPreOrderTx,
  });
}

export async function findSignaturesForReference(reference: string, limit = 5): Promise<
  Array<{
    signature: string;
    slot: number;
    err: unknown;
    confirmationStatus: string | null;
    blockTime: number | null;
  }>
> {
  if (!isValidSolanaAddress(reference)) return [];
  const rows = await solanaRpcCall<
    Array<{
      signature: string;
      slot: number;
      err: unknown;
      confirmationStatus?: string | null;
      blockTime?: number | null;
    }>
  >("getSignaturesForAddress", [reference.trim(), { limit: Math.min(Math.max(limit, 1), 10), commitment: "confirmed" }]);

  return (rows || []).map((r) => ({
    signature: r.signature,
    slot: r.slot,
    err: r.err ?? null,
    confirmationStatus: r.confirmationStatus ?? null,
    blockTime: r.blockTime ?? null,
  }));
}

export interface DevnetTxInspectionReport {
  found: boolean;
  signature: string;
  network: "devnet";
  rpcProvider: string;
  slot: number | null;
  blockTime: number | null;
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
    preAmount: string;
    postAmount: string;
    deltaAmount: string;
    formattedDelta: string;
    isDevnetUsdc: boolean;
  }>;
  explorerUrl: string;
}

function formatTokenUnits(raw: bigint, decimals: number): string {
  if (decimals <= 0) return raw.toString();
  const neg = raw < 0n;
  const abs = neg ? -raw : raw;
  const scale = 10n ** BigInt(decimals);
  const whole = abs / scale;
  const frac = (abs % scale).toString().padStart(decimals, "0").replace(/0+$/, "");
  return `${neg ? "-" : ""}${whole.toString()}${frac ? "." + frac : ""}`;
}

export async function inspectDevnetTransaction(signature: string): Promise<DevnetTxInspectionReport> {
  const cleaned = signature.trim();
  if (!isValidSolanaSignature(cleaned)) {
    throw new Error("Invalid Solana transaction signature format (must be 64-byte Base58)");
  }

  const [statusResp, txResp] = await Promise.all([
    solanaRpcCall<{ value: Array<SolanaSignatureStatus | null> }>("getSignatureStatuses", [
      [cleaned],
      { searchTransactionHistory: true },
    ]),
    solanaRpcCall<SolanaParsedTransaction | null>("getTransaction", [
      cleaned,
      {
        encoding: "jsonParsed",
        commitment: "confirmed",
        maxSupportedTransactionVersion: 0,
      },
    ]),
  ]);

  const status = statusResp?.value?.[0] ?? null;
  if (!txResp) {
    return {
      found: false,
      signature: cleaned,
      network: "devnet",
      rpcProvider: appConfig.solana.rpcProviderLabel,
      slot: status?.slot ?? null,
      blockTime: null,
      blockTimeIso: null,
      confirmationStatus: status?.confirmationStatus ?? null,
      executionSuccess: false,
      feeLamports: null,
      payer: null,
      accountCount: 0,
      memos: [],
      tokenDeltas: [],
      explorerUrl: buildExplorerTxUrl(cleaned),
    };
  }

  const keys = extractAccountKeys(txResp);
  const memos = extractMemosFromParsedTx(txResp);
  const deltas = computeTokenBalanceDeltas(txResp);

  return {
    found: true,
    signature: cleaned,
    network: "devnet",
    rpcProvider: appConfig.solana.rpcProviderLabel,
    slot: txResp.slot,
    blockTime: txResp.blockTime ?? null,
    blockTimeIso: typeof txResp.blockTime === "number" ? new Date(txResp.blockTime * 1000).toISOString() : null,
    confirmationStatus: status?.confirmationStatus ?? "confirmed",
    executionSuccess: Boolean(txResp.meta) && txResp.meta?.err === null,
    feeLamports: typeof txResp.meta?.fee === "number" ? txResp.meta.fee : null,
    payer: keys[0] || null,
    accountCount: keys.length,
    memos,
    tokenDeltas: deltas.map((d) => ({
      owner: d.owner,
      mint: d.mint,
      decimals: d.decimals,
      preAmount: d.preAmount.toString(),
      postAmount: d.postAmount.toString(),
      deltaAmount: d.deltaAmount.toString(),
      formattedDelta: formatTokenUnits(d.deltaAmount, d.decimals),
      isDevnetUsdc: d.isDevnetUsdc,
    })),
    explorerUrl: buildExplorerTxUrl(cleaned),
  };
}
