const DEFAULT_SOLANA_DEVNET_RPC = "https://api.devnet.solana.com";
const DEFAULT_SOLANA_DEVNET_USDC_MINT = "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU";
// Valid 32-byte Ed25519 Base58 fallback Devnet demo treasury pubkey (override via NEXT_PUBLIC_SOLANA_RECIPIENT_WALLET)
const DEFAULT_SOLANA_DEVNET_RECIPIENT = "DJgiXo4j9kMWy7Kv28dwzJKv4nMxjjGEw84hVYFYrxpo";

const CONFIG_BASE58_ALPHABET = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
const CONFIG_BASE58_MAP = new Map<string, number>();
for (let i = 0; i < CONFIG_BASE58_ALPHABET.length; i++) {
  CONFIG_BASE58_MAP.set(CONFIG_BASE58_ALPHABET[i], i);
}

function isValidBase58Pubkey32(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 64) return false;
  let leadingZeros = 0;
  while (leadingZeros < trimmed.length && trimmed[leadingZeros] === "1") {
    leadingZeros++;
  }
  let acc = 0n;
  for (let i = 0; i < trimmed.length; i++) {
    const val = CONFIG_BASE58_MAP.get(trimmed[i]);
    if (val === undefined) return false;
    acc = acc * 58n + BigInt(val);
  }
  let byteLen = 0;
  while (acc > 0n) {
    byteLen++;
    acc >>= 8n;
  }
  return leadingZeros + byteLen === 32;
}

function resolveSolanaRpcUrl(raw: string | undefined): string {
  const trimmed = (raw || "").trim();
  if (!trimmed) return DEFAULT_SOLANA_DEVNET_RPC;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return trimmed;
    }
  } catch {
    // Fall back safely on malformed env var
  }
  return DEFAULT_SOLANA_DEVNET_RPC;
}

function resolveSolanaRpcProviderLabel(rawUrl: string): string {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    if (host.includes("helius")) return "Helius Devnet RPC";
    if (host === "api.devnet.solana.com") return "Solana Official Devnet RPC";
    return host;
  } catch {
    return "Solana Devnet RPC";
  }
}

const solanaRpcUrl = resolveSolanaRpcUrl(process.env.SOLANA_RPC_URL);
const rawConfiguredRecipient = (process.env.NEXT_PUBLIC_SOLANA_RECIPIENT_WALLET || "").trim();
const recipientValid = Boolean(rawConfiguredRecipient && isValidBase58Pubkey32(rawConfiguredRecipient));
const rawConfiguredMint = (process.env.NEXT_PUBLIC_SOLANA_USDC_MINT || "").trim();
const mintValid = Boolean(rawConfiguredMint && isValidBase58Pubkey32(rawConfiguredMint));

const vietQrBankId = (process.env.NEXT_PUBLIC_VIETQR_BANK_ID || "MB").trim().toUpperCase();
const vietQrAccountNo = (process.env.NEXT_PUBLIC_VIETQR_ACCOUNT_NO || "0000000000").trim();
const vietQrAccountName = (process.env.NEXT_PUBLIC_VIETQR_ACCOUNT_NAME || "NGUYEN VAN MINH").trim();
const vietQrConfigured = Boolean(
  vietQrBankId &&
    /^[A-Za-z0-9]{6,25}$/.test(vietQrAccountNo) &&
    !/^0+$/.test(vietQrAccountNo)
);

export const appConfig = {
  brandName: (process.env.NEXT_PUBLIC_BRAND_NAME || "DocForge AI").trim(),
  siteUrl: (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").trim().replace(/\/+$/, ""),
  appSecret: (process.env.APP_SECRET || "docforge-dev-secret-change-in-production-32ch").trim(),
  adminPassword: (process.env.ADMIN_PASSWORD || "admin123").trim(),

  geminiApiKey: (process.env.GEMINI_API_KEY || "").trim(),
  geminiModel: (process.env.GEMINI_MODEL || "gemini-3.5-flash-lite").trim(),

  vietqr: {
    bankId: vietQrBankId,
    accountNo: vietQrAccountNo,
    accountName: vietQrAccountName,
    configured: vietQrConfigured,
  },

  solana: {
    network: "devnet" as const,
    rpcUrl: solanaRpcUrl,
    rpcProviderLabel: resolveSolanaRpcProviderLabel(solanaRpcUrl),
    usdcMint: mintValid ? rawConfiguredMint : DEFAULT_SOLANA_DEVNET_USDC_MINT,
    usdcDecimals: 6,
    recipientWallet: recipientValid ? rawConfiguredRecipient : DEFAULT_SOLANA_DEVNET_RECIPIENT,
    recipientConfigured: recipientValid,
    configWarning:
      rawConfiguredRecipient && !recipientValid
        ? "NEXT_PUBLIC_SOLANA_RECIPIENT_WALLET is not a valid 32-byte Base58 Solana address; using fallback demo treasury."
        : null,
    explorerClusterParam: "?cluster=devnet",
  },

  webhooks: {
    cassoSecret: (process.env.CASSO_WEBHOOK_SECRET || "").trim(),
    gumroadSellerId: (process.env.GUMROAD_SELLER_ID || "").trim(),
    gumroadToken: (process.env.GUMROAD_WEBHOOK_TOKEN || "").trim(),
    paypalToken: (process.env.PAYPAL_WEBHOOK_TOKEN || "").trim(),
  },

  globalPayments: {
    gumroadProUrl: (process.env.NEXT_PUBLIC_GUMROAD_PRO_URL || "").trim(),
    gumroadBundleUrl: (process.env.NEXT_PUBLIC_GUMROAD_BUNDLE_URL || "").trim(),
    gumroadAllUrl: (process.env.NEXT_PUBLIC_GUMROAD_ALL_URL || "").trim(),
    paypalMeUrl: (process.env.NEXT_PUBLIC_PAYPAL_ME_URL || "").trim(),
  },

  supabase: {
    url: (process.env.SUPABASE_URL || "").trim().replace(/\/+$/, ""),
    serviceRoleKey: (process.env.SUPABASE_SERVICE_ROLE_KEY || "").trim(),
  },

  finance: {
    monthlyInfraCostVnd: Number(process.env.MONTHLY_INFRA_COST_VND || 0),
    monthlyApiCostVnd: Number(process.env.MONTHLY_API_COST_VND || 0),
    usdToVndRate: Number(process.env.USD_TO_VND_RATE || 25500),
  },
};

export function buildVietQrUrl(params: {
  bankId: string;
  accountNo: string;
  accountName: string;
  amountVnd: number;
  memo: string;
}): string {
  const bank = encodeURIComponent(params.bankId.replace(/[\r\n\t]/g, "").trim());
  const acc = encodeURIComponent(params.accountNo.replace(/[\r\n\t\s]/g, "").trim());
  const amount = Number.isFinite(params.amountVnd) ? Math.max(0, Math.round(params.amountVnd)) : 0;
  const addInfo = encodeURIComponent(params.memo.replace(/[\r\n\t]/g, "").trim().slice(0, 50));
  const accountName = encodeURIComponent(params.accountName.replace(/[\r\n\t]/g, "").trim().slice(0, 70));
  return `https://img.vietqr.io/image/${bank}-${acc}-compact2.png?amount=${amount}&addInfo=${addInfo}&accountName=${accountName}`;
}

export function buildPayPalMeUrl(baseUrl: string, amountUsd: number): string {
  const cleaned = baseUrl.trim().replace(/\/+$/, "");
  if (!cleaned || !Number.isFinite(amountUsd) || amountUsd <= 0) return "";
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== "https:") return "";
    const host = parsed.hostname.toLowerCase();
    if (host !== "paypal.me" && host !== "www.paypal.me" && host !== "paypal.com" && host !== "www.paypal.com") {
      return "";
    }
    return `${cleaned}/${amountUsd.toFixed(2)}USD`;
  } catch {
    return "";
  }
}

export function resolveGumroadUrlForProduct(
  productId: string,
  urls: { gumroadProUrl: string; gumroadBundleUrl: string; gumroadAllUrl: string } = appConfig.globalPayments
): string {
  // Strict 1-to-1 SKU mapping: NEVER fall back across price tiers ($12.99 -> $7.99 -> $4.99)
  // because paying a cheaper Gumroad SKU for a higher-tier order triggers HTTP 422 UNDERPAID.
  if (productId === "pro-pass") return urls.gumroadProUrl || "";
  if (productId === "career-excel-bundle") return urls.gumroadBundleUrl || "";
  if (productId === "automation-blueprint") return urls.gumroadAllUrl || "";
  return "";
}

export function buildGumroadCheckoutUrl(
  baseUrl: string,
  orderCode: string,
  customerEmail = ""
): string {
  const cleaned = (baseUrl || "").trim();
  if (!cleaned) return "";
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol !== "https:") return "";
    const host = parsed.hostname.toLowerCase();
    const isGumroadHost = host === "gumroad.com" || host.endsWith(".gumroad.com");
    if (!isGumroadHost) return "";
    // Reject bare placeholder root URLs like "https://gumroad.com/"
    if (!parsed.pathname || parsed.pathname === "/") return "";
    parsed.searchParams.set("order_code", orderCode);
    if (customerEmail.trim()) {
      parsed.searchParams.set("email", customerEmail.trim());
    }
    return parsed.toString();
  } catch {
    return "";
  }
}
