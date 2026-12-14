import crypto from "crypto";
import type { ProductItem } from "./seo";

export const ORDER_CODE_STRICT_RE = /^DF[A-Z0-9]{6,16}$/;
const EMAIL_BASIC_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export type PaymentMarket = "VN" | "GLOBAL" | "SOLANA_DEVNET";

const CHAR_TO_MARKET: Record<string, PaymentMarket> = {
  V: "VN",
  G: "GLOBAL",
  S: "SOLANA_DEVNET",
};

const CHAR_TO_PRODUCT: Record<string, string> = {
  P: "pro-pass",
  K: "career-excel-bundle",
  A: "automation-blueprint",
};

// Official NAPAS 6-digit Bank BINs (verified against api.vietqr.io/v2/banks)
export const VIETQR_BANK_BINS: Record<string, string> = {
  MB: "970422",
  MBBANK: "970422",
  VCB: "970436",
  VIETCOMBANK: "970436",
  TCB: "970407",
  TECHCOMBANK: "970407",
  ACB: "970416",
  BIDV: "970418",
  VPB: "970432",
  VPBANK: "970432",
  TPB: "970423",
  TPBANK: "970423",
  VIB: "970441",
  ICB: "970415",
  VIETINBANK: "970415",
  STB: "970403",
  SACOMBANK: "970403",
  HDB: "970437",
  HDBANK: "970437",
  OCB: "970448",
  MSB: "970426",
  SHB: "970443",
  EIB: "970431",
  EXIMBANK: "970431",
  LPB: "970449",
  LPBANK: "970449",
  SEAB: "970440",
  SEABANK: "970440",
  VBA: "970405",
  AGRIBANK: "970405",
  CAKE: "546034",
  TIMO: "963388",
};

/**
 * Constant-time secret comparison using SHA-256 digests so mismatched lengths never leak timing info.
 * Always returns false if `expected` is empty.
 */
export function timingSafeSecretEquals(provided: string, expected: string): boolean {
  const a = String(provided ?? "").trim();
  const b = String(expected ?? "").trim();
  if (!a || !b) return false;
  const hashA = crypto.createHash("sha256").update(a, "utf8").digest();
  const hashB = crypto.createHash("sha256").update(b, "utf8").digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

/**
 * Extracts raw token from `Authorization: Apikey <token>` or `Authorization: Bearer <token>` (case-insensitive).
 */
export function extractAuthHeaderToken(authHeader: string | null | undefined): string {
  const raw = String(authHeader ?? "").trim();
  if (!raw) return "";
  const match = raw.match(/^(?:apikey|bearer)\s+(.+)$/i);
  return match ? match[1].trim() : "";
}

/**
 * Validates webhook secrets fail-closed in production when no secret is configured,
 * while permitting local non-production development when secret env vars are unset.
 */
export function isWebhookSecretValid(params: {
  providedCandidates: Array<string | null | undefined>;
  configuredSecret: string;
  nodeEnv?: string;
}): { ok: boolean; reason?: string } {
  const configured = String(params.configuredSecret ?? "").trim();
  const env = params.nodeEnv ?? process.env.NODE_ENV ?? "development";

  if (!configured) {
    if (env === "production") {
      return { ok: false, reason: "Webhook secret is not configured in production" };
    }
    return { ok: true };
  }

  for (const candidate of params.providedCandidates) {
    if (candidate && timingSafeSecretEquals(candidate, configured)) {
      return { ok: true };
    }
  }
  return { ok: false, reason: "Unauthorized webhook token" };
}

/**
 * Strictly parses a positive finite monetary amount (rejects NaN, Infinity, <=0, malformed text).
 * Accepts numbers (49000, 4.99) and clean numeric strings ("49000", "49,000", "4.99").
 */
export function parseStrictPositiveAmount(raw: unknown): number | null {
  if (typeof raw === "number") {
    return Number.isFinite(raw) && raw > 0 ? raw : null;
  }
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 32) return null;

  let normalized = trimmed;
  if (/^\d{1,3}(?:,\d{3})+(?:\.\d+)?$/.test(trimmed)) {
    normalized = trimmed.replace(/,/g, "");
  } else if (!/^\d+(?:\.\d+)?$/.test(trimmed)) {
    return null;
  }

  const parsed = Number(normalized);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
}

export function isValidOrderCode(code: unknown): boolean {
  if (typeof code !== "string") return false;
  return ORDER_CODE_STRICT_RE.test(code.trim().toUpperCase());
}

/**
 * Decodes market & product tier from typed order codes (DFVP..., DFVK..., DFVA..., DFGP..., DFSP...).
 * Returns null for legacy untyped order codes (e.g., DF29YA8C24E).
 */
export function parseOrderCodeMeta(
  orderCode: string
): { market: PaymentMarket; productId: string } | null {
  const cleaned = String(orderCode ?? "").trim().toUpperCase();
  const match = cleaned.match(/^DF([VGS])([PKA])[A-Z0-9]{5,12}$/);
  if (!match) return null;
  const market = CHAR_TO_MARKET[match[1]];
  const productId = CHAR_TO_PRODUCT[match[2]];
  if (!market || !productId) return null;
  return { market, productId };
}

/**
 * Extracts all DocForge order codes (DF + 8..12 alnum) from bank memos / PayPal notes.
 * Unlike JS `\b`, treats `_`, `.`, `-`, `/`, `:`, and whitespace as valid separators so real VN bank
 * memos like `TT_DFVP1234567_MB`, `MBVCB.123.DFVP1234567.CT`, and human-typed spaced/hyphenated
 * typed codes like `DF VP 1234567` or `DF-VP-1234567` match reliably without substring spoofing.
 */
export function extractOrderCodesFromText(text: unknown): string[] {
  const upper = String(text ?? "").toUpperCase();
  if (!upper) return [];
  const matches: string[] = [];
  const seen = new Set<string>();
  const addCode = (code: string) => {
    if (!seen.has(code)) {
      seen.add(code);
      matches.push(code);
    }
  };

  // Pass 1: clean contiguous order codes (10..14 chars total)
  const re = /(?:^|[^A-Z0-9])(DF[A-Z0-9]{8,12})(?![A-Z0-9])/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(upper)) !== null) {
    addCode(m[1]);
  }

  // Pass 2: spaced or hyphenated typed order codes (e.g., "DF VP 8K3A2B1", "DF-VP-8K3A2B1", "DFVP 8K3A2B1")
  const spacedRe = /(?:^|[^A-Z0-9])DF(?:[\s-]+([VGS])[\s-]*([PKA])[\s-]*|([VGS])([PKA])[\s-]+)([A-Z0-9]{7})(?![A-Z0-9])/g;
  while ((m = spacedRe.exec(upper)) !== null) {
    const mChar = m[1] || m[3];
    const pChar = m[2] || m[4];
    const suffix = m[5];
    if (mChar && pChar && suffix) {
      addCode(`DF${mChar}${pChar}${suffix}`);
    }
  }

  return matches;
}

/**
 * Picks the best candidate order code when a bank memo contains multiple DF... tokens
 * (for example, an unrelated bank trace `DF20261214` preceding the customer's typed `DFVP...` code).
 */
export function selectPreferredOrderCode(
  candidates: string[],
  preferredMarket?: PaymentMarket
): string | null {
  if (!Array.isArray(candidates) || candidates.length === 0) return null;
  if (preferredMarket) {
    const marketTyped = candidates.find((c) => parseOrderCodeMeta(c)?.market === preferredMarket);
    if (marketTyped) return marketTyped;
  }
  const anyTyped = candidates.find((c) => parseOrderCodeMeta(c) !== null);
  if (anyTyped) return anyTyped;
  return candidates[0];
}

/**
 * Exact integer-unit payment sufficiency check (integer VND or integer USD cents).
 */
export function isAmountSufficient(
  paidAmount: number,
  expectedAmount: number,
  currency: "VND" | "USD"
): boolean {
  if (
    !Number.isFinite(paidAmount) ||
    !Number.isFinite(expectedAmount) ||
    paidAmount <= 0 ||
    expectedAmount <= 0
  ) {
    return false;
  }
  if (currency === "VND") {
    return Math.round(paidAmount) >= Math.round(expectedAmount);
  }
  return Math.round(paidAmount * 100) >= Math.round(expectedAmount * 100);
}

/**
 * Resolves the highest-tier catalog product fully covered by a fiat payment amount.
 * Returns null if the amount does not even cover the lowest-priced product.
 */
export function resolveProductForFiatAmount(
  paidAmount: number,
  currency: "VND" | "USD",
  products: ProductItem[]
): ProductItem | null {
  if (!Number.isFinite(paidAmount) || paidAmount <= 0 || !Array.isArray(products) || products.length === 0) {
    return null;
  }
  const sortedDesc = [...products].sort((a, b) =>
    currency === "VND" ? b.priceVnd - a.priceVnd : b.priceUsd - a.priceUsd
  );
  for (const product of sortedDesc) {
    const expected = currency === "VND" ? product.priceVnd : product.priceUsd;
    if (isAmountSufficient(paidAmount, expected, currency)) {
      return product;
    }
  }
  return null;
}

export function validateEmailOptional(raw: unknown): { ok: true; email: string } | { ok: false; error: string } {
  if (raw === undefined || raw === null || raw === "") {
    return { ok: true, email: "" };
  }
  if (typeof raw !== "string") {
    return { ok: false, error: "Email must be a string" };
  }
  const cleaned = raw.trim().slice(0, 120);
  if (!cleaned) return { ok: true, email: "" };
  if (!EMAIL_BASIC_RE.test(cleaned)) {
    return { ok: false, error: "Please enter a valid email address" };
  }
  return { ok: true, email: cleaned };
}

export interface NormalizedBankTx {
  description: string;
  amount: number;
  txId: string;
}

function resolveDeterministicTxId(
  candidates: Array<unknown>,
  fallbackSeed: string
): string {
  for (const c of candidates) {
    if (c !== undefined && c !== null) {
      const s = String(c).trim();
      if (s && s !== "0" && s !== "undefined" && s !== "null") {
        return s.slice(0, 120);
      }
    }
  }
  const digest = crypto.createHash("sha256").update(fallbackSeed, "utf8").digest("hex").slice(0, 16).toUpperCase();
  return `BANK-${digest}`;
}

/**
 * Extracts normalized incoming positive bank transactions from Casso v2, PayOS, or SePay webhook payloads.
 * Strictly drops outgoing transfers, failed PayOS statuses, and zero/negative/NaN amounts.
 */
export function extractBankTransactions(payload: Record<string, unknown>): NormalizedBankTx[] {
  // Format 1: Casso v2 ({ error: 0, data: [{ description, amount, id, tid, when }] })
  if (Array.isArray(payload.data)) {
    if (payload.error !== undefined && Number(payload.error) !== 0) {
      return [];
    }
    const out: NormalizedBankTx[] = [];
    for (const item of payload.data) {
      if (!item || typeof item !== "object" || Array.isArray(item)) continue;
      const tx = item as Record<string, unknown>;
      if (tx.transferType !== undefined && String(tx.transferType).trim().toLowerCase() !== "in") {
        continue;
      }
      if (tx.currency !== undefined && String(tx.currency).trim().toUpperCase() !== "VND") {
        continue;
      }
      const amount = parseStrictPositiveAmount(tx.amount ?? tx.transferAmount);
      if (amount === null) continue;
      const description = `${String(tx.code || "")} ${String(tx.description || tx.content || "")}`.trim();
      const txId = resolveDeterministicTxId(
        [tx.tid, tx.id, tx.reference, tx.referenceCode],
        `casso:${description}:${amount}:${String(tx.when || tx.transactionDate || "")}`
      );
      out.push({ description, amount, txId });
    }
    return out;
  }

  // Format 2: PayOS ({ code: "00", success: true, data: { code: "00", currency: "VND", description, amount, reference, orderCode } })
  if (payload.data && typeof payload.data === "object" && !Array.isArray(payload.data)) {
    if (payload.success === false) return [];
    if (payload.code !== undefined && String(payload.code) !== "00" && String(payload.code) !== "0") {
      return [];
    }
    const d = payload.data as Record<string, unknown>;
    if (d.code !== undefined && String(d.code) !== "00" && String(d.code) !== "0") {
      return [];
    }
    if (d.currency !== undefined && String(d.currency).trim().toUpperCase() !== "VND") {
      return [];
    }
    const amount = parseStrictPositiveAmount(d.amount);
    if (amount === null) return [];
    const description = `${String(d.description || "")} ${String(d.orderCode || "")}`.trim();
    const txId = resolveDeterministicTxId(
      [d.reference, d.paymentLinkId, d.orderCode],
      `payos:${description}:${amount}:${String(d.transactionDateTime || "")}`
    );
    return [{ description, amount, txId }];
  }

  // Format 3: SePay ({ content, code, transferAmount, transferType, id, referenceCode, transactionDate })
  if (
    payload.content !== undefined ||
    payload.transferAmount !== undefined ||
    payload.referenceCode !== undefined
  ) {
    if (payload.transferType !== undefined && String(payload.transferType).trim().toLowerCase() !== "in") {
      return [];
    }
    if (payload.currency !== undefined && String(payload.currency).trim().toUpperCase() !== "VND") {
      return [];
    }
    const amount = parseStrictPositiveAmount(payload.transferAmount ?? payload.amount);
    if (amount === null) return [];
    const description = `${String(payload.code || "")} ${String(payload.content || payload.description || "")}`.trim();
    const txId = resolveDeterministicTxId(
      [payload.referenceCode, payload.id],
      `sepay:${description}:${amount}:${String(payload.transactionDate || "")}`
    );
    return [{ description, amount, txId }];
  }

  return [];
}

/**
 * CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF) per EMVCo QR Specification Section 4.7.14.
 * Standard check value: crc16CcittFalse("123456789") === "29B1".
 */
export function crc16CcittFalse(input: string): string {
  const bytes = Buffer.from(input, "utf8");
  let crc = 0xffff;
  for (let i = 0; i < bytes.length; i++) {
    crc ^= bytes[i] << 8;
    for (let bit = 0; bit < 8; bit++) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}

function emvTlv(tag: string, value: string): string {
  const byteLen = Buffer.byteLength(value, "utf8");
  if (byteLen > 99) {
    throw new Error(`EMV TLV tag ${tag} exceeds 99 bytes`);
  }
  return `${tag}${String(byteLen).padStart(2, "0")}${value}`;
}

export function resolveVietQrBankBin(bankId: string): string | null {
  const cleaned = String(bankId ?? "").trim().toUpperCase();
  if (!cleaned) return null;
  if (/^\d{6}$/.test(cleaned)) return cleaned;
  return VIETQR_BANK_BINS[cleaned] || null;
}

/**
 * Generates an official NAPAS247 EMVCo VietQR payload string (QRIBFTTA, VND=704, Country=VN, CRC-16/CCITT-FALSE)
 * so checkout can render a 100% locally generated scannable VietQR PNG fallback & mobile gallery download
 * even if img.vietqr.io is temporarily unreachable.
 */
export function buildEmvVietQrPayload(params: {
  bankId: string;
  accountNo: string;
  amountVnd: number;
  memo?: string;
}): string | null {
  const bin = resolveVietQrBankBin(params.bankId);
  const accountNo = String(params.accountNo ?? "").replace(/\s+/g, "").trim();
  if (!bin || !/^[A-Za-z0-9]{4,32}$/.test(accountNo) || /^0+$/.test(accountNo)) {
    return null;
  }

  const amount = Number.isFinite(params.amountVnd) ? Math.max(0, Math.round(params.amountVnd)) : 0;
  const safeMemo = String(params.memo ?? "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^A-Za-z0-9 _.-]/g, "")
    .trim()
    .slice(0, 50);

  const beneficiary = emvTlv("00", bin) + emvTlv("01", accountNo);
  const napasAccountInfo =
    emvTlv("00", "A000000727") + emvTlv("01", beneficiary) + emvTlv("02", "QRIBFTTA");

  let payload =
    emvTlv("00", "01") + // Payload Format Indicator
    emvTlv("01", amount > 0 ? "12" : "11") + // 12 = Dynamic QR, 11 = Static QR
    emvTlv("38", napasAccountInfo) + // NAPAS247 Consumer Account Information
    emvTlv("53", "704"); // ISO 4217 Currency: VND

  if (amount > 0) {
    payload += emvTlv("54", String(amount));
  }
  payload += emvTlv("58", "VN");

  if (safeMemo) {
    payload += emvTlv("62", emvTlv("08", safeMemo));
  }

  const withoutCrc = `${payload}6304`;
  return `${withoutCrc}${crc16CcittFalse(withoutCrc)}`;
}

/**
 * Neutralizes OWASP CSV Formula Injection (=, +, -, @, tab, CR/LF, invisible/full-width prefixes)
 * and applies RFC-4180 quoting for safe Excel export.
 */
export function sanitizeCsvCell(value: unknown): string {
  let str = String(value ?? "");
  const trimmedLeading = str.replace(/^[\s\u200B-\u200F\u202A-\u202E\uFEFF]+/, "");
  const isNegativeNum = /^-\d+(?:\.\d+)?$/.test(trimmedLeading);
  if (
    !isNegativeNum &&
    (/^[=+\-@\t\r\n＝＋－＠]/.test(str) || /^[=+\-@＝＋－＠]/.test(trimmedLeading))
  ) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}
