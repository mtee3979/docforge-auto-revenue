import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { appConfig } from "@/lib/config";
import { generateLicenseKey, generateOrderCode } from "@/lib/license";
import {
  extractAuthHeaderToken,
  extractOrderCodesFromText,
  isAmountSufficient,
  isValidOrderCode,
  isWebhookSecretValid,
  parseOrderCodeMeta,
  parseStrictPositiveAmount,
  resolveProductForFiatAmount,
  selectPreferredOrderCode,
} from "@/lib/payments";
import { getProductById, getProducts } from "@/lib/seo";
import {
  ensureOrderIfMissing,
  getOrderByCode,
  getOrderByProviderTxId,
  markOrderPaid,
  trackEvent,
} from "@/lib/store";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
};

// Explicit allowlist of PayPal payment completion events (strictly excludes refunds, disputes, denials, payouts)
const ALLOWED_PAYPAL_EVENTS = new Set([
  "PAYMENT.CAPTURE.COMPLETED",
  "PAYMENT.SALE.COMPLETED",
  "CHECKOUT.ORDER.COMPLETED",
  "PAYMENT.ORDER.COMPLETED",
]);

const ALLOWED_RESOURCE_STATUSES = new Set(["COMPLETED", "CAPTURED", "APPROVED"]);

export async function GET() {
  return NextResponse.json(
    { ok: true, endpoint: "/api/webhooks/paypal", methods: ["POST"] },
    { headers: NO_STORE_HEADERS }
  );
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

export async function POST(req: NextRequest) {
  const auth = isWebhookSecretValid({
    providedCandidates: [
      req.headers.get("x-webhook-token"),
      extractAuthHeaderToken(req.headers.get("authorization")),
      req.nextUrl.searchParams.get("token"),
    ],
    configuredSecret: appConfig.webhooks.paypalToken,
  });
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.reason || "Invalid PayPal webhook token" },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  let body: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json(
        { error: "PayPal webhook payload must be a JSON object" },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "Malformed PayPal JSON payload" },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const eventType = String(body.event_type || "").trim().toUpperCase();
    if (eventType && !ALLOWED_PAYPAL_EVENTS.has(eventType)) {
      return NextResponse.json({ ok: true, ignored: eventType }, { headers: NO_STORE_HEADERS });
    }

    const resource = asRecord(body.resource);
    const resourceStatus = String(resource.status || resource.state || "").trim().toUpperCase();
    if (resourceStatus && !ALLOWED_RESOURCE_STATUSES.has(resourceStatus)) {
      return NextResponse.json(
        { ok: true, ignored: `status:${resourceStatus}` },
        { headers: NO_STORE_HEADERS }
      );
    }

    // Support all 3 standard PayPal shapes:
    // 1) PAYMENT.CAPTURE.COMPLETED (resource.amount.{value,currency_code})
    // 2) PAYMENT.SALE.COMPLETED (resource.amount.{total,currency})
    // 3) CHECKOUT.ORDER.COMPLETED (resource.purchase_units[0].{amount,payments.captures[0],custom_id,invoice_id})
    const purchaseUnits = Array.isArray(resource.purchase_units) ? resource.purchase_units : [];
    const firstUnit = asRecord(purchaseUnits[0]);
    const unitPayments = asRecord(firstUnit.payments);
    const unitCaptures = Array.isArray(unitPayments.captures) ? unitPayments.captures : [];
    const firstCapture = asRecord(unitCaptures[0]);

    const captureStatus = String(firstCapture.status || "").trim().toUpperCase();
    if (captureStatus && !ALLOWED_RESOURCE_STATUSES.has(captureStatus)) {
      return NextResponse.json(
        { ok: true, ignored: `capture_status:${captureStatus}` },
        { headers: NO_STORE_HEADERS }
      );
    }

    const amountObj =
      Object.keys(asRecord(resource.amount)).length > 0
        ? asRecord(resource.amount)
        : Object.keys(asRecord(firstCapture.amount)).length > 0
        ? asRecord(firstCapture.amount)
        : asRecord(firstUnit.amount);

    const rawCurrency = String(
      amountObj.currency_code || amountObj.currency || body.currency || "USD"
    )
      .trim()
      .toUpperCase();
    if (rawCurrency !== "USD") {
      return NextResponse.json(
        { error: `Unsupported currency "${rawCurrency}" (expected USD)`, reasonCode: "UNSUPPORTED_CURRENCY" },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const amountUsd = parseStrictPositiveAmount(
      amountObj.value ?? amountObj.total ?? body.amount
    );
    if (amountUsd === null) {
      return NextResponse.json(
        { error: "Invalid or missing positive USD payment amount", reasonCode: "INVALID_AMOUNT" },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    // Extract order code from custom_id, custom, invoice_id, invoice_number, purchase_units, or payer note/memo
    const directCandidates = [
      resource.custom_id,
      resource.custom,
      resource.invoice_id,
      resource.invoice_number,
      firstCapture.custom_id,
      firstCapture.invoice_id,
      firstUnit.custom_id,
      firstUnit.invoice_id,
      body.order_code,
    ]
      .map((v) => String(v ?? "").trim().toUpperCase())
      .filter((v) => isValidOrderCode(v));

    const noteSearchText = [
      resource.custom_id,
      resource.custom,
      resource.invoice_id,
      resource.invoice_number,
      resource.note_to_payer,
      firstCapture.custom_id,
      firstUnit.custom_id,
      firstUnit.invoice_id,
      firstUnit.description,
      body.order_code,
      body.note,
      body.memo,
      body.description,
    ]
      .filter((v) => v !== undefined && v !== null)
      .join(" ");
    const extractedCodes = extractOrderCodesFromText(noteSearchText);
    const customCode =
      directCandidates[0] || selectPreferredOrderCode(extractedCodes, "GLOBAL") || "";

    const payerObj = asRecord(resource.payer);
    const customerEmail = String(
      payerObj.email_address || body.payer_email || body.email || ""
    )
      .trim()
      .slice(0, 120);

    const rawTxId = String(firstCapture.id || resource.id || body.tx_id || body.id || "").trim();
    const txId = rawTxId
      ? rawTxId.slice(0, 120)
      : `PP-${crypto
          .createHash("sha256")
          .update(`paypal:${customCode}:${amountUsd}:${String(body.create_time || resource.create_time || "")}`)
          .digest("hex")
          .slice(0, 16)
          .toUpperCase()}`;

    const existing = customCode ? await getOrderByCode(customCode) : null;
    if (existing && (existing.market !== "GLOBAL" || existing.currency !== "USD")) {
      return NextResponse.json(
        {
          error: `Order ${existing.order_code} belongs to ${existing.market} rail, not PayPal GLOBAL.`,
          reasonCode: "WRONG_MARKET",
        },
        { status: 409, headers: NO_STORE_HEADERS }
      );
    }

    const codeMeta = customCode ? parseOrderCodeMeta(customCode) : null;
    if (!existing && codeMeta && codeMeta.market !== "GLOBAL") {
      return NextResponse.json(
        {
          error: `Order code ${customCode} belongs to ${codeMeta.market} rail, not PayPal GLOBAL.`,
          reasonCode: "WRONG_MARKET",
        },
        { status: 409, headers: NO_STORE_HEADERS }
      );
    }

    const priorTxOrder = await getOrderByProviderTxId(txId);
    if (priorTxOrder) {
      if (!customCode || priorTxOrder.order_code === customCode) {
        if (priorTxOrder.status === "PAID" && priorTxOrder.license_key) {
          return NextResponse.json(
            {
              ok: true,
              alreadyPaid: true,
              orderCode: priorTxOrder.order_code,
              productId: priorTxOrder.product_id,
              licenseKey: priorTxOrder.license_key,
            },
            { headers: NO_STORE_HEADERS }
          );
        }
      } else {
        return NextResponse.json(
          {
            error: `PayPal transaction ${txId} was already used to settle order ${priorTxOrder.order_code}.`,
            reasonCode: "TX_REPLAY",
          },
          { status: 409, headers: NO_STORE_HEADERS }
        );
      }
    }

    if (existing?.status === "PAID") {
      if (existing.provider_tx_id === txId && existing.license_key) {
        return NextResponse.json(
          {
            ok: true,
            alreadyPaid: true,
            orderCode: existing.order_code,
            productId: existing.product_id,
            licenseKey: existing.license_key,
          },
          { headers: NO_STORE_HEADERS }
        );
      }
      return NextResponse.json(
        {
          error: `Order ${existing.order_code} was already settled with a different transaction.`,
          reasonCode: "ORDER_ALREADY_SETTLED",
        },
        { status: 409, headers: NO_STORE_HEADERS }
      );
    }

    const products = getProducts();
    let order = existing;
    if (order) {
      if (!isAmountSufficient(amountUsd, Number(order.amount), "USD")) {
        return NextResponse.json(
          {
            error: `Underpaid PayPal transfer: received $${amountUsd.toFixed(2)} USD, expected $${Number(order.amount).toFixed(2)} USD.`,
            reasonCode: "UNDERPAID",
          },
          { status: 422, headers: NO_STORE_HEADERS }
        );
      }
    } else {
      const resolvedProduct = codeMeta?.productId
        ? getProductById(codeMeta.productId)
        : resolveProductForFiatAmount(amountUsd, "USD", products);

      if (!resolvedProduct || !isAmountSufficient(amountUsd, resolvedProduct.priceUsd, "USD")) {
        return NextResponse.json(
          {
            error: `Underpaid PayPal transfer ($${amountUsd.toFixed(2)} USD does not cover required product price).`,
            reasonCode: "UNDERPAID",
          },
          { status: 422, headers: NO_STORE_HEADERS }
        );
      }

      const orderCode = customCode || generateOrderCode("GLOBAL", resolvedProduct.id);
      order = await ensureOrderIfMissing({
        order_code: orderCode,
        product_id: resolvedProduct.id,
        product_name: `${resolvedProduct.nameEn} (PayPal)`,
        market: "GLOBAL",
        currency: "USD",
        amount: resolvedProduct.priceUsd,
        customer_email: customerEmail || undefined,
        payment_method: "PAYPAL",
        status: "PENDING",
        utm_source: "paypal",
        created_at: new Date().toISOString(),
      });

      if (order.market !== "GLOBAL" || order.currency !== "USD") {
        return NextResponse.json(
          {
            error: `Order ${order.order_code} belongs to ${order.market} rail, not PayPal GLOBAL.`,
            reasonCode: "WRONG_MARKET",
          },
          { status: 409, headers: NO_STORE_HEADERS }
        );
      }
      if (!isAmountSufficient(amountUsd, Number(order.amount), "USD")) {
        return NextResponse.json(
          { error: "Underpaid PayPal transfer", reasonCode: "UNDERPAID" },
          { status: 422, headers: NO_STORE_HEADERS }
        );
      }
    }

    const licenseKey = generateLicenseKey(order.product_id, order.order_code);
    const settled = await markOrderPaid(order.order_code, {
      licenseKey,
      providerTxId: txId,
      paymentMethod: "PAYPAL",
    });

    if (!settled) {
      const latest = await getOrderByCode(order.order_code);
      if (latest?.status === "PAID" && latest.provider_tx_id === txId && latest.license_key) {
        return NextResponse.json(
          {
            ok: true,
            alreadyPaid: true,
            orderCode: latest.order_code,
            productId: latest.product_id,
            licenseKey: latest.license_key,
          },
          { headers: NO_STORE_HEADERS }
        );
      }
      const claimed = await getOrderByProviderTxId(txId);
      if (claimed && claimed.order_code !== order.order_code) {
        return NextResponse.json(
          { error: "PayPal transaction already consumed by another order.", reasonCode: "TX_REPLAY" },
          { status: 409, headers: NO_STORE_HEADERS }
        );
      }
      return NextResponse.json(
        { error: "Order was already settled concurrently.", reasonCode: "ORDER_ALREADY_SETTLED" },
        { status: 409, headers: NO_STORE_HEADERS }
      );
    }

    await trackEvent({
      event_type: "purchase",
      tool_name: settled.product_id,
      locale: "en",
      utm_source: settled.utm_source || "paypal",
      path: "/api/webhooks/paypal",
    }).catch(() => {});

    return NextResponse.json(
      {
        ok: true,
        alreadyPaid: false,
        orderCode: settled.order_code,
        productId: settled.product_id,
        licenseKey,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "PayPal webhook error" },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
