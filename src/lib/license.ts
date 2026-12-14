import crypto from "crypto";
import { appConfig } from "./config";

const PRODUCT_CODE_MAP: Record<string, string> = {
  "pro-pass": "PRO",
  "career-excel-bundle": "KIT",
  "automation-blueprint": "ALL",
};

const CODE_TO_PRODUCT_MAP: Record<string, string> = {
  PRO: "pro-pass",
  KIT: "career-excel-bundle",
  ALL: "automation-blueprint",
};

function signPayload(payload: string): string {
  return crypto
    .createHmac("sha256", appConfig.appSecret)
    .update(payload)
    .digest("hex")
    .slice(0, 8)
    .toUpperCase();
}

const MARKET_CODE_MAP: Record<"VN" | "GLOBAL" | "SOLANA_DEVNET", string> = {
  VN: "V",
  GLOBAL: "G",
  SOLANA_DEVNET: "S",
};

const PRODUCT_CHAR_MAP: Record<string, string> = {
  "pro-pass": "P",
  "career-excel-bundle": "K",
  "automation-blueprint": "A",
};

// Unambiguous human-friendly Base32 alphabet (omits 0/O and 1/I so bank memos & PayPal notes avoid typos)
const ORDER_CODE_ALPHABET = "23456789ABCDEFGHJKLMNPQRSTUVWXYZ";

function randomOrderSuffix(length: number): string {
  const bytes = crypto.randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) {
    out += ORDER_CODE_ALPHABET[bytes[i] & 31];
  }
  return out;
}

export function generateOrderCode(
  market?: "VN" | "GLOBAL" | "SOLANA_DEVNET",
  productId?: string
): string {
  if (market && productId && MARKET_CODE_MAP[market] && PRODUCT_CHAR_MAP[productId]) {
    const mChar = MARKET_CODE_MAP[market];
    const pChar = PRODUCT_CHAR_MAP[productId];
    const ts = Date.now();
    const timePart =
      ORDER_CODE_ALPHABET[(ts >> 5) & 31] + ORDER_CODE_ALPHABET[ts & 31];
    const random = randomOrderSuffix(5);
    // 11 chars: DF + market(V|G|S) + tier(P|K|A) + time2 + rand5 (matches ^DF[A-Z0-9]{8,12}$, no 0/O/1/I)
    return `DF${mChar}${pChar}${timePart}${random}`;
  }
  const random = crypto.randomBytes(3).toString("hex").toUpperCase();
  const timePart = Date.now().toString(36).slice(-3).toUpperCase();
  return `DF${timePart}${random}`;
}

export function generateLicenseKey(productId: string, orderCode: string): string {
  const tier = PRODUCT_CODE_MAP[productId] || "PRO";
  const nonce = crypto
    .createHash("sha256")
    .update(`${orderCode}:${productId}:${appConfig.appSecret}`)
    .digest("hex")
    .slice(0, 6)
    .toUpperCase();
  const payload = `DFPRO-${tier}-${nonce}`;
  const sig = signPayload(payload);
  return `${payload}-${sig}`;
}

export function verifyLicenseKeyCrypto(licenseKey: string): {
  valid: boolean;
  productId: string | null;
  tier: string | null;
} {
  const cleaned = String(licenseKey ?? "").trim().toUpperCase();
  const match = cleaned.match(/^DFPRO-(PRO|KIT|ALL)-([A-F0-9]{6})-([A-F0-9]{8})$/);
  if (!match) {
    return { valid: false, productId: null, tier: null };
  }
  const [, tier, nonce, sig] = match;
  const expected = signPayload(`DFPRO-${tier}-${nonce}`);
  const sigBuf = Buffer.from(sig, "utf8");
  const expectedBuf = Buffer.from(expected, "utf8");
  const valid =
    sigBuf.length === expectedBuf.length &&
    crypto.timingSafeEqual(sigBuf, expectedBuf);
  return {
    valid,
    productId: valid ? CODE_TO_PRODUCT_MAP[tier] || "pro-pass" : null,
    tier: valid ? tier : null,
  };
}
