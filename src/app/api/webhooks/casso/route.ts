import { NextRequest, NextResponse } from "next/server";
import { appConfig } from "@/lib/config";
import { generateLicenseKey } from "@/lib/license";
import {
  extractAuthHeaderToken,
  extractBankTransactions,
  extractOrderCodesFromText,
  isAmountSufficient,
  isWebhookSecretValid,
  parseOrderCodeMeta,
  resolveProductForFiatAmount,
  selectPreferredOrderCode,
} from "@/lib/payments";
import { getProductById, getProducts } from "@/lib/seo";
import {
  ensureOrderIfMissing,
  getOrderByCode,
  getOrderByProviderTxId,
  isCloudStorageEnabled,
  markOrderPaid,
  trackEvent,
} from "@/lib/store";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
};

export async function GET() {
  return NextResponse.json(
    { ok: true, endpoint: "/api/webhooks/casso", methods: ["POST"] },
    { headers: NO_STORE_HEADERS }
  );
}

function verifySecret(req: NextRequest): { ok: boolean; reason?: string } {
  const secureToken = req.headers.get("secure-token");
  const webhookToken = req.headers.get("x-webhook-token");
  const authHeader = req.headers.get("authorization");
  const authExtracted = extractAuthHeaderToken(authHeader);
  const queryToken = req.nextUrl.searchParams.get("token");

  return isWebhookSecretValid({
    providedCandidates: [secureToken, webhookToken, authExtracted, authHeader, queryToken],
    configuredSecret: appConfig.webhooks.cassoSecret,
  });
}

async function notifySale(message: string) {
  const discordUrl = (process.env.DISCORD_WEBHOOK_URL || "").trim();
  if (discordUrl) {
    await fetch(discordUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: message }),
      signal: AbortSignal.timeout(5_000),
    }).catch(() => {});
  }
}

export async function POST(req: NextRequest) {
  const auth = verifySecret(req);
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.reason || "Unauthorized webhook token" },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  let payload: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json(
        { error: "Webhook payload must be a JSON object" },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    payload = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "Invalid webhook JSON payload" },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const txs = extractBankTransactions(payload);
    const products = getProducts();
    const processed: Array<{ orderCode: string; status: string; licenseKey?: string }> = [];

    for (const tx of txs) {
      if (!Number.isFinite(tx.amount) || tx.amount <= 0) continue;

      const candidateCodes = extractOrderCodesFromText(tx.description);
      if (candidateCodes.length === 0) continue;

      // Prefer a code that already exists in storage; otherwise prefer a typed DocForge VN code over random DF... bank traces
      let orderCode = selectPreferredOrderCode(candidateCodes, "VN") || candidateCodes[0];
      let order = null;
      for (const candidate of candidateCodes) {
        const found = await getOrderByCode(candidate);
        if (found) {
          orderCode = candidate;
          order = found;
          break;
        }
      }

      if (!order) {
        const meta = parseOrderCodeMeta(orderCode);
        // Block cross-market arbitrage even when the order was created on another serverless container
        if (meta && meta.market !== "VN") {
          processed.push({ orderCode, status: "WRONG_MARKET" });
          continue;
        }

        // Recover VN order seamlessly if webhook landed on a cold serverless container without shared DB
        let resolvedProduct = meta?.productId ? getProductById(meta.productId) : null;
        if (!resolvedProduct && !isCloudStorageEnabled()) {
          resolvedProduct = resolveProductForFiatAmount(tx.amount, "VND", products);
        }
        if (!resolvedProduct) {
          processed.push({
            orderCode,
            status: !isCloudStorageEnabled() ? "UNDERPAID" : "ORDER_NOT_FOUND",
          });
          continue;
        }

        if (!isAmountSufficient(tx.amount, resolvedProduct.priceVnd, "VND")) {
          processed.push({ orderCode, status: "UNDERPAID" });
          continue;
        }

        const replayBeforeCreate = await getOrderByProviderTxId(tx.txId);
        if (replayBeforeCreate && replayBeforeCreate.order_code !== orderCode) {
          processed.push({ orderCode, status: "TX_REPLAY" });
          continue;
        }

        order = await ensureOrderIfMissing({
          order_code: orderCode,
          product_id: resolvedProduct.id,
          product_name: resolvedProduct.nameVi,
          market: "VN",
          currency: "VND",
          amount: resolvedProduct.priceVnd,
          payment_method: "VIETQR_CASSO",
          status: "PENDING",
          utm_source: "vietqr-webhook",
          created_at: new Date().toISOString(),
        });
      }

      // Strict market/currency guard: Casso VND transfers must NEVER settle SOLANA_DEVNET (USDC) or GLOBAL (USD) orders
      if (order.market !== "VN" || order.currency !== "VND") {
        processed.push({ orderCode, status: "WRONG_MARKET" });
        continue;
      }

      if (order.status === "PAID") {
        processed.push({
          orderCode,
          status: "ALREADY_PAID",
          ...(order.provider_tx_id === tx.txId && order.license_key
            ? { licenseKey: order.license_key }
            : {}),
        });
        continue;
      }

      const existingTxOrder = await getOrderByProviderTxId(tx.txId);
      if (existingTxOrder && existingTxOrder.order_code !== order.order_code) {
        processed.push({ orderCode, status: "TX_REPLAY" });
        continue;
      }

      if (!isAmountSufficient(tx.amount, Number(order.amount), "VND")) {
        processed.push({ orderCode, status: "UNDERPAID" });
        continue;
      }

      const licenseKey = generateLicenseKey(order.product_id, order.order_code);
      const settled = await markOrderPaid(order.order_code, {
        licenseKey,
        providerTxId: tx.txId,
        paymentMethod: "VIETQR_CASSO",
      });
      if (!settled) {
        const latest = await getOrderByCode(order.order_code);
        if (latest?.status === "PAID") {
          processed.push({
            orderCode,
            status: "ALREADY_PAID",
            ...(latest.provider_tx_id === tx.txId && latest.license_key
              ? { licenseKey: latest.license_key }
              : {}),
          });
        } else {
          const claimedBy = await getOrderByProviderTxId(tx.txId);
          processed.push({
            orderCode,
            status: claimedBy && claimedBy.order_code !== order.order_code ? "TX_REPLAY" : "ALREADY_PAID",
          });
        }
        continue;
      }

      await trackEvent({
        event_type: "purchase",
        tool_name: settled.product_id,
        locale: "vi",
        utm_source: settled.utm_source || "direct",
        path: "/api/webhooks/casso",
      }).catch(() => {});

      await notifySale(
        `[VN SALE PAID] Order ${settled.order_code} (${settled.product_name}) — ${Number(settled.amount).toLocaleString("vi-VN")} VND | Key: ${licenseKey}`
      );

      processed.push({ orderCode: settled.order_code, status: "PAID", licenseKey });
    }

    return NextResponse.json(
      { ok: true, success: true, received: txs.length, processed },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to process bank webhook" },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
