// ============================================================================
// CỖ MÁY 4 — SIX SIGMA (6σ DMAIC) BOUNTY & FREELANCE OPPORTUNITY ENGINE
// Single Source of Truth shared by GitHub Actions Bot, Dashboard API, & Audit
// ============================================================================

export type OpportunityTrack = "BOUNTY" | "FREELANCE_GIG";
export type OpportunityStatus = "QUALIFIED" | "IN_PROGRESS" | "SUBMITTED" | "WON" | "DISMISSED";
export type OpportunityTier = "GOLD" | "SILVER" | "REJECTED";

export type DefectCode =
  | "DEFECT_URL_UNSAFE"
  | "DEFECT_SCAM_OR_UNPAID"
  | "DEFECT_NON_CASH_REWARD"
  | "DEFECT_BOT_SPAM_TRAP"
  | "DEFECT_OVERSUBSCRIBED"
  | "DEFECT_FOR_HIRE_SELF_PROMO"
  | "DEFECT_FULLTIME_NON_FREELANCE"
  | "DEFECT_ASSIGNED_OR_CLOSED"
  | "DEFECT_EXPIRED_STALE"
  | "DEFECT_UNMATCHED_STACK"
  | "DEFECT_LOW_CTQ"
  | "DEFECT_DUPLICATE";

export interface RawOpportunityCandidate {
  id: string;
  track: OpportunityTrack;
  source: string;
  title: string;
  body: string;
  url: string;
  publishedAt: string; // ISO date string (must be created_at, never updated_at)
  rewardUsdHint?: number;
  repoStars?: number;
  repoOpenIssues?: number;
  repoOpenPrs?: number;
  linkedPrCount?: number;
  repoLastPushDaysAgo?: number;
  isEscrowVerified?: boolean;
  commentCount?: number;
  isOpen?: boolean;
  isLocked?: boolean;
  isAssigned?: boolean;
  labels?: string[];
}

export interface CtqBreakdown {
  rewardClarity: number; // 0-20
  freshnessLowCompetition: number; // 0-20
  aiSolvability: number; // 0-20
  scopeClarity: number; // 0-15
  payerCredibility: number; // 0-15
  paymentFit: number; // 0-10
  total: number; // 0-100
}

export interface QualifiedOpportunity {
  id: string;
  track: OpportunityTrack;
  tier: "GOLD" | "SILVER";
  source: string;
  title: string;
  url: string;
  publishedAt: string;
  discoveredAt: string;
  estimatedRewardUsd: number | null;
  rewardLabel: string;
  matchedSkills: string[];
  ctq: CtqBreakdown;
  blueprintSummary: string;
  proposalOrPrompt: string;
  recommendedQuoteUsd?: number;
  status: OpportunityStatus;
  aiEngine: string;
}

export interface EvaluationOutcome {
  passed: boolean;
  defectCode?: DefectCode;
  defectReason?: string;
  tier: OpportunityTier;
  ctq: CtqBreakdown;
  estimatedRewardUsd: number | null;
  matchedSkills: string[];
}

export interface SixSigmaSpcRecord {
  runId: string;
  timestamp: string;
  mode: string;
  totalScanned: number;
  bountiesScanned: number;
  gigsScanned: number;
  passedGold: number;
  passedSilver: number;
  rejectedCount: number;
  firstPassYieldPct: number;
  pipelineValueUsd: number;
  defectPareto: Record<string, number>;
  auditGateStatus: "PASS" | "FAIL";
}

// Gate P1: Strict HTTPS allowlist (blocks javascript:, phishing, redirect wrappers)
const ALLOWED_HOSTS = new Set([
  "github.com",
  "www.github.com",
  "opire.dev",
  "app.opire.dev",
  "earn.superteam.fun",
  "superteam.fun",
  "task-bounty.com",
  "algora.io",
  "console.algora.io",
  "polar.sh",
  "news.ycombinator.com",
  "reddit.com",
  "www.reddit.com",
  "old.reddit.com",
  "remoteok.com",
  "weworkremotely.com",
  "jobicy.com",
  "remotive.com",
]);

// Known AI-bot spam farms, benchmark traps, and testnet demo repos (verified 2026-12-13)
export const BLOCKED_REPO_PATTERNS: RegExp[] = [
  /github\.com\/claude-builders-bounty\//i,
  /github\.com\/SecureBananaLabs\/bug-bounty/i,
  /github\.com\/bshelby88\/raen-bounties/i,
  /github\.com\/BrianSeong99\/journeyman/i,
  /github\.com\/[^/]+\/bounty-plaza\b/i,
];

const PROMPT_INJECTION_OR_BOT_FARM_REGEX =
  /(only\s+to\s+the\s+creator\s+of\s+this\s+issue|please\s+create\s+another\s+issue\s+with\s+the\s+same\s+contents|reissue\s+via\s+#\d+|star\s+https?:\/\/github\.com\/[^\s]+.*create\s+another\s+issue)/i;

const NON_CASH_REWARD_PATTERNS: RegExp[] = [
  /\bno\s+usdc(\s+payment)?\s+(is\s+)?(promised|implied|offered|provided)\b/i,
  /\b(testnet\s+usdc|sepolia|devnet\s+tokens?|arc\s+testnet|0\.000\d+\s*usdc)\b/i,
  /\b(30[\s-]?day\s+free.*dev\s+key|reward\s+is.*api\s+key|dev\s+key\s+only|credits?\s+only|points?\s+only|swag\s+only|merch\s+only)\b/i,
];

const SCAM_OR_UNPAID_PATTERNS: RegExp[] = [
  /\b(unpaid|no\s+pay|volunteer\s+only|for\s+exposure|revenue\s+share\s+only|rev[\s-]?share\s+only|equity\s+only|0\s*usd|\$0\b)/i,
  /\b(crypto\s+pump|guaranteed\s+profit|whatsapp\s+me\s+for\s+easy\s+money|telegram\s+task\s+scam|buy\s+upwork\s+account|rent\s+upwork|fake\s+reviews?|click\s+farm|captcha\s+solving|mlm|ponzi)\b/i,
  /\b(nsfw|onlyfans|adult\s+content|gambling\s+bot|cheat\s+engine|hack\s+account|ddos|malware|phishing)\b/i,
];

const FOR_HIRE_SELF_PROMO_REGEX =
  /^\s*(\[for\s+hire\]|for\s+hire\b|seeking\s+work\b|i\s+am\s+a\s+freelancer\s+looking\s+for\s+work|available\s+for\s+hire)/i;

const HIRING_SIGNAL_REGEX =
  /\b(\[hiring\]|hiring|looking\s+for|need\s+a|need\s+someone|seeking\s+a|budget|paying|contract|freelance|developer\s+needed|engineer\s+needed|bounty|reward)\b/i;

const STACK_KEYWORDS: Array<{ label: string; regex: RegExp; weight: number }> = [
  { label: "TypeScript/JS", regex: /\b(typescript|javascript|node\.?js|next\.?js|react|vue|tailwind|frontend|full[\s-]?stack)\b/i, weight: 5 },
  { label: "Python/Automation", regex: /\b(python|script|automation|scraping|scraper|playwright|puppeteer|cron|workflow|bot|n8n|zapier)\b/i, weight: 5 },
  { label: "Excel/CSV/Data", regex: /\b(excel|csv|spreadsheet|google\s+sheets|data\s+clean|etl|sql|postgres|supabase|dashboard|analytics|kpi)\b/i, weight: 5 },
  { label: "API/Backend/Webhook", regex: /\b(api|rest|graphql|webhook|stripe|paypal|payment|saas|auth|cli|sdk|bug\s+fix|issue|refactor)\b/i, weight: 4 },
  { label: "AI/LLM/Agent", regex: /\b(ai|llm|openai|gemini|claude|rag|chatbot|mcp|agent|prompt)\b/i, weight: 4 },
  { label: "Docs/QA/Testing", regex: /\b(documentation|unit\s+test|e2e|jest|vitest|audit|security|seo|landing\s+page)\b/i, weight: 3 },
];

const BLOCKED_ON_SITE_REGEX =
  /\b(on[\s-]?site\s+only|must\s+relocate|us\s+citizens?\s+only|security\s+clearance|physical\s+installation|warehouse\s+shift|forklift|driver\s+license)\b/i;

const FULLTIME_CORPORATE_TITLE_REGEX =
  /\b(staff\s+engineer|principal\s+engineer|distinguished\s+engineer|vp\s+of|vice\s+president|director\s+of|head\s+of|project\s+manager|program\s+manager|product\s+manager|account\s+executive|sales\s+manager|call\s+routing|contact\s+center|commercialization|recruiter|human\s+resources|customer\s+support|customer\s+service|call\s+center|virtual\s+assistant|copywriter|content\s+writer|ghostwriter|translator|proofreader|tutor)\b/i;

export function isSafeOpportunityUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(String(rawUrl || "").trim());
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    return ALLOWED_HOSTS.has(host);
  } catch {
    return false;
  }
}

export function extractRewardUsd(text: string, labels: string[] = [], hint?: number): number | null {
  if (typeof hint === "number" && Number.isFinite(hint) && hint >= 10 && hint <= 50000) {
    return Math.round(hint);
  }
  const combined = `${labels.join(" ")} ${text}`.slice(0, 6000);
  const candidates: number[] = [];

  // Matches $50, $1,250, $500 USD, USD 300, 250 USD, €200 (approx 1.08x)
  for (const m of combined.matchAll(/(?:\$|USD\s*)((?:\d{1,3}(?:,\d{3})+)|\d{2,5})(?:\.\d{1,2})?(?!\s*(?:k\s*users|stars|views|downloads))/gi)) {
    const n = Number(m[1].replace(/,/g, ""));
    if (Number.isFinite(n) && n >= 15 && n <= 25000) candidates.push(n);
  }
  for (const m of combined.matchAll(/\b((?:\d{1,3}(?:,\d{3})+)|\d{2,5})\s*(?:USD|USDC|USDT)\b/gi)) {
    const n = Number(m[1].replace(/,/g, ""));
    if (Number.isFinite(n) && n >= 15 && n <= 25000) candidates.push(n);
  }
  for (const m of combined.matchAll(/€\s*((?:\d{1,3}(?:,\d{3})+)|\d{2,5})/g)) {
    const n = Math.round(Number(m[1].replace(/,/g, "")) * 1.08);
    if (Number.isFinite(n) && n >= 15 && n <= 25000) candidates.push(n);
  }

  if (candidates.length === 0) return null;
  // Conservative median/lower-high pick (avoid picking huge unrelated revenue numbers in prose)
  candidates.sort((a, b) => a - b);
  return candidates[0];
}

export function extractMatchedSkills(text: string): { skills: string[]; score: number } {
  const skills: string[] = [];
  let rawScore = 0;
  for (const item of STACK_KEYWORDS) {
    if (item.regex.test(text)) {
      skills.push(item.label);
      rawScore += item.weight;
    }
  }
  return { skills, score: Math.min(20, rawScore * 2) };
}

export function evaluateCandidateSixSigma(
  candidate: RawOpportunityCandidate,
  nowMs = Date.now()
): EvaluationOutcome {
  const emptyCtq: CtqBreakdown = {
    rewardClarity: 0,
    freshnessLowCompetition: 0,
    aiSolvability: 0,
    scopeClarity: 0,
    payerCredibility: 0,
    paymentFit: 0,
    total: 0,
  };

  const title = String(candidate.title || "").trim();
  const body = String(candidate.body || "").trim();
  const fullText = `${title}\n${body}`;
  const labels = Array.isArray(candidate.labels) ? candidate.labels : [];

  // POKA-YOKE GATE P1: Strict URL allowlist
  if (!isSafeOpportunityUrl(candidate.url)) {
    return {
      passed: false,
      defectCode: "DEFECT_URL_UNSAFE",
      defectReason: `URL rejected by HTTPS host allowlist: ${candidate.url}`,
      tier: "REJECTED",
      ctq: emptyCtq,
      estimatedRewardUsd: null,
      matchedSkills: [],
    };
  }

  // POKA-YOKE GATE P2A: Self-promotion [For Hire] veto (on freelance gigs)
  if (candidate.track === "FREELANCE_GIG" && FOR_HIRE_SELF_PROMO_REGEX.test(title)) {
    return {
      passed: false,
      defectCode: "DEFECT_FOR_HIRE_SELF_PROMO",
      defectReason: "Post is a freelancer advertising themselves ([For Hire]), not a paying buyer.",
      tier: "REJECTED",
      ctq: emptyCtq,
      estimatedRewardUsd: null,
      matchedSkills: [],
    };
  }

  // POKA-YOKE GATE P2B: Anti-Scam / Unpaid / On-site Veto
  if (SCAM_OR_UNPAID_PATTERNS.some((rx) => rx.test(fullText)) || BLOCKED_ON_SITE_REGEX.test(fullText)) {
    return {
      passed: false,
      defectCode: "DEFECT_SCAM_OR_UNPAID",
      defectReason: "Triggered unpaid, scam, prohibited, or on-site-only Poka-Yoke filter.",
      tier: "REJECTED",
      ctq: emptyCtq,
      estimatedRewardUsd: null,
      matchedSkills: [],
    };
  }

  // POKA-YOKE GATE P2D: Anti-Bot-Spam / Prompt-Injection / Benchmark-Farm Veto (6σ Gate v2)
  const isBlockedRepo = BLOCKED_REPO_PATTERNS.some((rx) => rx.test(candidate.url));
  const isPromptInjectionTrap = PROMPT_INJECTION_OR_BOT_FARM_REGEX.test(fullText);
  const openPrs = typeof candidate.repoOpenPrs === "number" ? candidate.repoOpenPrs : 0;
  const openIssues = typeof candidate.repoOpenIssues === "number" ? candidate.repoOpenIssues : 0;
  const stars = typeof candidate.repoStars === "number" ? candidate.repoStars : 0;
  const isSpamFloodedRepo =
    candidate.track === "BOUNTY" &&
    (openPrs > 50 ||
      openIssues > 1000 && stars < 500 ||
      (openIssues > 500 && stars < 100));
  if (isBlockedRepo || isPromptInjectionTrap || isSpamFloodedRepo) {
    return {
      passed: false,
      defectCode: "DEFECT_BOT_SPAM_TRAP",
      defectReason: isBlockedRepo
        ? "Repository is on the verified bot-spam / benchmark trap blocklist."
        : isPromptInjectionTrap
        ? "Issue body contains prompt-injection or recursive issue-spam farm instructions."
        : `Bot-flooded repository rejected (openPrs=${openPrs}, openIssues=${openIssues}, stars=${stars}).`,
      tier: "REJECTED",
      ctq: emptyCtq,
      estimatedRewardUsd: null,
      matchedSkills: [],
    };
  }

  // POKA-YOKE GATE P2E: Non-Cash / Testnet / Dev-Key-Only Veto (6σ Cash Gate)
  if (candidate.track === "BOUNTY" && NON_CASH_REWARD_PATTERNS.some((rx) => rx.test(fullText))) {
    return {
      passed: false,
      defectCode: "DEFECT_NON_CASH_REWARD",
      defectReason: "Reward is non-cash (testnet tokens, dev key, points-only, or explicit no-USDC disclaimer).",
      tier: "REJECTED",
      ctq: emptyCtq,
      estimatedRewardUsd: null,
      matchedSkills: [],
    };
  }

  // POKA-YOKE GATE P2C: Reject Full-Time Corporate Salaried Roles & Non-Tech Copywriting masquerading as Gigs
  if (candidate.track === "FREELANCE_GIG") {
    const isCorporateTitle = FULLTIME_CORPORATE_TITLE_REGEX.test(title);
    const isNonTechWritingUrl = /remotive\.com\/remote-jobs\/writing\//i.test(candidate.url);
    const hasAnnualSalaryHint =
      typeof candidate.rewardUsdHint === "number" && candidate.rewardUsdHint > 5000;
    if (isCorporateTitle || isNonTechWritingUrl || hasAnnualSalaryHint) {
      return {
        passed: false,
        defectCode: "DEFECT_FULLTIME_NON_FREELANCE",
        defectReason: "Full-time corporate/managerial/copywriting role or annual salary listing (not an actionable AI software gig).",
        tier: "REJECTED",
        ctq: emptyCtq,
        estimatedRewardUsd: null,
        matchedSkills: [],
      };
    }
  }

  // POKA-YOKE GATE P3A: Closed / Locked / Assigned Bounty Veto
  if (
    candidate.track === "BOUNTY" &&
    (candidate.isOpen === false || candidate.isLocked === true || candidate.isAssigned === true)
  ) {
    return {
      passed: false,
      defectCode: "DEFECT_ASSIGNED_OR_CLOSED",
      defectReason: "Bounty issue is closed, locked, or already assigned to another contributor.",
      tier: "REJECTED",
      ctq: emptyCtq,
      estimatedRewardUsd: null,
      matchedSkills: [],
    };
  }

  // POKA-YOKE GATE P3D: Oversubscribed Competition Veto (comments > 15 or >= 2 competing PRs)
  const rawComments = Math.max(0, Number(candidate.commentCount || 0));
  const linkedPrs = Math.max(0, Number(candidate.linkedPrCount || 0));
  if (candidate.track === "BOUNTY" && (rawComments > 15 || linkedPrs >= 2)) {
    return {
      passed: false,
      defectCode: "DEFECT_OVERSUBSCRIBED",
      defectReason: `Oversubscribed bounty rejected (comments=${rawComments} > 15 or competing PRs=${linkedPrs} >= 2).`,
      tier: "REJECTED",
      ctq: emptyCtq,
      estimatedRewardUsd: null,
      matchedSkills: [],
    };
  }

  // POKA-YOKE GATE P3B: Freshness Window (Bounties <= 45 days since created_at, Gigs <= 14 days fresh)
  const publishedMs = Date.parse(candidate.publishedAt);
  const ageDays = Number.isFinite(publishedMs)
    ? Math.max(0, (nowMs - publishedMs) / (1000 * 60 * 60 * 24))
    : 999;
  const maxAgeDays = candidate.track === "BOUNTY" ? 45 : 14;
  if (ageDays > maxAgeDays) {
    return {
      passed: false,
      defectCode: "DEFECT_EXPIRED_STALE",
      defectReason: `Opportunity is ${Math.round(ageDays)} days old (max ${maxAgeDays} days).`,
      tier: "REJECTED",
      ctq: emptyCtq,
      estimatedRewardUsd: null,
      matchedSkills: [],
    };
  }

  // POKA-YOKE GATE P3C: Technical Stack & Hiring Fit
  const { skills, score: stackScore } = extractMatchedSkills(fullText);
  if (skills.length === 0 || (candidate.track === "FREELANCE_GIG" && stackScore < 10)) {
    return {
      passed: false,
      defectCode: "DEFECT_UNMATCHED_STACK",
      defectReason: "Insufficient overlap with verifiable AI/software/data/automation stack.",
      tier: "REJECTED",
      ctq: emptyCtq,
      estimatedRewardUsd: null,
      matchedSkills: skills,
    };
  }
  if (candidate.track === "FREELANCE_GIG" && !HIRING_SIGNAL_REGEX.test(fullText)) {
    return {
      passed: false,
      defectCode: "DEFECT_UNMATCHED_STACK",
      defectReason: "Missing explicit buyer/hiring intent signal.",
      tier: "REJECTED",
      ctq: emptyCtq,
      estimatedRewardUsd: null,
      matchedSkills: skills,
    };
  }

  // ==========================================================================
  // MEASURE PHASE: Deterministic 6-Dimension CTQ Score (0–100)
  // ==========================================================================
  const estimatedRewardUsd = extractRewardUsd(fullText, labels, candidate.rewardUsdHint);

  // 1) Reward Clarity (0-20)
  let rewardClarity = 6;
  if (estimatedRewardUsd !== null) {
    if (estimatedRewardUsd >= 300) rewardClarity = 20;
    else if (estimatedRewardUsd >= 100) rewardClarity = 18;
    else if (estimatedRewardUsd >= 50) rewardClarity = 16;
    else rewardClarity = 12;
  } else if (candidate.track === "BOUNTY" && /bounty|algora|polar|reward/i.test(labels.join(" ") + " " + title)) {
    rewardClarity = 11;
  }

  // 2) Freshness & Low Competition (0-20)
  const comments = Math.max(0, Number(candidate.commentCount || 0));
  let freshness = ageDays <= 2 ? 12 : ageDays <= 7 ? 10 : ageDays <= 21 ? 7 : 4;
  let lowComp = comments <= 2 ? 8 : comments <= 6 ? 6 : comments <= 12 ? 3 : 0;
  const freshnessLowCompetition = Math.min(20, freshness + lowComp);

  // 3) AI Technical Solvability (0-20)
  const aiSolvability = Math.min(20, Math.max(6, stackScore));

  // 4) Scope Clarity (0-15)
  const bodyLen = body.length;
  const hasAcceptanceCriteria = /\b(acceptance|requirements?|expected|steps?\s+to\s+reproduce|deliverables?|must\s+support|specification)\b/i.test(fullText);
  const scopeClarity = Math.min(
    15,
    (bodyLen >= 250 ? 9 : bodyLen >= 100 ? 6 : 3) + (hasAcceptanceCriteria ? 6 : 2)
  );

  // 5) Payer Credibility (0-15)
  let payerCredibility = 8;
  if (candidate.track === "BOUNTY") {
    const repoStars = Math.max(0, Number(candidate.repoStars || 0));
    if (candidate.isEscrowVerified || /opire\.dev|superteam\.fun|task-bounty\.com/i.test(candidate.url)) {
      payerCredibility = 15;
    } else {
      payerCredibility = repoStars >= 500 ? 15 : repoStars >= 50 ? 13 : repoStars >= 5 ? 10 : 6;
    }
  } else {
    payerCredibility = /company|team|startup|remote|we\s+are|founded|saas/i.test(fullText) ? 13 : 9;
  }

  // 6) Payment & Fulfillment Fit (0-10)
  let paymentFit = 8;
  if (
    candidate.track === "BOUNTY" &&
    (candidate.isEscrowVerified || /opire|superteam|usdc|stripe|algora|polar|bounty|github/i.test(fullText + " " + labels.join(" ") + " " + candidate.url))
  ) {
    paymentFit = 10;
  } else if (candidate.track === "FREELANCE_GIG") {
    paymentFit = /paypal|wise|stripe|invoice|usd|remote/i.test(fullText) ? 10 : 8;
  }

  const total =
    rewardClarity +
    freshnessLowCompetition +
    aiSolvability +
    scopeClarity +
    payerCredibility +
    paymentFit;

  const ctq: CtqBreakdown = {
    rewardClarity,
    freshnessLowCompetition,
    aiSolvability,
    scopeClarity,
    payerCredibility,
    paymentFit,
    total,
  };

  // POKA-YOKE GATE P4: Minimum CTQ Threshold (>= 65)
  if (total < 65) {
    return {
      passed: false,
      defectCode: "DEFECT_LOW_CTQ",
      defectReason: `CTQ score ${total}/100 below Six Sigma acceptance threshold (65).`,
      tier: "REJECTED",
      ctq,
      estimatedRewardUsd,
      matchedSkills: skills,
    };
  }

  return {
    passed: true,
    tier: total >= 80 ? "GOLD" : "SILVER",
    ctq,
    estimatedRewardUsd,
    matchedSkills: skills,
  };
}

export function computeSpcSummary(params: {
  runId: string;
  mode: string;
  bountiesScanned: number;
  gigsScanned: number;
  passedItems: QualifiedOpportunity[];
  defects: DefectCode[];
  auditGateStatus: "PASS" | "FAIL";
}): SixSigmaSpcRecord {
  const totalScanned = params.bountiesScanned + params.gigsScanned;
  const passedGold = params.passedItems.filter((i) => i.tier === "GOLD").length;
  const passedSilver = params.passedItems.filter((i) => i.tier === "SILVER").length;
  const rejectedCount = params.defects.length;
  const defectPareto: Record<string, number> = {};
  for (const d of params.defects) {
    defectPareto[d] = (defectPareto[d] || 0) + 1;
  }
  const pipelineValueUsd = params.passedItems.reduce(
    (sum, item) => sum + (item.estimatedRewardUsd || item.recommendedQuoteUsd || 0),
    0
  );
  const firstPassYieldPct =
    totalScanned > 0
      ? Number((((passedGold + passedSilver) / totalScanned) * 100).toFixed(1))
      : 0;

  return {
    runId: params.runId,
    timestamp: new Date().toISOString(),
    mode: params.mode,
    totalScanned,
    bountiesScanned: params.bountiesScanned,
    gigsScanned: params.gigsScanned,
    passedGold,
    passedSilver,
    rejectedCount,
    firstPassYieldPct,
    pipelineValueUsd,
    defectPareto,
    auditGateStatus: params.auditGateStatus,
  };
}
