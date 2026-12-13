import { NextRequest, NextResponse } from "next/server";
import { appConfig } from "@/lib/config";
import { generateLicenseKey } from "@/lib/license";
import { getOrderByCode, getOrderByProviderTxId, markOrderPaid, trackEvent } from "@/lib/store";

interface NormalizedBankTx {
  description: string;
  amount: number;
  txId: string;
}

function extractTransactions(payload: Record<string, unknown>): NormalizedBankTx[] {
  // Format 1: Casso v2 ({ error: 0, data: [{ description, amount, id, tid }] })
  if (Array.isArray(payload.data)) {
    return payload.data.map((item) => {
      const tx = item as Record<string, unknown>;
      return {
        description: String(tx.description || tx.content || ""),
        amount: Number(tx.amount || tx.transferAmount || 0),
        txId: String(tx.tid || tx.id || tx.reference || Date.now()),
      };
    });
  }

  // Format 2: PayOS ({ data: { description, amount, reference, orderCode } })
  if (payload.data && typeof payload.data === "object") {
    const d = payload.data as Record<string, unknown>;
    return [
      {
        description: String(d.description || d.orderCode || ""),
        amount: Number(d.amount || 0),
        txId: String(d.reference || d.orderCode || Date.now()),
      },
    ];
  }

  // Format 3: SePay ({ content, transferAmount, transferType, id })
  if (payload.content !== undefined || payload.transferAmount !== undefined) {
    if (payload.transferType && payload.transferType !== "in") {
      return [];
    }
    return [
      {
        description: String(payload.content || payload.description || ""),
        amount: Number(payload.transferAmount || payload.amount || 0),
        txId: String(payload.id || payload.referenceCode || Date.now()),
      },
    ];
  }

  return [];
}

function verifySecret(req: NextRequest): boolean {
  const configured = appConfig.webhooks.cassoSecret;
  if (!configured) return true; // Dev mode when secret not yet set
  const secureToken = req.headers.get("secure-token") || "";
  const authHeader = req.headers.get("authorization") || "";
  const queryToken = req.nextUrl.searchParams.get("token") || "";
  return (
    secureToken === configured ||
    authHeader === `Apikey ${configured}` ||
    authHeader === `Bearer ${configured}` ||
    queryToken === configured
  );
}

async function notifySale(message: string) {
  const discordUrl = process.env.DISCORD_WEBHOOK_URL;
  if (discordUrl) {
    await fetch(discordUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: message }),
    }).catch(() => {});
  }
}

export async function POST(req: NextRequest) {
  if (!verifySecret(req)) {
    return NextResponse.json({ error: "Unauthorized webhook token" }, { status: 401 });
  }

  try {
    const payload = (await req.json()) as Record<string, unknown>;
    const txs = extractTransactions(payload);
    const processed: Array<{ orderCode: string; status: string; licenseKey?: string }> = [];

    for (const tx of txs) {
      if (tx.amount <= 0) continue;
      // Match our DFxxxxxxxxx order code anywhere inside the bank memo
      const match = tx.description.toUpperCase().match(/\bDF[A-Z0-9]{8,12}\b/);
      if (!match) continue;

      const orderCode = match[0];
      const order = await getOrderByCode(orderCode);
      if (!order) continue;
      // Strict market/currency guard: Casso VND transfers must NEVER settle SOLANA_DEVNET (USDC) or GLOBAL (USD) orders
      if (order.market !== "VN" || order.currency !== "VND") {
        processed.push({ orderCode, status: "WRONG_MARKET" });
        continue;
      }
      if (order.status === "PAID") {
        processed.push({ orderCode, status: "ALREADY_PAID", licenseKey: order.license_key });
        continue;
      }
      const existingTxOrder = await getOrderByProviderTxId(tx.txId);
      if (existingTxOrder && existingTxOrder.order_code !== order.order_code) {
        processed.push({ orderCode, status: "TX_REPLAY" });
        continue;
      }

      if (tx.amount < Number(order.amount)) {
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
        processed.push({ orderCode, status: "ALREADY_PAID" });
        continue;
      }

      await trackEvent({
        event_type: "purchase",
        tool_name: order.product_id,
        locale: "vi",
        utm_source: order.utm_source || "direct",
        path: "/api/webhooks/casso",
      });

      await notifySale(
        `[VN SALE PAID] Order ${order.order_code} (${order.product_name}) — ${order.amount.toLocaleString("vi-VN")} VND | Key: ${licenseKey}`
      );

      processed.push({ orderCode, status: "PAID", licenseKey });
    }

    return NextResponse.json({ ok: true, received: txs.length, processed });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Invalid webhook payload" },
      { status: 400 }
    );
  }
}
