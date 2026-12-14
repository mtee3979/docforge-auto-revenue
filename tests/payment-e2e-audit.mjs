// DocForge AI — Comprehensive Payment Reliability, Security & E2E Regression Audit Suite
// Covers: VietQR (EMVCo NAPAS247 + Casso/SePay/PayOS), PayPal, Gumroad, Solana separation,
// License verification, Gated Downloads, Admin confirmation & Serverless cold-start recovery.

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
      const port = typeof addr === "object" && addr ? addr.port : 3199;
      srv.close(() => resolve(port));
    });
  });
}

async function waitForServer(baseUrl, timeoutMs = 25000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`${baseUrl}/api/orders/DFINVALID000`, { cache: "no-store" });
      if (res.status === 404 || res.status === 400) return true;
    } catch {
      // Server still booting
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  return false;
}

async function runHttpE2e(baseUrl, secrets) {
  console.log(`\n--- Running Live HTTP Payment E2E Suite against ${baseUrl} ---`);

  // 1. Order creation validations
  const badJsonRes = await fetch(`${baseUrl}/api/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "{not-json",
  });
  const arrBodyRes = await fetch(`${baseUrl}/api/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: "[]",
  });
  const badProdRes = await fetch(`${baseUrl}/api/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ productId: "nonexistent-plan", market: "VN" }),
  });
  const badEmailRes = await fetch(`${baseUrl}/api/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ productId: "pro-pass", market: "VN", email: "not-an-email" }),
  });
  check(
    badJsonRes.status === 400 &&
      arrBodyRes.status === 400 &&
      badProdRes.status === 404 &&
      badEmailRes.status === 400,
    "POST /api/orders rejects malformed JSON, arrays, unknown products (404), and invalid emails (400)"
  );

  // 2. Create VN VietQR order & verify EMVCo payload + VietQR URL + GET status
  const vnOrderRes = await fetch(`${baseUrl}/api/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      productId: "pro-pass",
      market: "VN",
      email: "khach@example.com",
      name: "Nguyen Test",
      utmSource: "payment-e2e",
    }),
  });
  const vnOrder = await vnOrderRes.json();
  const vnCode = vnOrder?.order?.order_code;
  check(
    vnOrderRes.status === 200 &&
      /^DFVP[A-Z0-9]{7}$/.test(vnCode) &&
      vnOrder.order.amount === 49000 &&
      vnOrder.order.currency === "VND" &&
      vnOrder.vietqr.bankId === "MB" &&
      vnOrder.vietqr.accountNo === "63012345678979" &&
      vnOrder.vietqr.accountName === "NGUYEN TAN MINH" &&
      vnOrder.vietqr.configured === true &&
      vnOrder.vietqr.bankBin === "970422" &&
      typeof vnOrder.vietqr.emvQrPayload === "string" &&
      vnOrder.vietqr.emvQrPayload.includes("970422") &&
      vnOrder.vietqr.emvQrPayload.includes("63012345678979") &&
      vnOrder.vietqr.emvQrPayload.includes(vnCode) &&
      vnOrder.solana.orderToken === null &&
      vnOrderRes.headers.get("cache-control") === "no-store",
    "POST /api/orders (VN) emits typed DFVP code, MB Bank VietQR URL, NAPAS247 EMVCo payload & no-store headers"
  );

  const getPendingRes = await fetch(`${baseUrl}/api/orders/${encodeURIComponent(vnCode)}`);
  const getPending = await getPendingRes.json();
  const getBadCodeRes = await fetch(`${baseUrl}/api/orders/INVALID_CODE!!!`);
  const getMissingRes = await fetch(`${baseUrl}/api/orders/DFVP0000000`);
  check(
    getPendingRes.status === 200 &&
      getPending.status === "PENDING" &&
      getPending.license_key === null &&
      getBadCodeRes.status === 400 &&
      getMissingRes.status === 404,
    "GET /api/orders/[code] returns PENDING without leaking license key, 400 on bad format & 404 on unknown code"
  );

  // 3. Create GLOBAL (PayPal.me) & SOLANA_DEVNET orders
  const globalOrderRes = await fetch(`${baseUrl}/api/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ productId: "career-excel-bundle", market: "GLOBAL", email: "buyer@global.io" }),
  });
  const globalOrder = await globalOrderRes.json();
  const globalCode = globalOrder?.order?.order_code;
  check(
    globalOrderRes.status === 200 &&
      /^DFGK[A-Z0-9]{7}$/.test(globalCode) &&
      globalOrder.order.payment_method === "PAYPAL" &&
      globalOrder.order.amount === 7.99 &&
      globalOrder.global.paypalMeUrl === "https://www.paypal.com/paypalme/MinhNguyen161842/7.99USD" &&
      globalOrder.solana.orderToken === null,
    "POST /api/orders (GLOBAL) sets PAYPAL method when PayPal.me active, builds exact 7.99USD PayPal.me URL"
  );

  const solOrderRes = await fetch(`${baseUrl}/api/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ productId: "pro-pass", market: "SOLANA_DEVNET" }),
  });
  const solOrder = await solOrderRes.json();
  const solCode = solOrder?.order?.order_code;
  check(
    solOrderRes.status === 200 &&
      /^DFSP[A-Z0-9]{7}$/.test(solCode) &&
      typeof solOrder.solana.orderToken === "string" &&
      solOrder.solana.orderToken.startsWith("v1."),
    "POST /api/orders (SOLANA_DEVNET) emits typed DFSP code and signed v1 orderToken"
  );

  // 4. Casso / SePay / PayOS webhook security & settlement E2E
  const cassoUnauth = await fetch(`${baseUrl}/api/webhooks/casso`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "secure-token": "wrong-secret" },
    body: JSON.stringify({ data: [] }),
  });
  check(cassoUnauth.status === 401, "Casso/SePay webhook rejects unauthorized token (HTTP 401)");

  // Attack: NaN amount exploit + underpayment + outgoing SePay + cross-market Solana/Global settlement
  const cassoAttacksRes = await fetch(`${baseUrl}/api/webhooks/casso`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "secure-token": secrets.cassoSecret },
    body: JSON.stringify({
      error: 0,
      data: [
        { tid: "TX-NAN-1", description: `TT_${vnCode}_MB`, amount: "invalid-amount" },
        { tid: "TX-UNDER-1", description: `TT_${vnCode}_MB`, amount: 48999 },
        { tid: "TX-CROSS-SOL", description: `PAY ${solCode}`, amount: 49000 },
        { tid: "TX-CROSS-GLB", description: `PAY ${globalCode}`, amount: 250000 },
        { tid: "TX-COLD-SOL", description: "PAY DFSP99ABCDE", amount: 50000 },
      ],
    }),
  });
  const cassoAttacks = await cassoAttacksRes.json();
  const statuses = new Map((cassoAttacks.processed || []).map((p) => [`${p.orderCode}:${p.status}`, true]));
  check(
    cassoAttacksRes.status === 200 &&
      cassoAttacks.received === 4 && // NaN amount dropped completely!
      statuses.has(`${vnCode}:UNDERPAID`) &&
      statuses.has(`${solCode}:WRONG_MARKET`) &&
      statuses.has(`${globalCode}:WRONG_MARKET`) &&
      statuses.has("DFSP99ABCDE:WRONG_MARKET"),
    "Casso webhook blocks NaN amount bypass, 1 VND underpayment, and cross-market Global/Solana settlement (including cold-container DFSP)"
  );

  // SePay outgoing transfer MUST be ignored
  const sepayOutRes = await fetch(`${baseUrl}/api/webhooks/casso`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Apikey ${secrets.cassoSecret}` },
    body: JSON.stringify({
      id: 99001,
      transferType: "out",
      transferAmount: 49000,
      content: vnCode,
    }),
  });
  const sepayOut = await sepayOutRes.json();
  check(
    sepayOutRes.status === 200 && sepayOut.received === 0,
    "SePay webhook ignores outgoing debit transfers (transferType !== 'in')"
  );

  // Genuine SePay incoming transfer with underscore-wrapped memo ("TT_DFVP..._MB")
  const sepayInRes = await fetch(`${baseUrl}/api/webhooks/casso`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Apikey ${secrets.cassoSecret}` },
    body: JSON.stringify({
      id: 99002,
      referenceCode: "FT26348001234",
      transferType: "in",
      transferAmount: 49000,
      content: `MBVCB_TT_${vnCode}_DOCFORGE`,
    }),
  });
  const sepayIn = await sepayInRes.json();
  const vnLicenseKey = sepayIn?.processed?.[0]?.licenseKey;
  check(
    sepayInRes.status === 200 &&
      sepayIn.success === true &&
      sepayIn.processed?.[0]?.status === "PAID" &&
      /^DFPRO-PRO-[A-F0-9]{6}-[A-F0-9]{8}$/.test(vnLicenseKey || ""),
    "SePay incoming webhook settles underscore-wrapped bank memo and issues authentic HMAC PRO key"
  );

  // Poll GET /api/orders/[code] -> now PAID with licenseKey
  const getPaidVn = await (await fetch(`${baseUrl}/api/orders/${encodeURIComponent(vnCode)}`)).json();
  check(
    getPaidVn.status === "PAID" && getPaidVn.license_key === vnLicenseKey,
    "GET /api/orders/[code] reflects PAID status and delivers the exact issued License Key"
  );

  // Idempotent duplicate SePay webhook delivery + TX_REPLAY attack against a 2nd VN order
  const sepayDup = await (
    await fetch(`${baseUrl}/api/webhooks/casso`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Apikey ${secrets.cassoSecret}` },
      body: JSON.stringify({
        id: 99002,
        referenceCode: "FT26348001234",
        transferType: "in",
        transferAmount: 49000,
        content: vnCode,
      }),
    })
  ).json();

  const vnOrder2 = await (
    await fetch(`${baseUrl}/api/orders`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ productId: "pro-pass", market: "VN", email: "user2@example.com" }),
    })
  ).json();
  const vnCode2 = vnOrder2.order.order_code;
  const sepayReplay = await (
    await fetch(`${baseUrl}/api/webhooks/casso`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Apikey ${secrets.cassoSecret}` },
      body: JSON.stringify({
        id: 99002,
        referenceCode: "FT26348001234",
        transferType: "in",
        transferAmount: 49000,
        content: vnCode2,
      }),
    })
  ).json();
  check(
    sepayDup.processed?.[0]?.status === "ALREADY_PAID" &&
      sepayDup.processed?.[0]?.licenseKey === vnLicenseKey &&
      sepayReplay.processed?.[0]?.status === "TX_REPLAY",
    "Casso/SePay webhook is idempotent on duplicate delivery and blocks TX_REPLAY across orders"
  );

  // Cold-container serverless recovery via PayOS format for typed DFVK... (79k) + underpaid DFVA... (129k)
  const coldKitCode = "DFVK99ABC12";
  const coldAllCode = "DFVA99XYZ34";
  const payosColdKit = await (
    await fetch(`${baseUrl}/api/webhooks/casso`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "secure-token": secrets.cassoSecret },
      body: JSON.stringify({
        code: "00",
        success: true,
        data: { reference: "PAYOS-REF-79K", amount: 79000, description: `Thanh toan ${coldKitCode}` },
      }),
    })
  ).json();
  const payosColdUnder = await (
    await fetch(`${baseUrl}/api/webhooks/casso`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "secure-token": secrets.cassoSecret },
      body: JSON.stringify({
        code: "00",
        success: true,
        data: { reference: "PAYOS-REF-UNDER", amount: 49000, description: coldAllCode },
      }),
    })
  ).json();
  const coldKitKey = payosColdKit?.processed?.[0]?.licenseKey;
  check(
    payosColdKit.processed?.[0]?.status === "PAID" &&
      /^DFPRO-KIT-/.test(coldKitKey || "") &&
      payosColdUnder.processed?.[0]?.status === "UNDERPAID",
    "Serverless cold-container recovery settles typed VN DFVK (79k -> KIT key) and rejects underpaid DFVA (49k vs 129k)"
  );

  // 5. PayPal webhook E2E (auth, currency, NaN/underpaid, cross-market, settlement, idempotency, replay, cold ALL tier)
  const ppUnauth = await fetch(`${baseUrl}/api/webhooks/paypal`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ event_type: "PAYMENT.CAPTURE.COMPLETED" }),
  });
  const ppBadAmt = await fetch(`${baseUrl}/api/webhooks/paypal`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-webhook-token": secrets.paypalToken },
    body: JSON.stringify({
      event_type: "PAYMENT.CAPTURE.COMPLETED",
      resource: { id: "PP-BAD-AMT", custom_id: globalCode, amount: { value: "0", currency_code: "USD" } },
    }),
  });
  const ppBadCur = await fetch(`${baseUrl}/api/webhooks/paypal`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-webhook-token": secrets.paypalToken },
    body: JSON.stringify({
      event_type: "PAYMENT.CAPTURE.COMPLETED",
      resource: { id: "PP-BAD-CUR", custom_id: globalCode, amount: { value: "500", currency_code: "JPY" } },
    }),
  });
  const ppUnder = await fetch(`${baseUrl}/api/webhooks/paypal`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-webhook-token": secrets.paypalToken },
    body: JSON.stringify({
      event_type: "PAYMENT.CAPTURE.COMPLETED",
      resource: { id: "PP-UNDER", custom_id: globalCode, amount: { value: "4.99", currency_code: "USD" } },
    }),
  });
  const ppCross = await fetch(`${baseUrl}/api/webhooks/paypal`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-webhook-token": secrets.paypalToken },
    body: JSON.stringify({
      event_type: "PAYMENT.CAPTURE.COMPLETED",
      resource: { id: "PP-CROSS", custom_id: vnCode2, amount: { value: "12.99", currency_code: "USD" } },
    }),
  });
  check(
    ppUnauth.status === 401 &&
      ppBadAmt.status === 400 &&
      ppBadCur.status === 400 &&
      ppUnder.status === 422 &&
      ppCross.status === 409,
    "PayPal webhook blocks unauth (401), $0 amount (400), non-USD JPY (400), underpayment (422) & VN cross-market (409)"
  );

  // Genuine PayPal capture with orderCode inside note_to_payer
  const ppPaidRes = await fetch(`${baseUrl}/api/webhooks/paypal`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-webhook-token": secrets.paypalToken },
    body: JSON.stringify({
      event_type: "PAYMENT.CAPTURE.COMPLETED",
      resource: {
        id: "PP-CAPTURE-799",
        note_to_payer: `Thanks! Order ${globalCode}`,
        amount: { value: "7.99", currency_code: "USD" },
      },
    }),
  });
  const ppPaid = await ppPaidRes.json();
  const ppDupRes = await fetch(`${baseUrl}/api/webhooks/paypal`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-webhook-token": secrets.paypalToken },
    body: JSON.stringify({
      event_type: "PAYMENT.CAPTURE.COMPLETED",
      resource: { id: "PP-CAPTURE-799", custom_id: globalCode, amount: { value: "7.99", currency_code: "USD" } },
    }),
  });
  const ppDup = await ppDupRes.json();
  const ppReplayRes = await fetch(`${baseUrl}/api/webhooks/paypal`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-webhook-token": secrets.paypalToken },
    body: JSON.stringify({
      event_type: "PAYMENT.CAPTURE.COMPLETED",
      resource: { id: "PP-CAPTURE-799", custom_id: "DFGP99NEW01", amount: { value: "7.99", currency_code: "USD" } },
    }),
  });
  const ppColdAllRes = await fetch(`${baseUrl}/api/webhooks/paypal`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-webhook-token": secrets.paypalToken },
    body: JSON.stringify({
      event_type: "PAYMENT.CAPTURE.COMPLETED",
      resource: { id: "PP-CAPTURE-1299", amount: { value: "12.99", currency_code: "USD" } },
    }),
  });
  const ppColdAll = await ppColdAllRes.json();
  const allLicenseKey = ppColdAll?.licenseKey;
  check(
    ppPaidRes.status === 200 &&
      ppPaid.alreadyPaid === false &&
      /^DFPRO-KIT-/.test(ppPaid.licenseKey || "") &&
      ppDupRes.status === 200 &&
      ppDup.alreadyPaid === true &&
      ppDup.licenseKey === ppPaid.licenseKey &&
      ppReplayRes.status === 409 &&
      ppColdAllRes.status === 200 &&
      ppColdAll.productId === "automation-blueprint" &&
      /^DFPRO-ALL-/.test(allLicenseKey || ""),
    "PayPal webhook extracts code from note, settles KIT key, stays idempotent on retry, blocks replay (409), and resolves $12.99 cold payment to ALL tier"
  );

  // 6. Gumroad webhook E2E (auth, seller_id omission fail-closed, refunded ignored, underpaid 422, form-urlencoded settle, replay 409)
  const grNoSeller = await fetch(`${baseUrl}/api/webhooks/gumroad?token=${encodeURIComponent(secrets.gumroadToken)}`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ sale_id: "GR-1", price: "499", product_name: "Pro Pass" }),
  });
  const grRefund = await fetch(`${baseUrl}/api/webhooks/gumroad?token=${encodeURIComponent(secrets.gumroadToken)}`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      seller_id: secrets.gumroadSellerId,
      sale_id: "GR-REFUND",
      price: "499",
      refunded: "true",
    }),
  });
  const grRefundBody = await grRefund.json();
  const grUnder = await fetch(`${baseUrl}/api/webhooks/gumroad?token=${encodeURIComponent(secrets.gumroadToken)}`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      seller_id: secrets.gumroadSellerId,
      sale_id: "GR-UNDER",
      price: "100",
      product_name: "AI Automation Playbook",
    }),
  });
  const grOkRes = await fetch(`${baseUrl}/api/webhooks/gumroad?token=${encodeURIComponent(secrets.gumroadToken)}`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      seller_id: secrets.gumroadSellerId,
      sale_id: "GR-SALE-499",
      price: "499",
      currency: "usd",
      email: "gr@example.com",
      product_name: "DocForge Pro Pass",
    }),
  });
  const grOk = await grOkRes.json();
  const grReplay = await fetch(`${baseUrl}/api/webhooks/gumroad?token=${encodeURIComponent(secrets.gumroadToken)}`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      seller_id: secrets.gumroadSellerId,
      sale_id: "GR-SALE-499",
      price: "499",
      order_code: "DFGP99NEW02",
    }),
  });
  check(
    grNoSeller.status === 403 &&
      grRefund.status === 200 &&
      grRefundBody.ignored === "refunded_or_disputed" &&
      grUnder.status === 422 &&
      grOkRes.status === 200 &&
      /^DFPRO-PRO-/.test(grOk.licenseKey || "") &&
      grReplay.status === 409,
    "Gumroad webhook enforces seller_id even when omitted (403), skips refunds, blocks underpaid (422), settles form Ping & blocks replay (409)"
  );

  // 7. License verify + Gated downloads end-to-end (PRO vs ALL tier isolation)
  const verPro = await (await fetch(`${baseUrl}/api/license/verify?key=${encodeURIComponent(vnLicenseKey)}`)).json();
  const verAll = await (await fetch(`${baseUrl}/api/license/verify?key=${encodeURIComponent(allLicenseKey)}`)).json();
  const dlProAllowed = await fetch(
    `${baseUrl}/api/download?id=ats-resume-checklist&key=${encodeURIComponent(vnLicenseKey)}`
  );
  const dlProBlocked = await fetch(
    `${baseUrl}/api/download?id=ai-automation-prompts&key=${encodeURIComponent(vnLicenseKey)}`
  );
  const dlAllAllowed = await fetch(
    `${baseUrl}/api/download?id=ai-automation-prompts&key=${encodeURIComponent(allLicenseKey)}`
  );
  const dlTampered = await fetch(
    `${baseUrl}/api/download?id=ats-resume-checklist&key=${encodeURIComponent(vnLicenseKey.slice(0, -1) + "0")}`
  );
  check(
    verPro.valid === true &&
      verPro.tier === "PRO" &&
      verAll.valid === true &&
      verAll.tier === "ALL" &&
      dlProAllowed.status === 200 &&
      dlProAllowed.headers.get("x-content-type-options") === "nosniff" &&
      dlProBlocked.status === 403 &&
      dlAllAllowed.status === 200 &&
      dlTampered.status === 403,
    "License verification & gated downloads enforce exact PRO/ALL tier isolation and security headers end-to-end"
  );

  // 8. Admin manual confirmation + idempotency + OWASP-safe CSV export
  const adminUnauth = await fetch(`${baseUrl}/api/admin/stats`, {
    headers: { "x-admin-password": "wrong" },
  });
  const adminManual = await fetch(`${baseUrl}/api/admin/stats`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-admin-password": secrets.adminPassword },
    body: JSON.stringify({
      action: "manual_confirm_payment",
      orderCode: "DFVP88MAN01",
      productId: "pro-pass",
      market: "VN",
    }),
  });
  const adminManualJson = await adminManual.json();
  const adminManualDup = await (
    await fetch(`${baseUrl}/api/admin/stats`, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-admin-password": secrets.adminPassword },
      body: JSON.stringify({ action: "confirm_payment", orderCode: "DFVP88MAN01" }),
    })
  ).json();
  const adminVerifyManualKey = await (
    await fetch(`${baseUrl}/api/license/verify?key=${encodeURIComponent(adminManualJson.licenseKey || "")}`)
  ).json();
  // Create an order with formula-injection UTM to prove Admin P&L CSV export neutralizes it on the wire
  await fetch(`${baseUrl}/api/orders`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ productId: "pro-pass", market: "VN", utmSource: "=CMD|calc" }),
  });

  const adminCsvRes = await fetch(`${baseUrl}/api/admin/stats?format=csv`, {
    headers: { "x-admin-password": secrets.adminPassword },
  });
  const adminCsvBytes = new Uint8Array(await adminCsvRes.arrayBuffer());
  const hasUtf8Bom =
    adminCsvBytes.length >= 3 &&
    adminCsvBytes[0] === 0xef &&
    adminCsvBytes[1] === 0xbb &&
    adminCsvBytes[2] === 0xbf;
  const adminCsvText = Buffer.from(adminCsvBytes.slice(3)).toString("utf8");
  check(
    adminUnauth.status === 401 &&
      adminManual.status === 200 &&
      adminManualJson.ok === true &&
      adminManualDup.alreadyPaid === true &&
      adminVerifyManualKey.valid === true &&
      adminCsvRes.status === 200 &&
      hasUtf8Bom &&
      adminCsvText.startsWith("OrderCode,") &&
      adminCsvText.includes("'=CMD|calc"),
    "Admin stats API enforces auth (401), supports manual cold-order confirmation, is idempotent, and exports UTF-8 BOM + OWASP-safe CSV"
  );
}

async function runAudit() {
  console.log("=== DocForge AI — Payment Reliability, Security & E2E Audit ===");

  const payMod = await import(pathToFileURL(path.join(ROOT, "src", "lib", "payments.ts")).href);
  const cfgMod = await import(pathToFileURL(path.join(ROOT, "src", "lib", "config.ts")).href);
  const licMod = await import(pathToFileURL(path.join(ROOT, "src", "lib", "license.ts")).href);
  const seoMod = await import(pathToFileURL(path.join(ROOT, "src", "lib", "seo.ts")).href);

  // 1. EMVCo NAPAS247 VietQR & CRC-16/CCITT-FALSE Verification
  check(
    payMod.crc16CcittFalse("123456789") === "29B1",
    "EMVCo CRC-16/CCITT-FALSE matches official ISO/IEC 13239 check vector ('123456789' -> '29B1')"
  );
  const emvMb = payMod.buildEmvVietQrPayload({
    bankId: "MB",
    accountNo: "63012345678979",
    amountVnd: 49000,
    memo: "DFVP1234567",
  });
  const emvWithoutCrc = emvMb ? emvMb.slice(0, -4) : "";
  const emvCrc = emvMb ? emvMb.slice(-4) : "";
  check(
    typeof emvMb === "string" &&
      emvMb.startsWith("000201010212") &&
      emvMb.includes("0010A000000727012800069704220114630123456789790208QRIBFTTA") &&
      emvMb.includes("5303704") &&
      emvMb.includes("540549000") &&
      emvMb.includes("5802VN") &&
      emvMb.includes("62150811DFVP1234567") &&
      emvWithoutCrc.endsWith("6304") &&
      payMod.crc16CcittFalse(emvWithoutCrc) === emvCrc,
    "buildEmvVietQrPayload generates spec-compliant NAPAS247 EMVCo QR for MB Bank (BIN 970422) with valid CRC-16"
  );
  check(
    payMod.buildEmvVietQrPayload({ bankId: "MB", accountNo: "0000000000", amountVnd: 49000, memo: "DF1" }) === null &&
      payMod.buildEmvVietQrPayload({ bankId: "UNKNOWN", accountNo: "63012345678979", amountVnd: 49000 }) === null,
    "buildEmvVietQrPayload refuses placeholder 0000000000 accounts and unknown bank codes"
  );

  // 2. PayPal.me URL builder safety
  check(
    cfgMod.buildPayPalMeUrl("https://www.paypal.com/paypalme/MinhNguyen161842/", 4.99) ===
      "https://www.paypal.com/paypalme/MinhNguyen161842/4.99USD" &&
      cfgMod.buildPayPalMeUrl("https://paypal.me/MinhNguyen161842", 12.99) ===
        "https://paypal.me/MinhNguyen161842/12.99USD" &&
      cfgMod.buildPayPalMeUrl("http://paypal.me/MinhNguyen161842", 4.99) === "" &&
      cfgMod.buildPayPalMeUrl("https://evil-phish.com/paypalme/test", 4.99) === "" &&
      cfgMod.buildPayPalMeUrl("https://www.paypal.com/paypalme/test", 0) === "",
    "buildPayPalMeUrl normalizes trailing slashes and blocks http://, non-PayPal domains & non-positive amounts"
  );

  // 3. Timing-safe webhook authentication & fail-closed production enforcement
  check(
    payMod.timingSafeSecretEquals("secret-123", "secret-123") &&
      !payMod.timingSafeSecretEquals("secret-124", "secret-123") &&
      !payMod.timingSafeSecretEquals("short", "much-longer-secret") &&
      !payMod.timingSafeSecretEquals("", "") &&
      payMod.isWebhookSecretValid({ providedCandidates: [], configuredSecret: "", nodeEnv: "production" }).ok === false &&
      payMod.isWebhookSecretValid({ providedCandidates: [], configuredSecret: "", nodeEnv: "development" }).ok === true &&
      payMod.extractAuthHeaderToken("apikey MY_KEY_123") === "MY_KEY_123" &&
      payMod.extractAuthHeaderToken("Bearer  TOK_456 ") === "TOK_456",
    "Webhook auth uses constant-time comparison, parses case-insensitive Apikey/Bearer & fails closed in production when unset"
  );

  // 4. Strict positive amount parsing & integer-unit sufficiency checks
  check(
    payMod.parseStrictPositiveAmount(49000) === 49000 &&
      payMod.parseStrictPositiveAmount("49,000") === 49000 &&
      payMod.parseStrictPositiveAmount("4.99") === 4.99 &&
      payMod.parseStrictPositiveAmount(0) === null &&
      payMod.parseStrictPositiveAmount(-100) === null &&
      payMod.parseStrictPositiveAmount(Number.NaN) === null &&
      payMod.parseStrictPositiveAmount(Number.POSITIVE_INFINITY) === null &&
      payMod.parseStrictPositiveAmount("abc") === null &&
      payMod.parseStrictPositiveAmount("49,00") === null &&
      payMod.isAmountSufficient(4.99, 4.99, "USD") === true &&
      payMod.isAmountSufficient(4.98, 4.99, "USD") === false &&
      payMod.isAmountSufficient(49000, 49000, "VND") === true &&
      payMod.isAmountSufficient(48999, 49000, "VND") === false,
    "Strict amount parser blocks NaN/zero/negative/malformed strings and compares exact VND integers & USD cents"
  );

  // 5. Typed order codes & underscore-safe bank memo extraction
  const allProducts = seoMod.getProducts();
  let typedCodesOk = true;
  for (const mkt of ["VN", "GLOBAL", "SOLANA_DEVNET"]) {
    for (const p of allProducts) {
      const code = licMod.generateOrderCode(mkt, p.id);
      const parsed = payMod.parseOrderCodeMeta(code);
      if (!payMod.isValidOrderCode(code) || parsed?.market !== mkt || parsed?.productId !== p.id) {
        typedCodesOk = false;
      }
    }
  }
  const legacyCode = licMod.generateOrderCode();
  check(
    typedCodesOk && payMod.isValidOrderCode(legacyCode),
    "Typed order codes round-trip all 9 (market x product) combinations cleanly while preserving legacy compatibility"
  );

  const extracted1 = payMod.extractOrderCodesFromText("MBVCB.5123_TT_DFVP1234567_MB-CT");
  const extracted2 = payMod.extractOrderCodesFromText("XDFVP1234567 DFVP123456799999");
  check(
    extracted1.length === 1 && extracted1[0] === "DFVP1234567" && extracted2.length === 0,
    "extractOrderCodesFromText handles VN bank underscores/dots while blocking prefix/suffix spoofing"
  );

  // 6. Bank transaction extractor across Casso v2, PayOS & SePay
  const cassoExtracted = payMod.extractBankTransactions({
    error: 0,
    data: [
      { description: "DFVP1234567", amount: 49000, tid: "CASSO-1" },
      { description: "DFVP1234567", amount: -49000, tid: "CASSO-OUT" },
      { description: "DFVP1234567", amount: "bad", tid: "CASSO-NAN" },
    ],
  });
  const payosFail = payMod.extractBankTransactions({
    code: "01",
    success: false,
    data: { description: "DFVP1234567", amount: 49000, reference: "P1" },
  });
  const sepayNoId1 = payMod.extractBankTransactions({
    transferType: "in",
    transferAmount: 79000,
    code: "DFVK1234567",
    content: "Chuyen khoan",
    transactionDate: "2026-12-14 10:00:00",
  });
  const sepayNoId2 = payMod.extractBankTransactions({
    transferType: "in",
    transferAmount: 79000,
    code: "DFVK1234567",
    content: "Chuyen khoan",
    transactionDate: "2026-12-14 10:00:00",
  });
  check(
    cassoExtracted.length === 1 &&
      cassoExtracted[0].txId === "CASSO-1" &&
      payosFail.length === 0 &&
      sepayNoId1.length === 1 &&
      sepayNoId1[0].description.includes("DFVK1234567") &&
      sepayNoId1[0].txId === sepayNoId2[0].txId &&
      sepayNoId1[0].txId.startsWith("BANK-"),
    "extractBankTransactions normalizes Casso/PayOS/SePay, filters debits/errors/NaN & generates deterministic fallback txId"
  );

  // 7. CSV Formula Injection sanitizer for Admin P&L export
  check(
    payMod.sanitizeCsvCell("=CMD|' /C calc'!A0") === `"'=CMD|' /C calc'!A0"` ||
      payMod.sanitizeCsvCell("=CMD|' /C calc'!A0") === "'=CMD|' /C calc'!A0",
    "Admin CSV sanitizer neutralizes leading '=' formula payloads"
  );
  check(
    payMod.sanitizeCsvCell("\u200B+HYPERLINK(1)").startsWith("'") &&
      payMod.sanitizeCsvCell("-125.50") === "-125.50",
    "Admin CSV sanitizer blocks invisible-prefixed formulas while preserving negative numbers"
  );

  // 8. Static security & resilience scan across all payment files
  const paymentFiles = [
    "src/lib/payments.ts",
    "src/lib/config.ts",
    "src/lib/store.ts",
    "src/app/api/orders/route.ts",
    "src/app/api/orders/[code]/route.ts",
    "src/app/api/webhooks/casso/route.ts",
    "src/app/api/webhooks/paypal/route.ts",
    "src/app/api/webhooks/gumroad/route.ts",
    "src/app/api/admin/stats/route.ts",
    "src/app/components/VietQrCard.tsx",
    "src/app/checkout/page.tsx",
    "src/app/dashboard/page.tsx",
  ];
  for (const rel of paymentFiles) {
    const full = path.join(ROOT, rel);
    const exists = fs.existsSync(full);
    check(exists, `Required payment file exists: ${rel}`);
    if (!exists) continue;
    const src = fs.readFileSync(full, "utf8");
    check(!/\beval\s*\(|new Function\s*\(/.test(src), `No eval/new Function in ${rel}`);
    check(!/dangerouslySetInnerHTML|\.innerHTML\s*=/.test(src), `No unsafe innerHTML/XSS sink in ${rel}`);
  }

  // 9. Live HTTP E2E Suite against local built Next.js server (if .next/BUILD_ID exists)
  const buildIdPath = path.join(ROOT, ".next", "BUILD_ID");
  if (fs.existsSync(buildIdPath)) {
    const port = await getFreePort();
    const baseUrl = `http://127.0.0.1:${port}`;
    const runtimeDbPath = path.join(ROOT, "data", "runtime-db.json");
    const hadRuntimeDb = fs.existsSync(runtimeDbPath);
    const prevRuntimeDb = hadRuntimeDb ? fs.readFileSync(runtimeDbPath, "utf8") : null;

    const testSecrets = {
      appSecret: "test-e2e-app-secret-32-chars-minimum-ok",
      adminPassword: "test-admin-secret-999",
      cassoSecret: "test-casso-secret-777",
      paypalToken: "test-paypal-secret-888",
      gumroadToken: "test-gumroad-secret-666",
      gumroadSellerId: "seller-docforge-001",
    };

    const nextBin = path.join(ROOT, "node_modules", "next", "dist", "bin", "next");
    const child = spawn(process.execPath, [nextBin, "start", "-H", "127.0.0.1", "-p", String(port)], {
      cwd: ROOT,
      env: {
        ...process.env,
        NODE_ENV: "production",
        APP_SECRET: testSecrets.appSecret,
        ADMIN_PASSWORD: testSecrets.adminPassword,
        CASSO_WEBHOOK_SECRET: testSecrets.cassoSecret,
        PAYPAL_WEBHOOK_TOKEN: testSecrets.paypalToken,
        GUMROAD_WEBHOOK_TOKEN: testSecrets.gumroadToken,
        GUMROAD_SELLER_ID: testSecrets.gumroadSellerId,
        NEXT_PUBLIC_VIETQR_BANK_ID: "MB",
        NEXT_PUBLIC_VIETQR_ACCOUNT_NO: "63012345678979",
        NEXT_PUBLIC_VIETQR_ACCOUNT_NAME: "NGUYEN TAN MINH",
        NEXT_PUBLIC_PAYPAL_ME_URL: "https://www.paypal.com/paypalme/MinhNguyen161842",
        NEXT_PUBLIC_GUMROAD_PRO_URL: "",
        NEXT_PUBLIC_GUMROAD_BUNDLE_URL: "",
        SUPABASE_URL: "",
        SUPABASE_SERVICE_ROLE_KEY: "",
      },
      stdio: ["ignore", "pipe", "pipe"],
    });

    try {
      const ready = await waitForServer(baseUrl, 25000);
      check(ready, "Local production Next.js server booted cleanly for HTTP Payment E2E tests");
      if (ready) {
        await runHttpE2e(baseUrl, testSecrets);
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
    console.warn("  [WARN] .next/BUILD_ID not found — run `npm run build` before `npm run audit:payments` to include full HTTP E2E tests.");
  }

  console.log(`\nPayment Reliability & E2E Audit Summary: ${passed} passed, ${findings.length} failed.`);
  if (findings.length > 0) {
    console.error("Findings:", findings);
    process.exit(1);
  }
}

runAudit().catch((err) => {
  console.error("Payment Audit runner crashed:", err);
  process.exit(1);
});
