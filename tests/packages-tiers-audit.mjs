// DocForge AI — Packages, 4-Tier Differentiation, Deliverables & E2E Regression Audit Suite
// Verifies Free vs PRO (49k/$4.99) vs KIT (79k/$7.99) vs ALL (129k/$12.99) across tools, downloads, MCP & HTTP routes.

import fs from "fs";
import path from "path";
import net from "net";
import { spawn } from "child_process";
import * as nodeModule from "node:module";
import { fileURLToPath, pathToFileURL } from "url";

if (typeof nodeModule.registerHooks === "function") {
  nodeModule.registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier.startsWith(".") && !path.extname(specifier) && context.parentURL) {
        const parentDir = path.dirname(fileURLToPath(context.parentURL));
        const tsCandidate = path.join(parentDir, `${specifier}.ts`);
        if (fs.existsSync(tsCandidate)) {
          return { url: pathToFileURL(tsCandidate).href, shortCircuit: true };
        }
      }
      return nextResolve(specifier, context);
    },
  });
}

const ROOT = process.cwd();
const findings = [];
let passed = 0;

function check(condition, label) {
  if (condition) {
    passed++;
    console.log(`  [PASS] ${label}`);
  } else {
    findings.push(label);
    console.error(`  [FAIL] ${label}`);
  }
}

function getFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const addr = srv.address();
      const port = typeof addr === "object" && addr ? addr.port : 3299;
      srv.close(() => resolve(port));
    });
  });
}

async function waitForServer(baseUrl, timeoutMs = 25000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseUrl}/store`, { cache: "no-store" });
      if (res.status === 200) return true;
    } catch {
      // Server booting
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}

async function runHttpPackagesE2e(baseUrl, adminPassword, allDeliverables) {
  console.log(`\n--- Running Live HTTP Package & Tier Differentiation E2E Suite against ${baseUrl} ---`);

  // 1. Confirm 3 real orders via admin manual confirm -> obtain authentic PRO, KIT, ALL HMAC keys
  const issueKey = async (orderCode, productId) => {
    const res = await fetch(`${baseUrl}/api/admin/stats`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-admin-password": adminPassword },
      body: JSON.stringify({
        action: "manual_confirm_payment",
        orderCode,
        productId,
        market: "VN",
      }),
    });
    const json = await res.json();
    return { status: res.status, key: json.licenseKey, tier: json.order?.product_id };
  };

  const proIssued = await issueKey("DFVP77PKG01", "pro-pass");
  const kitIssued = await issueKey("DFVK77PKG02", "career-excel-bundle");
  const allIssued = await issueKey("DFVA77PKG03", "automation-blueprint");

  check(
    proIssued.status === 200 &&
      /^DFPRO-PRO-/.test(proIssued.key || "") &&
      kitIssued.status === 200 &&
      /^DFPRO-KIT-/.test(kitIssued.key || "") &&
      allIssued.status === 200 &&
      /^DFPRO-ALL-/.test(allIssued.key || ""),
    "All 3 paid packages issue distinct authentic HMAC-SHA256 keys (PRO / KIT / ALL)"
  );

  // 2. Verify /api/license/verify returns strict tier entitlements & exact deliverable counts (2 / 5 / 9)
  const verPro = await (
    await fetch(`${baseUrl}/api/license/verify?key=${encodeURIComponent(proIssued.key)}`)
  ).json();
  const verKit = await (
    await fetch(`${baseUrl}/api/license/verify?key=${encodeURIComponent(kitIssued.key)}`)
  ).json();
  const verAll = await (
    await fetch(`${baseUrl}/api/license/verify`, { headers: { "x-license-key": allIssued.key } })
  ).json();

  check(
    verPro.valid === true &&
      verPro.tier === "PRO" &&
      verPro.deliverables?.length === 2 &&
      verPro.entitlements?.ats?.exportTxt === true &&
      verPro.entitlements?.ats?.sectionAudit === false &&
      verPro.entitlements?.ats?.multiJdBatch === false &&
      verKit.valid === true &&
      verKit.tier === "KIT" &&
      verKit.deliverables?.length === 5 &&
      verKit.entitlements?.ats?.sectionAudit === true &&
      verKit.entitlements?.csv?.columnProfiler === true &&
      verKit.entitlements?.invoice?.multiCurrency === true &&
      verKit.entitlements?.ats?.multiJdBatch === false &&
      verAll.valid === true &&
      verAll.tier === "ALL" &&
      verAll.deliverables?.length === 9 &&
      verAll.entitlements?.ats?.multiJdBatch === true &&
      verAll.entitlements?.csv?.filterAndSplitExport === true &&
      verAll.entitlements?.quiz?.timedExamMode === true &&
      verAll.entitlements?.invoice?.standaloneHtmlExport === true,
    "GET /api/license/verify returns differentiated tier entitlements and exact deliverable counts (PRO=2, KIT=5, ALL=9) via query & header"
  );

  // 3. Download matrix across ALL 9 deliverables x 3 tiers (27 HTTP checks!)
  const TIER_RANK = { PRO: 1, KIT: 2, ALL: 3 };
  const tierKeys = [
    { tier: "PRO", key: proIssued.key },
    { tier: "KIT", key: kitIssued.key },
    { tier: "ALL", key: allIssued.key },
  ];

  let matrixOk = true;
  const matrixErrors = [];
  for (const d of allDeliverables) {
    for (const tk of tierKeys) {
      const expectedAllowed = TIER_RANK[tk.tier] >= TIER_RANK[d.minTier];
      // Test BOTH x-license-key header and ?key= query param across matrix
      const useHeader = tk.tier === "KIT";
      const url = useHeader
        ? `${baseUrl}/api/download?id=${encodeURIComponent(d.id)}`
        : `${baseUrl}/api/download?id=${encodeURIComponent(d.id)}&key=${encodeURIComponent(tk.key)}`;
      const res = await fetch(url, {
        headers: useHeader ? { "x-license-key": tk.key } : undefined,
      });

      if (expectedAllowed) {
        const bytes = new Uint8Array(await res.arrayBuffer());
        const text = Buffer.from(bytes).toString("utf8");
        const disp = res.headers.get("content-disposition") || "";
        const nosniff = res.headers.get("x-content-type-options") === "nosniff";
        const noStore = (res.headers.get("cache-control") || "").includes("no-store");
        const csvBomOk =
          d.format !== "CSV" ||
          (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf);
        if (res.status !== 200 || !disp.includes(d.filename) || !nosniff || !noStore || !csvBomOk || text.length < 500) {
          matrixOk = false;
          matrixErrors.push(`Expected 200 valid file for ${tk.tier}->${d.id}, got HTTP ${res.status} len=${text.length} bom=${csvBomOk}`);
        }
      } else {
        if (res.status !== 403) {
          matrixOk = false;
          matrixErrors.push(`Expected 403 tier block for ${tk.tier}->${d.id} (min=${d.minTier}), got HTTP ${res.status}`);
        }
      }
    }
  }
  if (matrixErrors.length > 0) console.error("  Matrix errors:", matrixErrors);
  check(
    matrixOk,
    `Full 27-cell download entitlement matrix (${allDeliverables.length} files x 3 tiers) enforces exact 200/403 isolation, UTF-8 BOM, headers & non-shallow content`
  );

  // 4. Negative download edge cases: missing id (400), unknown id (404), missing key (403), invalid key (403)
  const dlNoKey = await fetch(`${baseUrl}/api/download?id=ats-resume-checklist`);
  const dlNoId = await fetch(`${baseUrl}/api/download?key=${encodeURIComponent(allIssued.key)}`);
  const dlBadId = await fetch(`${baseUrl}/api/download?id=does-not-exist&key=${encodeURIComponent(allIssued.key)}`);
  const dlBadKey = await fetch(`${baseUrl}/api/download?id=ats-resume-checklist&key=DFPRO-ALL-000000-00000000`);
  check(
    dlNoKey.status === 403 && dlNoId.status === 400 && dlBadId.status === 404 && dlBadKey.status === 403,
    "GET /api/download enforces 403 (missing/bad key), 400 (missing id), and 404 (unknown id)"
  );

  // 4b. Mid-session key revocation test: revoke PRO key in runtime DB -> verify BOTH /api/license/verify & /api/download fail closed
  const runtimeDbPath = path.join(ROOT, "data", "runtime-db.json");
  if (fs.existsSync(runtimeDbPath)) {
    const dbSnap = JSON.parse(fs.readFileSync(runtimeDbPath, "utf8"));
    const lic = (dbSnap.licenses || []).find((l) => l.license_key === proIssued.key);
    if (lic) {
      lic.active = false;
      fs.writeFileSync(runtimeDbPath, JSON.stringify(dbSnap, null, 2), "utf8");
    }
    const verRevoked = await (
      await fetch(`${baseUrl}/api/license/verify?key=${encodeURIComponent(proIssued.key)}`)
    ).json();
    const dlRevokedRes = await fetch(`${baseUrl}/api/download?id=ats-resume-checklist`, {
      headers: { "x-license-key": proIssued.key },
    });
    const dlRevokedJson = await dlRevokedRes.json().catch(() => ({}));
    // Restore active=true so subsequent checks remain clean
    if (lic) {
      lic.active = true;
      fs.writeFileSync(runtimeDbPath, JSON.stringify(dbSnap, null, 2), "utf8");
    }
    check(
      verRevoked.valid === false &&
        /revoked/i.test(verRevoked.error || "") &&
        dlRevokedRes.status === 403 &&
        /revoked/i.test(dlRevokedJson.error || "") &&
        !dlRevokedJson.requiredTier,
      "Revoked license key is immediately blocked by /api/license/verify (valid:false) and /api/download (403 without requiredTier)"
    );
  }

  // 5. MCP JSON-RPC tier differentiation across FREE -> PRO -> KIT -> ALL
  const callMcpAts = async (licenseKey) => {
    const res = await fetch(`${baseUrl}/api/mcp`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: 1,
        method: "tools/call",
        params: {
          name: "score_resume_ats",
          arguments: {
            cvText: "SUMMARY: Built Python SQL pipelines cutting latency by 40%. Responsible for reports. dev@test.vn 0912345678",
            jdText: "Python SQL Docker Kubernetes Terraform AWS Airflow Spark dbt Grafana",
            ...(licenseKey ? { licenseKey } : {}),
          },
        },
      }),
    });
    return (await res.json())?.result?.structuredContent;
  };

  const mcpFree = await callMcpAts(undefined);
  const mcpPro = await callMcpAts(proIssued.key);
  const mcpKit = await callMcpAts(kitIssued.key);
  const mcpAll = await callMcpAts(allIssued.key);
  check(
    mcpFree?.effectiveTier === "FREE" &&
      mcpFree?.missingKeywords?.length === 5 &&
      mcpFree?.sectionAudit?.length === 0 &&
      mcpPro?.effectiveTier === "PRO" &&
      mcpPro?.missingKeywords?.length > 5 &&
      mcpPro?.sectionAudit?.length === 0 &&
      mcpKit?.effectiveTier === "KIT" &&
      mcpKit?.sectionAudit?.length === 6 &&
      mcpKit?.weakPhrases?.length >= 1 &&
      mcpKit?.recruiterPitch === null &&
      mcpAll?.effectiveTier === "ALL" &&
      typeof mcpAll?.recruiterPitch === "string" &&
      mcpAll.recruiterPitch.length > 40 &&
      typeof mcpAll?.jsonReport === "string",
    "POST /api/mcp score_resume_ats differentiates output cleanly across FREE, PRO, KIT, and ALL keys"
  );

  // 6. Store, Home & Checkout SSR HTML checks (HTTP 200, all 3 tiers rendered, zero leaked paid deliverable body)
  const storeRes = await fetch(`${baseUrl}/store`);
  const homeRes = await fetch(`${baseUrl}/`);
  const checkoutRes = await fetch(`${baseUrl}/checkout?product=automation-blueprint&market=VN`);
  const storeHtml = await storeRes.text();
  const homeHtml = await homeRes.text();
  const checkoutHtml = await checkoutRes.text();
  check(
    storeRes.status === 200 &&
      homeRes.status === 200 &&
      checkoutRes.status === 200 &&
      storeHtml.includes("DocForge Pro Pass") &&
      storeHtml.includes("49.000") &&
      storeHtml.includes("79.000") &&
      storeHtml.includes("129.000") &&
      !storeHtml.includes("## Category A: Programmatic SEO") &&
      !storeHtml.includes("System Topology ($0/Month Production Stack)") &&
      !storeHtml.includes("50% deposit before kickoff") &&
      homeHtml.includes("DocForge") &&
      checkoutHtml.includes("DocForge"),
    "/, /store, and /checkout return HTTP 200, render all 3 tier price points, and leak ZERO paid deliverable body into public HTML"
  );
}

async function runAudit() {
  console.log("=== DocForge AI — Packages, Tier Differentiation & Deliverables Audit ===");

  const entMod = await import(pathToFileURL(path.join(ROOT, "src", "lib", "entitlements.ts")).href);
  const delivMod = await import(pathToFileURL(path.join(ROOT, "src", "lib", "deliverables.ts")).href);
  const engMod = await import(pathToFileURL(path.join(ROOT, "src", "lib", "tools-engine.ts")).href);
  const seoMod = await import(pathToFileURL(path.join(ROOT, "src", "lib", "seo.ts")).href);
  const cfgMod = await import(pathToFileURL(path.join(ROOT, "src", "lib", "config.ts")).href);

  // 1. Catalog vs Deliverables 100% alignment (zero phantom IDs, zero missing promised files, zero shallow stubs)
  const products = seoMod.getProducts();
  const allDeliverables = delivMod.getAllDeliverablesMeta();
  check(products.length === 3, "Product catalog has exactly 3 paid tiers (PRO / KIT / ALL)");

  let allIdsExist = true;
  let tierCountsExact = true;
  let pricesStrictlyAscending = true;
  let prevVnd = 0;
  let prevUsd = 0;
  for (const p of products) {
    const pTier = p.tier || entMod.getTierForProductId(p.id);
    const expectedFiles = delivMod.getDeliverablesForTier(pTier).map((d) => d.id);
    const listedFiles = Array.isArray(p.deliverables) ? p.deliverables : [];
    for (const id of listedFiles) {
      if (!delivMod.getDeliverableById(id)) allIdsExist = false;
    }
    if (
      listedFiles.length !== expectedFiles.length ||
      !expectedFiles.every((id) => listedFiles.includes(id))
    ) {
      tierCountsExact = false;
    }
    if (!(p.priceVnd > prevVnd && p.priceUsd > prevUsd)) {
      pricesStrictlyAscending = false;
    }
    prevVnd = p.priceVnd;
    prevUsd = p.priceUsd;
  }

  check(allIdsExist, "Every deliverable ID listed in data/products.json resolves to a real downloadable file (zero phantom IDs)");
  check(tierCountsExact, "data/products.json deliverable lists match getDeliverablesForTier() 1-to-1 for PRO (2), KIT (5), and ALL (9)");
  check(pricesStrictlyAscending, "Package prices ascend strictly (49k/$4.99 < 79k/$7.99 < 129k/$12.99)");

  // Deliverable quality floor: every file must be substantial (>= 1KB), CSVs must start with UTF-8 BOM & contain live Excel formulas
  const proFiles = delivMod.getDeliverablesForTier("PRO");
  const kitFiles = delivMod.getDeliverablesForTier("KIT");
  const allFiles = delivMod.getDeliverablesForTier("ALL");
  const minByteSize = Math.min(...allFiles.map((f) => Buffer.byteLength(f.content, "utf8")));
  const csvFiles = allFiles.filter((f) => f.format === "CSV");
  const allCsvValid = csvFiles.every(
    (f) => f.content.startsWith("\uFEFF") && f.content.includes("=SUM(") && f.content.split(/\r?\n/).filter(Boolean).length >= 7
  );
  check(
    proFiles.length === 2 &&
      kitFiles.length === 5 &&
      allFiles.length === 9 &&
      minByteSize >= 1500 &&
      csvFiles.length === 3 &&
      allCsvValid,
    `Deliverable quality ladder verified: PRO=2, KIT=5, ALL=9, minSize=${minByteSize}B (>=1.5KB), 3 live-formula UTF-8 BOM Excel CSVs`
  );

  const pnlCsv = delivMod.getDeliverableById("pnl-spreadsheet-template")?.content || "";
  const kpiCsv = delivMod.getDeliverableById("kpi-budget-task-tracker")?.content || "";
  const unitCsv = delivMod.getDeliverableById("conversion-funnel-unit-economics")?.content || "";
  check(
    pnlCsv.includes("=IF(H17>0,ROUND((J17-G17)/H17,0),ROUND(AVERAGE(I2:I16),0))") &&
      kpiCsv.includes("=IF(E7>0,ROUND(G7/E7*100,1),0)") &&
      !kpiCsv.includes("Weekly Applications") &&
      unitCsv.includes("=IF(K8>0,ROUND(L8/K8*100,2),0)"),
    "All 3 Excel CSV deliverables use 100% live summary formulas (blended FX, weighted deposit %, blended fee %) with zero metric contamination"
  );

  // 1b. Strict 1-to-1 Gumroad SKU isolation & placeholder URL rejection (prevents cross-tier 422 underpayment!)
  const onlyProUrls = {
    gumroadProUrl: "https://docforge.gumroad.com/l/pro-pass",
    gumroadBundleUrl: "",
    gumroadAllUrl: "",
  };
  check(
    cfgMod.resolveGumroadUrlForProduct("pro-pass", onlyProUrls) === "https://docforge.gumroad.com/l/pro-pass" &&
      cfgMod.resolveGumroadUrlForProduct("career-excel-bundle", onlyProUrls) === "" &&
      cfgMod.resolveGumroadUrlForProduct("automation-blueprint", onlyProUrls) === "" &&
      cfgMod.buildGumroadCheckoutUrl("https://gumroad.com/", "DFVP1234567", "a@b.com") === "" &&
      cfgMod.buildGumroadCheckoutUrl("https://evil.com/l/pro", "DFVP1234567", "a@b.com") === "" &&
      cfgMod.buildGumroadCheckoutUrl("https://docforge.gumroad.com/l/pro-pass", "DFVP1234567", "a@b.com").includes("order_code=DFVP1234567"),
    "Gumroad checkout mapping enforces strict per-SKU isolation (no cross-tier price fallback) and rejects bare placeholder/non-Gumroad URLs"
  );
  // 2. Entitlements helper monotonic progression
  const eFree = entMod.getTierEntitlements("FREE");
  const ePro = entMod.getTierEntitlements("PRO");
  const eKit = entMod.getTierEntitlements("KIT");
  const eAll = entMod.getTierEntitlements("ALL");
  check(
    eFree.rank === 0 &&
      ePro.rank === 1 &&
      eKit.rank === 2 &&
      eAll.rank === 3 &&
      entMod.normalizeTier("unknown") === "FREE" &&
      entMod.normalizeTier(true) === "PRO" &&
      entMod.hasTierAccess("ALL", "KIT") === true &&
      entMod.hasTierAccess("KIT", "ALL") === false &&
      entMod.hasTierAccess("PRO", "KIT") === false &&
      eFree.deliverableCount === 0 &&
      ePro.deliverableCount === 2 &&
      eKit.deliverableCount === 5 &&
      eAll.deliverableCount === 9,
    "Entitlements module enforces monotonic rank ordering and strict tier access boundaries"
  );

  // 3. Tool 1 (ATS CV Scorer) 4-tier differentiation & edge cases
  const cvSample = "SUMMARY: Built Python SQL ETL cutting manual hours by 40%. Responsible for reporting. dev@test.vn 0912345678\nSKILLS: Python, SQL\nEXPERIENCE:\n- Built ETL.";
  const jdSample = "Python SQL Docker Kubernetes Terraform AWS Airflow Spark dbt Grafana";
  const atsFree = engMod.analyzeCvAgainstJd(cvSample, jdSample, "FREE");
  const atsPro = engMod.analyzeCvAgainstJd(cvSample, jdSample, "PRO");
  const atsKit = engMod.analyzeCvAgainstJd(cvSample, jdSample, "KIT");
  const atsAll = engMod.analyzeCvAgainstJd(cvSample, jdSample, "ALL");

  check(
    atsFree.missingKeywords.length === 5 &&
      atsFree.proLockedExtras === true &&
      atsFree.sectionAudit.length === 0 &&
      atsFree.markdownReport === null &&
      atsPro.missingKeywords.length === 8 &&
      atsPro.sectionAudit.length === 0 &&
      atsPro.markdownReport === null &&
      atsKit.sectionAudit.length === 6 &&
      atsKit.sectionCoveragePct !== null &&
      atsKit.weakPhrases.some((w) => w.phrase === "responsible for") &&
      atsKit.xyzBulletTemplates.length >= 2 &&
      typeof atsKit.markdownReport === "string" &&
      atsKit.recruiterPitch === null &&
      atsKit.jsonReport === null &&
      typeof atsAll.recruiterPitch === "string" &&
      typeof atsAll.jsonReport === "string" &&
      JSON.parse(atsAll.jsonReport).tier === "ALL",
    "Tool 1 (ATS CV Scorer) unlocks distinct real outputs at every tier (FREE -> PRO -> KIT -> ALL)"
  );

  const batchBlockedKit = engMod.analyzeCvBatchJds(cvSample, ["JD1 Python SQL", "JD2 Rust Go"], "KIT");
  const batchAll = engMod.analyzeCvBatchJds(
    cvSample,
    [
      "Role A: Python SQL ETL Data",
      "Role B: Rust Go Zig C++ Embedded",
      "Role C: Python SQL Docker Kubernetes",
    ],
    "ALL"
  );
  const batchEmptyAll = engMod.analyzeCvBatchJds(cvSample, ["", "short"], "ALL");
  const batchEmptyCv = engMod.analyzeCvBatchJds("   ", ["Role A: Python SQL ETL Data", "Role B: Rust Go Zig"], "ALL");
  const splitCrlf = engMod.splitBatchJdsInput("Role 1: Python SQL ETL\r\n---   \r\nRole 2: TypeScript Next.js Docker");
  check(
    batchBlockedKit.unlocked === false &&
      batchAll.unlocked === true &&
      batchAll.results.length === 3 &&
      batchAll.bestMatchIndex === 0 &&
      batchEmptyAll.unlocked === true &&
      batchEmptyAll.results.length === 0 &&
      batchEmptyCv.bestMatchIndex === -1 &&
      splitCrlf.length === 2,
    "Tool 1 ALL-exclusive Multi-JD Batch Comparison blocks KIT, splits CRLF/spaced separators, avoids crowning empty CV as Best Fit & ranks accurately"
  );

  // 3b. DocForge's own EN + VI KIT Resume Templates must achieve 6/6 (100%) in KIT 6-Section Audit
  const resumePackContent = delivMod.getDeliverableById("bilingual-ats-resume-pack")?.content || "";
  const tpl1En = resumePackContent.split("## Template 1B")[0] || "";
  const tpl1Vi = (resumePackContent.split("## Template 1B")[1] || "").split("## Template 2")[0] || "";
  const auditTplEn = engMod.analyzeCvAgainstJd(tpl1En, jdSample, "KIT");
  const auditTplVi = engMod.analyzeCvAgainstJd(tpl1Vi, jdSample, "KIT");
  check(
    auditTplEn.sectionCoveragePct === 100 && auditTplVi.sectionCoveragePct === 100,
    `Tool 1 KIT 6-Section Audit scores 100% (6/6) on DocForge's own EN (${auditTplEn.sectionCoveragePct}%) & VI (${auditTplVi.sectionCoveragePct}%) Markdown Resume Templates`
  );

  // 4. Tool 2 (Excel/CSV Cleaner) 4-tier differentiation, key-column dedup & filter/split
  const crmCsv = [
    "Full Name,Email,Phone,City,Note",
    "nguyen van a,a@gmial.com,+84 912 345 678,HCM,Clean",
    "Nguyen Van A Updated,a@gmail.com,0912345678,Hanoi,Duplicate email different city",
    "tran thi b,b@company.vn,0987654321,Da Nang,=CMD|calc!A0",
    "le van c,c@company.vn,0901234567,HCM,Untouched row",
  ].join("\n");

  const csvPro = engMod.cleanCsvData(
    crmCsv,
    { deduplicate: true, trimSpaces: true, normalizeVnPhone: true, lowercaseEmails: true, fixEmailTypos: true, titleCaseNames: true, dedupKeyColumn: "Email", filterQuery: "HCM" },
    "PRO"
  );
  const csvKit = engMod.cleanCsvData(
    crmCsv,
    { deduplicate: true, trimSpaces: true, normalizeVnPhone: true, lowercaseEmails: true, fixEmailTypos: true, titleCaseNames: true, dedupKeyColumn: "Email", filterQuery: "HCM" },
    "KIT"
  );
  const csvAllFiltered = engMod.cleanCsvData(
    crmCsv,
    { deduplicate: true, trimSpaces: true, normalizeVnPhone: true, lowercaseEmails: true, fixEmailTypos: true, titleCaseNames: true, dedupKeyColumn: "Email", onlyModifiedRows: true },
    "ALL"
  );

  check(
    csvPro.dedupKeyUsed === null &&
      csvPro.cleanedRowCount === 4 &&
      csvPro.columnProfiles.length === 0 &&
      csvPro.jsonOutput === null &&
      csvKit.dedupKeyUsed === "Email" &&
      csvKit.cleanedRowCount === 3 &&
      csvKit.duplicatesRemoved === 1 &&
      csvKit.columnProfiles.length === 5 &&
      csvKit.columnProfiles[1].inferredType === "Email" &&
      csvKit.columnProfiles[2].inferredType === "Phone" &&
      typeof csvKit.jsonOutput === "string" &&
      typeof csvKit.auditMarkdown === "string" &&
      csvKit.automationBundleJson === null &&
      csvAllFiltered.cleanedRowCount === 2 &&
      csvAllFiltered.filteredOutCount === 1 &&
      typeof csvAllFiltered.automationBundleJson === "string" &&
      JSON.parse(csvAllFiltered.automationBundleJson).records.length === 2,
    "Tool 2 (CSV Cleaner) isolates PRO vs KIT (Email key-column dedup + column profiler + JSON/Audit) vs ALL (modified-row split + automation pipeline JSON)"
  );

  const mlCsv = 'Name,Note\nAlice,"Line 1\nLine 2 | pipe"';
  const mlCleaned = engMod.cleanCsvData(
    mlCsv,
    { deduplicate: true, trimSpaces: true, normalizeVnPhone: false, lowercaseEmails: false, titleCaseNames: false },
    "KIT"
  );
  const mlAuditLines = (mlCleaned.auditMarkdown || "").split("\n").filter((l) => l.startsWith("| Note |"));
  check(
    mlAuditLines.length === 1 && mlAuditLines[0].includes("Line 1 Line 2 / pipe"),
    "Tool 2 KIT Audit Markdown escapes newlines and pipes inside RFC-4180 multi-line sample cells cleanly"
  );
  // 5. Tool 3 (Study Quiz & Anki) 4-tier differentiation + OWASP safety on Reversed Anki CSV
  const notes = Array.from({ length: 7 }, (_, i) => `Term ${i + 1}: Definition number ${i + 1} with details`).join("\n") +
    "\n=EVIL_TERM: =HYPERLINK(\"http://bad\") formula check";
  const qFree = engMod.generateStudyQuiz(notes, "FREE");
  const qPro = engMod.generateStudyQuiz(notes, "PRO");
  const qKit = engMod.generateStudyQuiz(notes, "KIT");
  const qAll = engMod.generateStudyQuiz(notes, "ALL");

  check(
    qFree.questions.length === 5 &&
      qFree.ankiReversedCsvWithBom === "" &&
      qPro.questions.length === 8 &&
      qPro.ankiReversedCsvWithBom === "" &&
      qPro.examWithAnswerKeyMarkdown === "" &&
      qKit.ankiReversedCsvWithBom.startsWith("\uFEFFFront,Back,Tags\r\n") &&
      qKit.ankiReversedCsvWithBom.includes("'=EVIL_TERM") &&
      qKit.studySheetMarkdown.includes("# DocForge Study Revision Sheet") &&
      qKit.examWithAnswerKeyMarkdown === "" &&
      qKit.lmsJsonOutput === "" &&
      qAll.examWithAnswerKeyMarkdown.includes("## Section 2: Answer Key") &&
      JSON.parse(qAll.lmsJsonOutput).totalQuestions === 8,
    "Tool 3 (Quiz & Anki) unlocks distinct outputs across FREE (5) -> PRO (unlimited + Cloze) -> KIT (OWASP-safe Reversed CSV + Study Sheet) -> ALL (Exam+Key + LMS JSON)"
  );

  // 6. Tool 4 (Invoice) Multi-Currency, Milestone Split, OWASP CSV & XSS-Safe Standalone HTML
  const usdTotals = engMod.calculateInvoiceTotals(
    [{ description: "Audit", qty: 1.5, unitPrice: 99.99 }],
    10,
    5,
    "USD"
  );
  const split = engMod.calculateMilestoneSplit(usdTotals.grandTotal, 50, "USD");
  const invPayload = {
    sellerName: "<script>alert(1)</script> Studio",
    clientName: "Client & Co",
    invoiceNo: "=CMD|calc",
    issueDate: "2026-12-14",
    dueDate: "2026-12-21",
    currency: "USD",
    items: usdTotals.normalizedItems,
    subtotal: usdTotals.subtotal,
    discountPct: usdTotals.safeDiscountPct,
    discountAmount: usdTotals.discountAmount,
    taxPct: usdTotals.safeTaxPct,
    taxAmount: usdTotals.taxAmount,
    grandTotal: usdTotals.grandTotal,
    depositPct: 50,
    paymentNotes: "50% upfront <img src=x onerror=alert(1)>",
    paymentRail: "solana",
    solanaWallet: "DJgiXo4j9kMWy7Kv28dwzJKv4nMxjjGEw84hVYFYrxpo",
    usdcAmount: usdTotals.grandTotal,
    accentColor: "javascript:alert(1)",
  };
  const invCsv = engMod.buildInvoiceCsv(invPayload);
  const invHtml = engMod.buildStandaloneInvoiceHtml({
    ...invPayload,
    qrImageDataUrl: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  });
  const invHtmlBadQr = engMod.buildStandaloneInvoiceHtml({
    ...invPayload,
    paymentRail: "vietqr",
    qrImageDataUrl: "data:image/svg+xml;base64,PHN2ZyBvbmxvYWQ9YWxlcnQoMSk+PC9zdmc+",
  });
  const invJson = engMod.buildInvoiceAccountingJson(invPayload);

  check(
    usdTotals.subtotal === 149.99 &&
      Math.abs(split.depositAmount + split.balanceAmount - usdTotals.grandTotal) < 0.001 &&
      invCsv.startsWith("\uFEFF") &&
      invCsv.includes("'=CMD|calc") &&
      !invHtml.includes("<script>") &&
      !invHtml.includes("<img src=x") &&
      !invHtml.includes("javascript:alert") &&
      invHtml.includes("&lt;script&gt;") &&
      invHtml.includes("#0f172a") &&
      invHtml.includes('src="data:image/png;base64,') &&
      !invHtmlBadQr.includes("data:image/svg+xml") &&
      !invHtmlBadQr.includes("Bank Transfer / VietQR") &&
      invHtmlBadQr.includes("International Payment (USD)") &&
      JSON.parse(invJson).totals.grandTotal === usdTotals.grandTotal,
    "Tool 4 (Invoice) handles exact USD cents, milestone reconciliation, OWASP CSV, embedded PNG QR, SVG/XSS blocking & non-VND VietQR suppression"
  );

  // 7. Static security check on new files (no eval / no innerHTML / deliverables.ts never imported by client components)
  const newFiles = [
    "src/lib/entitlements.ts",
    "src/lib/vietqr-emv.ts",
    "src/app/store/StoreClient.tsx",
    "src/app/components/HomePricingPreview.tsx",
  ];
  for (const rel of newFiles) {
    const src = fs.readFileSync(path.join(ROOT, rel), "utf8");
    check(
      !/\beval\s*\(|new Function\s*\(|dangerouslySetInnerHTML|\.innerHTML\s*=/.test(src),
      `Security scan clean on ${rel}`
    );
  }
  const storeClientSrc = fs.readFileSync(path.join(ROOT, "src", "app", "store", "StoreClient.tsx"), "utf8");
  check(
    !storeClientSrc.includes('from "@/lib/deliverables"') || storeClientSrc.includes('import type { DeliverableMeta } from "@/lib/deliverables"'),
    "StoreClient uses type-only import from deliverables.ts (paid file contents stay server-only!)"
  );

  // 8. Live HTTP E2E against built production Next.js server
  const buildIdPath = path.join(ROOT, ".next", "BUILD_ID");
  if (fs.existsSync(buildIdPath)) {
    const port = await getFreePort();
    const baseUrl = `http://127.0.0.1:${port}`;
    const runtimeDbPath = path.join(ROOT, "data", "runtime-db.json");
    const hadRuntimeDb = fs.existsSync(runtimeDbPath);
    const prevRuntimeDb = hadRuntimeDb ? fs.readFileSync(runtimeDbPath, "utf8") : null;
    const adminPassword = "test-packages-admin-999";

    const nextBin = path.join(ROOT, "node_modules", "next", "dist", "bin", "next");
    const child = spawn(process.execPath, [nextBin, "start", "-H", "127.0.0.1", "-p", String(port)], {
      cwd: ROOT,
      env: {
        ...process.env,
        NODE_ENV: "production",
        APP_SECRET: "test-packages-secret-32-chars-minimum-ok",
        ADMIN_PASSWORD: adminPassword,
        SUPABASE_URL: "",
        SUPABASE_SERVICE_ROLE_KEY: "",
      },
      stdio: ["ignore", "pipe", "pipe"],
    });

    try {
      const ready = await waitForServer(baseUrl, 25000);
      check(ready, "Local production Next.js server booted cleanly for Package & Tier HTTP E2E tests");
      if (ready) {
        await runHttpPackagesE2e(baseUrl, adminPassword, allDeliverables);
      }
    } finally {
      child.kill();
      await new Promise((r) => setTimeout(r, 300));
      if (hadRuntimeDb && prevRuntimeDb !== null) {
        fs.writeFileSync(runtimeDbPath, prevRuntimeDb, "utf8");
      } else if (fs.existsSync(runtimeDbPath)) {
        try {
          fs.unlinkSync(runtimeDbPath);
        } catch {}
      }
    }
  } else {
    console.warn("  [WARN] .next/BUILD_ID not found — run `npm run build` before `npm run audit:packages`.");
  }

  console.log(`\nPackages & Tier Differentiation Audit Summary: ${passed} passed, ${findings.length} failed.`);
  if (findings.length > 0) {
    console.error("Findings:", findings);
    process.exit(1);
  }
}

runAudit().catch((err) => {
  console.error("Packages Audit crashed:", err);
  process.exit(1);
});
