// Single source of truth for DocForge AI 4-tier entitlements (FREE -> PRO -> KIT -> ALL)
// Browser-safe (zero Node built-ins) so client components, API routes, tools-engine & MCP share exact rules.

export type PaidTier = "PRO" | "KIT" | "ALL";
export type PlanTier = "FREE" | PaidTier;

export const TIER_RANK: Record<PlanTier, number> = {
  FREE: 0,
  PRO: 1,
  KIT: 2,
  ALL: 3,
};

const PRODUCT_TO_TIER: Record<string, PaidTier> = {
  "pro-pass": "PRO",
  "career-excel-bundle": "KIT",
  "automation-blueprint": "ALL",
};

const TIER_TO_PRODUCT: Record<PaidTier, string> = {
  PRO: "pro-pass",
  KIT: "career-excel-bundle",
  ALL: "automation-blueprint",
};

export function normalizeTier(raw: unknown): PlanTier {
  if (raw === true) return "PRO";
  if (raw === false || raw === null || raw === undefined) return "FREE";
  const upper = String(raw).trim().toUpperCase();
  if (upper === "ALL") return "ALL";
  if (upper === "KIT") return "KIT";
  if (upper === "PRO") return "PRO";
  return "FREE";
}

export function hasTierAccess(userTier: unknown, requiredTier: PlanTier): boolean {
  const actual = normalizeTier(userTier);
  return TIER_RANK[actual] >= TIER_RANK[requiredTier];
}

export function getTierForProductId(productId: string): PaidTier {
  return PRODUCT_TO_TIER[productId] || "PRO";
}

export function getProductIdForTier(tier: PaidTier): string {
  return TIER_TO_PRODUCT[tier];
}

export function getNextUpgradeProductId(currentTier: PlanTier): string | null {
  if (currentTier === "FREE") return "pro-pass";
  if (currentTier === "PRO") return "career-excel-bundle";
  if (currentTier === "KIT") return "automation-blueprint";
  return null;
}

export function getTierDisplayName(tier: PlanTier, locale: "vi" | "en"): string {
  if (tier === "ALL") {
    return locale === "vi" ? "ALL • Playbook Toàn diện" : "ALL • Automation Playbook";
  }
  if (tier === "KIT") {
    return locale === "vi" ? "KIT • Sự nghiệp & Bảng tính" : "KIT • Career & Sheets Pro";
  }
  if (tier === "PRO") {
    return locale === "vi" ? "PRO • Mở khóa 4 Công cụ" : "PRO • Unlimited Tools";
  }
  return locale === "vi" ? "Miễn phí" : "Free";
}

export interface TierEntitlements {
  tier: PlanTier;
  rank: number;
  productId: string | null;
  nextUpgradeProductId: string | null;
  ats: {
    maxMissingKeywords: number | null;
    maxSuggestions: number | null;
    exportTxt: boolean;
    sectionAudit: boolean;
    weakPhraseDetector: boolean;
    dynamicXyzBullets: boolean;
    exportMarkdown: boolean;
    multiJdBatch: boolean;
    maxBatchJds: number;
    recruiterPitch: boolean;
    exportJson: boolean;
  };
  csv: {
    maxRows: number;
    emailTypoFix: boolean;
    owaspGuard: boolean;
    columnProfiler: boolean;
    keyColumnDedup: boolean;
    exportJson: boolean;
    exportAuditMarkdown: boolean;
    filterAndSplitExport: boolean;
    automationRecordsJson: boolean;
  };
  quiz: {
    maxQuestions: number | null;
    exportAnkiBasic: boolean;
    exportAnkiCloze: boolean;
    flashcardFlipMode: boolean;
    retryMissedMode: boolean;
    exportAnkiReversed: boolean;
    exportStudySheetMd: boolean;
    timedExamMode: boolean;
    exportExamAnswerKeyMd: boolean;
    exportLmsJson: boolean;
  };
  invoice: {
    watermarkFree: boolean;
    offlineVietQrFallback: boolean;
    multiCurrency: boolean;
    customTermsAndDeposit: boolean;
    maxSavedPresets: number;
    exportCsv: boolean;
    standaloneHtmlExport: boolean;
    milestoneSplitBilling: boolean;
    exportAccountingJson: boolean;
  };
  deliverableCount: number;
}

const DELIVERABLE_COUNTS: Record<PlanTier, number> = {
  FREE: 0,
  PRO: 2,
  KIT: 5,
  ALL: 9,
};

export function getTierEntitlements(rawTier: unknown): TierEntitlements {
  const tier = normalizeTier(rawTier);
  const rank = TIER_RANK[tier];
  const isPro = rank >= TIER_RANK.PRO;
  const isKit = rank >= TIER_RANK.KIT;
  const isAll = rank >= TIER_RANK.ALL;

  return {
    tier,
    rank,
    productId: tier === "FREE" ? null : TIER_TO_PRODUCT[tier],
    nextUpgradeProductId: getNextUpgradeProductId(tier),
    ats: {
      maxMissingKeywords: isPro ? null : 5,
      maxSuggestions: isPro ? null : 2,
      exportTxt: isPro,
      sectionAudit: isKit,
      weakPhraseDetector: isKit,
      dynamicXyzBullets: isKit,
      exportMarkdown: isKit,
      multiJdBatch: isAll,
      maxBatchJds: isAll ? 5 : 1,
      recruiterPitch: isAll,
      exportJson: isAll,
    },
    csv: {
      maxRows: isPro ? 10_000 : 50,
      emailTypoFix: true,
      owaspGuard: true,
      columnProfiler: isKit,
      keyColumnDedup: isKit,
      exportJson: isKit,
      exportAuditMarkdown: isKit,
      filterAndSplitExport: isAll,
      automationRecordsJson: isAll,
    },
    quiz: {
      maxQuestions: isPro ? null : 5,
      exportAnkiBasic: isPro,
      exportAnkiCloze: isPro,
      flashcardFlipMode: isKit,
      retryMissedMode: isKit,
      exportAnkiReversed: isKit,
      exportStudySheetMd: isKit,
      timedExamMode: isAll,
      exportExamAnswerKeyMd: isAll,
      exportLmsJson: isAll,
    },
    invoice: {
      watermarkFree: isPro,
      offlineVietQrFallback: true,
      multiCurrency: isKit,
      customTermsAndDeposit: isKit,
      maxSavedPresets: isAll ? 10 : isKit ? 5 : 0,
      exportCsv: isKit,
      standaloneHtmlExport: isAll,
      milestoneSplitBilling: isAll,
      exportAccountingJson: isAll,
    },
    deliverableCount: DELIVERABLE_COUNTS[tier],
  };
}
