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

export function generateOrderCode(): string {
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
