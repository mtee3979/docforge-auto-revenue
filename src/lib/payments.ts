import crypto from "crypto";
import type { ProductItem } from "./seo";
export {
  VIETQR_BANK_BINS,
  crc16CcittFalse,
  resolveVietQrBankBin,
  buildEmvVietQrPayload,
} from "./vietqr-emv";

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
