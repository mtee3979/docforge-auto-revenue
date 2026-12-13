export const appConfig = {
  brandName: process.env.NEXT_PUBLIC_BRAND_NAME || "DocForge AI",
  siteUrl: (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, ""),
  appSecret: process.env.APP_SECRET || "docforge-dev-secret-change-in-production-32ch",
  adminPassword: process.env.ADMIN_PASSWORD || "admin123",

  geminiApiKey: process.env.GEMINI_API_KEY || "",
  geminiModel: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",

  vietqr: {
    bankId: process.env.NEXT_PUBLIC_VIETQR_BANK_ID || "MB",
    accountNo: process.env.NEXT_PUBLIC_VIETQR_ACCOUNT_NO || "0000000000",
    accountName: process.env.NEXT_PUBLIC_VIETQR_ACCOUNT_NAME || "NGUYEN VAN MINH",
  },

  webhooks: {
    cassoSecret: process.env.CASSO_WEBHOOK_SECRET || "",
    gumroadSellerId: process.env.GUMROAD_SELLER_ID || "",
    gumroadToken: process.env.GUMROAD_WEBHOOK_TOKEN || "",
    paypalToken: process.env.PAYPAL_WEBHOOK_TOKEN || "",
  },

  globalPayments: {
    gumroadProUrl: process.env.NEXT_PUBLIC_GUMROAD_PRO_URL || "",
    gumroadBundleUrl: process.env.NEXT_PUBLIC_GUMROAD_BUNDLE_URL || "",
    paypalMeUrl: process.env.NEXT_PUBLIC_PAYPAL_ME_URL || "",
  },

  supabase: {
    url: (process.env.SUPABASE_URL || "").replace(/\/$/, ""),
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY || "",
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
  const bank = encodeURIComponent(params.bankId.trim());
  const acc = encodeURIComponent(params.accountNo.trim());
  const amount = Math.max(0, Math.round(params.amountVnd));
  const addInfo = encodeURIComponent(params.memo.trim());
  const accountName = encodeURIComponent(params.accountName.trim());
  return `https://img.vietqr.io/image/${bank}-${acc}-compact2.png?amount=${amount}&addInfo=${addInfo}&accountName=${accountName}`;
}
