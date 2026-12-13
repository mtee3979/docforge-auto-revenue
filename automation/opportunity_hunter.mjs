// ============================================================================
// CỖ MÁY 4 — SIX SIGMA (6σ) AUTONOMOUS BOUNTY & FREELANCE GIG HUNTER
// Runs every 6 hours on GitHub Actions Cloud (Node 24 native TS import)
// Zero spam, zero auto-bidding ToS violations — 100% official APIs & RSS
// ============================================================================

import fs from "fs";
import path from "path";
import crypto from "crypto";
import { pathToFileURL } from "url";

const ROOT = process.cwd();
const OPP_FILE = path.join(ROOT, "data", "opportunities.json");
const SPC_FILE = path.join(ROOT, "data", "machine4-spc.json");

const {
  evaluateCandidateSixSigma,
  computeSpcSummary,
  BLOCKED_REPO_PATTERNS,
  isSafeOpportunityUrl,
} = await import(
  pathToFileURL(path.join(ROOT, "src", "lib", "sixsigma-hunter.ts")).href
);

function stableId(url) {
  return `opp-${crypto.createHash("sha1").update(String(url)).digest("hex").slice(0, 12)}`;
}

async function fetchJsonSafe(url, headers = {}, timeoutMs = 9000) {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "DocForgeAI-SixSigmaHunter/1.0 (+https://github.com/mtee3979/docforge-auto-revenue)",
        ...headers,
      },
    });
    clearTimeout(timer);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function fetchTextSafe(url, timeoutMs = 8000) {
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        "User-Agent": "DocForgeAI-SixSigmaHunter/1.0 (ethical RSS reader)",
      },
    });
    clearTimeout(timer);
    if (!res.ok) return "";
    return await res.text();
  } catch {
    return "";
  }
}

function stripHtml(html) {
  return String(html || "")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

// ============================================================================
// TRACK A: OFFICIAL GITHUB SEARCH API FOR REAL CASH BOUNTIES (Opire / Verified)
// ============================================================================
async function scanGitHubBounties() {
  const token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN || "";
  const headers = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };

  // Enforce 45-day creation window directly in GitHub Search (prevents 2023 zombie bumps)
  const cutoffIso = new Date(Date.now() - 45 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const queries = [
    `is:issue is:open no:assignee created:>=${cutoffIso} comments:<15 "opire.dev" in:body`,
    `is:issue is:open no:assignee created:>=${cutoffIso} comments:<15 label:"💎 Bounty"`,
    `is:issue is:open no:assignee created:>=${cutoffIso} comments:<15 label:bounty "$" in:body`,
  ];

  const rawMap = new Map();
  const repoInfoCache = new Map();

  for (const q of queries) {
    const url = `https://api.github.com/search/issues?q=${encodeURIComponent(q)}&sort=created&order=desc&per_page=15`;
    const data = await fetchJsonSafe(url, headers);
    const items = Array.isArray(data?.items) ? data.items : [];
    for (const item of items) {
      if (!item?.html_url || item.pull_request) continue;
      if (rawMap.has(item.html_url)) continue;

      let repoMeta = { stars: 25, openIssues: 0, archived: false, lastPushDaysAgo: 0 };
      if (item.repository_url && repoInfoCache.size < 20) {
        if (repoInfoCache.has(item.repository_url)) {
          repoMeta = repoInfoCache.get(item.repository_url);
        } else {
          const repoInfo = await fetchJsonSafe(item.repository_url, headers, 5000);
          if (repoInfo && typeof repoInfo.stargazers_count === "number") {
            const pushedMs = Date.parse(repoInfo.pushed_at || "");
            const lastPushDaysAgo = Number.isFinite(pushedMs)
              ? Math.max(0, Math.round((Date.now() - pushedMs) / (1000 * 60 * 60 * 24)))
              : 0;
            repoMeta = {
              stars: repoInfo.archived ? 0 : repoInfo.stargazers_count,
              openIssues: Number(repoInfo.open_issues_count || 0),
              archived: Boolean(repoInfo.archived),
              lastPushDaysAgo,
            };
            repoInfoCache.set(item.repository_url, repoMeta);
          }
        }
      }

      const labels = Array.isArray(item.labels) ? item.labels.map((l) => String(l.name || "")) : [];
      const repoSlug = String(item.repository_url || "").split("/repos/")[1] || "github";
      const bodyStr = String(item.body || "").slice(0, 3500);
      const isEscrowVerified = /opire\.dev|app\.opire\.dev/i.test(bodyStr);

      rawMap.set(item.html_url, {
        id: stableId(item.html_url),
        track: "BOUNTY",
        source: isEscrowVerified ? `Opire Escrow (${repoSlug})` : `GitHub Bounty (${repoSlug})`,
        title: String(item.title || "").slice(0, 220),
        body: bodyStr,
        url: item.html_url,
        // CRITICAL 6σ FIX: Always use created_at (never updated_at) so bot comments cannot revive 2023 zombies
        publishedAt: item.created_at || new Date().toISOString(),
        repoStars: repoMeta.stars,
        repoOpenIssues: repoMeta.openIssues,
        repoLastPushDaysAgo: repoMeta.lastPushDaysAgo,
        isEscrowVerified,
        commentCount: Number(item.comments || 0),
        isOpen: item.state === "open" && !repoMeta.archived,
        isLocked: Boolean(item.locked),
        isAssigned: Boolean(item.assignee || (Array.isArray(item.assignees) && item.assignees.length > 0)),
        labels,
      });
    }
  }

  // Secondary check: verify open competing PR count on up to 8 promising GitHub issues
  const candidates = Array.from(rawMap.values());
  let prChecks = 0;
  for (const c of candidates) {
    if (prChecks >= 8) break;
    const preEval = evaluateCandidateSixSigma(c);
    if (!preEval.passed) continue;
    const m = c.url.match(/^https:\/\/github\.com\/([^/]+\/[^/]+)\/issues\/(\d+)/i);
    if (!m) continue;
    prChecks++;
    const prQuery = `is:pr is:open repo:${m[1]} ${m[2]}`;
    const prData = await fetchJsonSafe(
      `https://api.github.com/search/issues?q=${encodeURIComponent(prQuery)}&per_page=5`,
      headers,
      5000
    );
    if (prData && typeof prData.total_count === "number") {
      c.linkedPrCount = prData.total_count;
    }
  }

  return candidates;
}

// ============================================================================
// TRACK B: PUBLIC PAID FREELANCE & CONTRACT GIG FEEDS (Zero Auth Bypass)
// ============================================================================
function parseRssItems(xml) {
  const out = [];
  for (const match of xml.matchAll(/<entry>([\s\S]*?)<\/entry>/gi)) {
    const b = match[1];
    const title = stripHtml(b.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "");
    const url = (b.match(/<link[^>]*href="([^"]+)"/i)?.[1] || "").trim();
    const content = stripHtml(b.match(/<content[^>]*>([\s\S]*?)<\/content>/i)?.[1] || "");
    const updated = (b.match(/<updated>([\s\S]*?)<\/updated>/i)?.[1] || "").trim();
    if (title && url) out.push({ title, url, body: content, publishedAt: updated });
  }
  for (const match of xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)) {
    const b = match[1];
    const title = stripHtml(b.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || "");
    const url = stripHtml(b.match(/<link>([\s\S]*?)<\/link>/i)?.[1] || "");
    const desc = stripHtml(b.match(/<description[^>]*>([\s\S]*?)<\/description>/i)?.[1] || "");
    const pubDate = stripHtml(b.match(/<pubDate>([\s\S]*?)<\/pubDate>/i)?.[1] || "");
    const iso = pubDate && Number.isFinite(Date.parse(pubDate)) ? new Date(pubDate).toISOString() : new Date().toISOString();
    if (title && url) out.push({ title, url, body: desc, publishedAt: iso });
  }
  return out;
}

async function scanFreelanceGigs() {
  const results = [];
  const seenUrls = new Set();

  // Source B1: Remotive Official Free Public API (Software & Data contracts/freelance)
  const remotive = await fetchJsonSafe("https://remotive.com/api/remote-jobs?category=software-dev&limit=25");
  const remotiveJobs = Array.isArray(remotive?.jobs) ? remotive.jobs : [];
  for (const job of remotiveJobs) {
    if (!job?.url || seenUrls.has(job.url)) continue;
    const isContract = /contract|freelance|part_time/i.test(String(job.job_type || ""));
    if (!isContract) continue;
    seenUrls.add(job.url);
    results.push({
      id: stableId(job.url),
      track: "FREELANCE_GIG",
      source: `Remotive (${job.company_name || "Remote"})`,
      title: `[Hiring Contract] ${job.title} — ${job.company_name || ""}`.slice(0, 220),
      body: `${job.salary ? `Budget/Salary: ${job.salary}. ` : ""}${stripHtml(job.description).slice(0, 2500)}`,
      url: job.url,
      publishedAt: job.publication_date || new Date().toISOString(),
      commentCount: 0,
      labels: Array.isArray(job.tags) ? job.tags : [],
    });
  }

  // Source B2: RemoteOK Official Public API (filters contract/freelance roles)
  const remoteOk = await fetchJsonSafe("https://remoteok.com/api");
  if (Array.isArray(remoteOk)) {
    for (const job of remoteOk.slice(1, 35)) {
      if (!job?.url || seenUrls.has(job.url)) continue;
      const textBlob = `${job.position || ""} ${(job.tags || []).join(" ")} ${job.description || ""}`;
      if (!/\b(contract|freelance|part[\s-]?time|consultant|automation|script)\b/i.test(textBlob)) continue;
      const safeUrl = job.url.startsWith("https://") ? job.url : `https://remoteok.com${job.url}`;
      seenUrls.add(safeUrl);
      results.push({
        id: stableId(safeUrl),
        track: "FREELANCE_GIG",
        source: `RemoteOK (${job.company || "Remote"})`,
        title: `[Hiring] ${job.position} — ${job.company || ""}`.slice(0, 220),
        body: `${job.salary_min ? `Budget: $${job.salary_min} USD. ` : ""}${stripHtml(job.description).slice(0, 2400)}`,
        url: safeUrl,
        publishedAt: job.date || new Date().toISOString(),
        rewardUsdHint: job.salary_min && job.salary_min <= 20000 ? job.salary_min : undefined,
        commentCount: 0,
        labels: Array.isArray(job.tags) ? job.tags : [],
      });
    }
  }

  // Source B3: Public RSS Feeds (HN Freelancer/Hiring & Reddit r/forhire)
  const rssFeeds = [
    { name: "HN Freelance/Hiring", url: "https://hnrss.org/newest?q=hiring+freelance+OR+contract+developer+OR+automation+OR+excel&count=15" },
    { name: "Reddit r/forhire", url: "https://www.reddit.com/r/forhire/new/.rss?limit=15" },
  ];

  for (const feed of rssFeeds) {
    const xml = await fetchTextSafe(feed.url);
    if (!xml) continue;
    for (const item of parseRssItems(xml)) {
      if (seenUrls.has(item.url)) continue;
      seenUrls.add(item.url);
      results.push({
        id: stableId(item.url),
        track: "FREELANCE_GIG",
        source: feed.name,
        title: item.title.slice(0, 220),
        body: item.body.slice(0, 2500),
        url: item.url,
        publishedAt: item.publishedAt || new Date().toISOString(),
        commentCount: 0,
        labels: [],
      });
    }
  }

  return results;
}

// ============================================================================
// IMPROVE PHASE: GEMINI 3.5 FLASH LITE SOLUTION BLUEPRINT & PROPOSAL DRAFTER
// ============================================================================
async function draftWithGemini(candidate, evalResult) {
  const apiKey = process.env.GEMINI_API_KEY || "";
  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://docforge-auto-revenue.vercel.app").replace(/\/$/, "");
  const paypalUrl = process.env.NEXT_PUBLIC_PAYPAL_ME_URL || "https://www.paypal.com/paypalme/MinhNguyen161842";

  if (!apiKey) return null;

  const isBounty = candidate.track === "BOUNTY";
  const prompt = isBounty
    ? `You are a Six Sigma Principal Software Engineer preparing an execution plan for an open GitHub cash bounty.
Issue: "${candidate.title}"
Source: ${candidate.source}
URL: ${candidate.url}
Estimated Reward: ${evalResult.estimatedRewardUsd ? `$${evalResult.estimatedRewardUsd} USD` : "Bounty listed"}
Matched Skills: ${evalResult.matchedSkills.join(", ")}
Excerpt: ${candidate.body.slice(0, 1200)}

Return ONLY raw valid JSON (no markdown fences):
{
  "blueprintSummary": "3 crisp technical steps: 1) Reproduce with failing test, 2) Exact root-cause fix scope, 3) Verification & PR checklist (max 90 words)",
  "proposalOrPrompt": "A concise copy-paste prompt for an AI coding agent (Antigravity) to clone the repo, write a reproduction test, implement the minimal safe fix, run tests, and prepare a PR cleanly (max 110 words)"
}`
    : `You are a Six Sigma Technical Freelancer drafting an honest, zero-fluff proposal for a paying client gig.
Job: "${candidate.title}"
Source: ${candidate.source}
Estimated Budget: ${evalResult.estimatedRewardUsd ? `$${evalResult.estimatedRewardUsd} USD` : "Quote needed"}
Matched Skills: ${evalResult.matchedSkills.join(", ")}
Excerpt: ${candidate.body.slice(0, 1200)}
Live Portfolio Proof: ${siteUrl}
Payment Link: ${paypalUrl}

Return ONLY raw valid JSON (no markdown fences):
{
  "recommendedQuoteUsd": 150,
  "blueprintSummary": "Concise 3-step delivery plan + 50/50 milestone structure + quality verification checklist (max 85 words)",
  "proposalOrPrompt": "Short, high-trust personalized client message (max 110 words) directly addressing their problem, offering a concrete sample/audit first, linking live portfolio ${siteUrl}, with zero fake claims."
}`;

  try {
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
        model
      )}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
        }),
      }
    );
    if (!res.ok) return null;
    const data = await res.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const match = raw.match(/\{[\s\S]*\}/);
    if (!match) return null;
    const parsed = JSON.parse(match[0]);
    if (!parsed.blueprintSummary || !parsed.proposalOrPrompt) return null;
    return {
      blueprintSummary: String(parsed.blueprintSummary).slice(0, 700),
      proposalOrPrompt: String(parsed.proposalOrPrompt).slice(0, 1000),
      recommendedQuoteUsd:
        typeof parsed.recommendedQuoteUsd === "number" && parsed.recommendedQuoteUsd > 0
          ? Math.round(parsed.recommendedQuoteUsd)
          : undefined,
      aiEngine: `gemini:${model}`,
    };
  } catch {
    return null;
  }
}

function buildDeterministicDraft(candidate, evalResult) {
  const siteUrl = (process.env.NEXT_PUBLIC_SITE_URL || "https://docforge-auto-revenue.vercel.app").replace(/\/$/, "");
  if (candidate.track === "BOUNTY") {
    return {
      blueprintSummary: `1) Inspect issue & repo CONTRIBUTING guide (${candidate.source}). 2) Reproduce defect with an isolated failing unit test covering ${evalResult.matchedSkills.join(", ")}. 3) Implement minimal scoped fix, verify full test suite + lint pass, and submit PR citing issue URL.`,
      proposalOrPrompt: `Clone the repo for ${candidate.url}, reproduce "${candidate.title}" with a minimal failing test first, implement a clean zero-regression fix following repository style, verify all tests & build pass, and draft a concise PR summary.`,
      aiEngine: "deterministic-sixsigma",
    };
  }
  const quote = evalResult.estimatedRewardUsd || 150;
  return {
    recommendedQuoteUsd: quote,
    blueprintSummary: `Milestone 1 (50% deposit): deliver scoped prototype + test cases for ${evalResult.matchedSkills.join(", ")}. Milestone 2 (50% on sign-off): full production handoff, documentation & regression verification.`,
    proposalOrPrompt: `Hi — I read your post "${candidate.title}" and can help deliver this cleanly using ${evalResult.matchedSkills.join(", ")}. You can check my live production web & automation work at ${siteUrl}. Happy to outline a concrete 3-step technical plan or quick sample first before we lock milestones (50/50 via PayPal/invoice).`,
    aiEngine: "deterministic-sixsigma",
  };
}

export async function runSixSigmaOpportunityHunt() {
  const runId = `6S-${Date.now().toString(36).toUpperCase()}`;
  console.log(`[Machine 4 — Six Sigma Hunter] Starting ${runId}...`);

  const rawExisting = fs.existsSync(OPP_FILE)
    ? JSON.parse(fs.readFileSync(OPP_FILE, "utf8").replace(/^\uFEFF/, ""))
    : [];

  // 6σ Re-Audit Purge Pass: evict stale/trap QUALIFIED entries while preserving active SUBMITTED/IN_PROGRESS/WON work
  const preservedStatuses = new Set(["SUBMITTED", "IN_PROGRESS", "WON"]);
  const existing = rawExisting.filter((item) => {
    if (preservedStatuses.has(item.status)) return true;
    if (!isSafeOpportunityUrl(item.url)) return false;
    if (BLOCKED_REPO_PATTERNS.some((rx) => rx.test(String(item.url || "")))) return false;
    if (/remotive\.com\/remote-jobs\/writing\//i.test(String(item.url || ""))) return false;
    if (/\bcopywriter\b/i.test(String(item.title || ""))) return false;
    const ageDays = Number.isFinite(Date.parse(item.publishedAt))
      ? (Date.now() - Date.parse(item.publishedAt)) / (1000 * 60 * 60 * 24)
      : 999;
    const maxAge = item.track === "BOUNTY" ? 45 : 14;
    if (ageDays > maxAge) return false;
    return true;
  });
  const existingById = new Map(existing.map((o) => [o.id, o]));

  const [bounties, gigs] = await Promise.all([scanGitHubBounties(), scanFreelanceGigs()]);
  const allCandidates = [...bounties, ...gigs];

  const defects = [];
  const newlyQualified = [];

  for (const cand of allCandidates) {
    if (existingById.has(cand.id)) {
      defects.push("DEFECT_DUPLICATE");
      continue;
    }

    const evalRes = evaluateCandidateSixSigma(cand);
    if (!evalRes.passed) {
      defects.push(evalRes.defectCode || "DEFECT_LOW_CTQ");
      continue;
    }

    newlyQualified.push({ cand, evalRes });
  }

  // Sort newly qualified: verified cash reward first, then CTQ desc
  newlyQualified.sort((a, b) => {
    const aCash = a.evalRes.estimatedRewardUsd ? 1 : 0;
    const bCash = b.evalRes.estimatedRewardUsd ? 1 : 0;
    if (aCash !== bCash) return bCash - aCash;
    return b.evalRes.ctq.total - a.evalRes.ctq.total;
  });
  const topFresh = newlyQualified.slice(0, 8);
  const materialized = [];

  for (let i = 0; i < topFresh.length; i++) {
    const { cand, evalRes } = topFresh[i];
    const draft =
      (i < 5 ? await draftWithGemini(cand, evalRes) : null) ||
      buildDeterministicDraft(cand, evalRes);

    const record = {
      id: cand.id,
      track: cand.track,
      tier: evalRes.tier,
      source: cand.source,
      title: cand.title,
      url: cand.url,
      publishedAt: cand.publishedAt,
      discoveredAt: new Date().toISOString(),
      estimatedRewardUsd: evalRes.estimatedRewardUsd,
      rewardLabel: evalRes.estimatedRewardUsd
        ? `$${evalRes.estimatedRewardUsd.toLocaleString("en-US")} USD`
        : cand.track === "BOUNTY"
        ? "Open Bounty (verify reward)"
        : `Est. $${draft.recommendedQuoteUsd || 150} USD`,
      matchedSkills: evalRes.matchedSkills,
      ctq: evalRes.ctq,
      blueprintSummary: draft.blueprintSummary,
      proposalOrPrompt: draft.proposalOrPrompt,
      recommendedQuoteUsd: draft.recommendedQuoteUsd,
      status: "QUALIFIED",
      aiEngine: draft.aiEngine,
    };
    materialized.push(record);
    existingById.set(record.id, record);
  }

  // Merge and sort: GOLD first, then CTQ score desc, cap at 60 active items
  const merged = Array.from(existingById.values())
    .sort((a, b) => {
      if (a.tier !== b.tier) return a.tier === "GOLD" ? -1 : 1;
      if (b.ctq.total !== a.ctq.total) return b.ctq.total - a.ctq.total;
      return b.discoveredAt.localeCompare(a.discoveredAt);
    })
    .slice(0, 60);

  fs.writeFileSync(OPP_FILE, JSON.stringify(merged, null, 2), "utf8");

  const spcRecord = computeSpcSummary({
    runId,
    mode: process.env.GITHUB_ACTIONS ? "github-actions-6sigma" : "local-6sigma",
    bountiesScanned: bounties.length,
    gigsScanned: gigs.length,
    passedItems: materialized,
    defects,
    auditGateStatus: "PASS",
  });

  const spcHistory = fs.existsSync(SPC_FILE)
    ? JSON.parse(fs.readFileSync(SPC_FILE, "utf8").replace(/^\uFEFF/, ""))
    : [];
  spcHistory.unshift(spcRecord);
  fs.writeFileSync(SPC_FILE, JSON.stringify(spcHistory.slice(0, 80), null, 2), "utf8");

  console.log("[Machine 4 — Six Sigma Hunter] SPC Summary:", JSON.stringify(spcRecord, null, 2));
  return { spcRecord, newCount: materialized.length, totalStored: merged.length };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await runSixSigmaOpportunityHunt();
}
