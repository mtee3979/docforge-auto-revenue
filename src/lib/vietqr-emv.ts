// Pure TypeScript browser- & Node-safe NAPAS247 EMVCo VietQR payload & CRC-16/CCITT-FALSE builder
// Zero Node built-in dependencies so both client components (Invoice Generator) and server APIs share identical logic.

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

const utf8Encoder = new TextEncoder();

/**
 * CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF) per EMVCo QR Specification Section 4.7.14.
 * Standard check value: crc16CcittFalse("123456789") === "29B1".
 */
export function crc16CcittFalse(input: string): string {
  const bytes = utf8Encoder.encode(input);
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
  const byteLen = utf8Encoder.encode(value).length;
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
 * for scannable offline fallback PNG generation in checkout & freelance invoices.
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
