// Cỗ máy 2 — Master Autonomous Orchestrator (run every 12h via GitHub Actions Cloud Cron)
import fs from "fs";
import path from "path";
import { generateSeoPosts } from "./seo_generator.mjs";
import { distributePosts } from "./social_distributor.mjs";
import { runLeadRadar } from "./lead_radar.mjs";
import { generateSeedingPack } from "./seeding_studio.mjs";

const RUNS_FILE = path.join(process.cwd(), "data", "automation-runs.json");

async function main() {
  const runId = `run-${Date.now().toString(36)}`;
  console.log(`[DocForge Autonomous Loop] Starting ${runId}...`);

  const seoResult = await generateSeoPosts(Number(process.env.SEO_POSTS_PER_RUN || 1));
  const seedingPack = await generateSeedingPack();
  const socialResults = await distributePosts(seoResult.created, seedingPack);
  const leadResult = await runLeadRadar();

  const socialSuccessCount = socialResults.filter((r) => r.ok).length;
  const publishedChannels = socialResults
    .filter((r) => r.ok)
    .map((r) => r.channel)
    .join(", ");

  const runLog = {
    runId,
    timestamp: new Date().toISOString(),
    mode: process.env.GITHUB_ACTIONS ? "github-actions-24x7" : "local-cli",
    topicsDiscovered: seoResult.topicsDiscovered,
    seoPostsCreated: seoResult.created.length,
    socialPostsPublished: socialSuccessCount,
    leadsFound: leadResult.newlyFoundCount,
    status: "SUCCESS",
    notes:
      seoResult.created.length > 0
        ? `SEO: ${seoResult.created.map((p) => p.slug).join(", ")} | Seeding: ${seedingPack.packId} | Auto-Published: ${publishedChannels || "none"}`
        : `Seeding: ${seedingPack.packId} | Auto-Published: ${publishedChannels || "none"}`,
  };

  const history = fs.existsSync(RUNS_FILE)
    ? JSON.parse(fs.readFileSync(RUNS_FILE, "utf8"))
    : [];
  history.unshift(runLog);
  fs.writeFileSync(RUNS_FILE, JSON.stringify(history.slice(0, 100), null, 2), "utf8");

  console.log("[DocForge Autonomous Loop] Completed:", JSON.stringify(runLog, null, 2));
}

main().catch((err) => {
  console.error("[DocForge Autonomous Loop] Error:", err);
  process.exit(1);
});
