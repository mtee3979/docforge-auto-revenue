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
  timingSafeSecretEquals,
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

export async function GET() {
  return NextResponse.json(
    { ok: true, endpoint: "/api/webhooks/gumroad", methods: ["POST"] },
    { headers: NO_STORE_HEADERS }
  );
}

export async function POST(req: NextRequest) {
  const auth = isWebhookSecretValid({
    providedCandidates: [
      req.headers.get("x-webhook-token"),
      extractAuthHeaderToken(req.headers.get("authorization")),
      req.nextUrl.searchParams.get("token"),
    ],
    configuredSecret: appConfig.webhooks.gumroadToken,
  });
  if (!auth.ok) {
    return NextResponse.json(
      { error: auth.reason || "Invalid Gumroad token" },
      { status: 401, headers: NO_STORE_HEADERS }
    );
  }

  const fields: Record<string, string> = {};
  try {
    const contentType = (req.headers.get("content-type") || "").toLowerCase();
    if (contentType.includes("application/json")) {
      const json = await req.json();
      if (!json || typeof json !== "object" || Array.isArray(json)) {
        return NextResponse.json(
          { error: "Gumroad JSON payload must be an object" },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }
      for (const [k, v] of Object.entries(json as Record<string, unknown>)) {
        if (v && typeof v === "object" && !Array.isArray(v)) {
          for (const [subK, subV] of Object.entries(v as Record<string, unknown>)) {
            fields[`${k}[${subK}]`] = subV === undefined || subV === null ? "" : String(subV);
          }
        } else {
          fields[k] = v === undefined || v === null ? "" : String(v);
        }
      }
    } else {
      const form = await req.formData();
      form.forEach((v, k) => {
        fields[k] = String(v);
      });
    }
  } catch {
    return NextResponse.json(
      { error: "Malformed Gumroad webhook payload" },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  try {
    // Fail closed when GUMROAD_SELLER_ID is configured (never bypass if seller_id is omitted!)
    if (
      appConfig.webhooks.gumroadSellerId &&
      !timingSafeSecretEquals(fields.seller_id || "", appConfig.webhooks.gumroadSellerId)
    ) {
      return NextResponse.json(
        { error: "Seller mismatch", reasonCode: "SELLER_MISMATCH" },
        { status: 403, headers: NO_STORE_HEADERS }
      );
    }

    if (
      String(fields.refunded || "").toLowerCase() === "true" ||
      String(fields.disputed || "").toLowerCase() === "true" ||
      String(fields.chargebacked || "").toLowerCase() === "true"
    ) {
      return NextResponse.json(
        { ok: true, ignored: "refunded_or_disputed" },
        { headers: NO_STORE_HEADERS }
      );
    }

    const currency = String(fields.currency || "usd").trim().toUpperCase();
    if (currency !== "USD") {
      return NextResponse.json(
        { error: `Unsupported currency "${currency}" (expected USD)`, reasonCode: "UNSUPPORTED_CURRENCY" },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    // Gumroad sends `price` in integer USD cents (e.g. 499 = $4.99)
    const priceCents = parseStrictPositiveAmount(fields.price);
    if (priceCents === null) {
      return NextResponse.json(
        { error: "Invalid or missing positive Gumroad price (cents)", reasonCode: "INVALID_AMOUNT" },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    const amountUsd = Number((priceCents / 100).toFixed(2));

    const email = (fields.email || "").trim().slice(0, 120);
    const productName = (fields.product_name || "DocForge Global Product").trim();
    const rawOrderCode = (
      fields["url_params[order_code]"] ||
      fields["custom_fields[order_code]"] ||
      fields["custom_fields[Order Code]"] ||
      fields.order_code ||
      ""
    )
      .trim()
      .toUpperCase();
    const customOrderCode = isValidOrderCode(rawOrderCode)
      ? rawOrderCode
      : selectPreferredOrderCode(extractOrderCodesFromText(rawOrderCode), "GLOBAL") || "";

    const rawSaleId = (fields.sale_id || "").trim();
    const saleId = rawSaleId
      ? rawSaleId.slice(0, 120)
      : `GR-${crypto
          .createHash("sha256")
          .update(`gumroad:${customOrderCode}:${email}:${priceCents}:${fields.sale_timestamp || ""}`)
          .digest("hex")
          .slice(0, 16)
          .toUpperCase()}`;

    const existing = customOrderCode ? await getOrderByCode(customOrderCode) : null;
    if (existing && (existing.market !== "GLOBAL" || existing.currency !== "USD")) {
      return NextResponse.json(
        {
          error: `Order ${existing.order_code} belongs to ${existing.market} rail, not Gumroad GLOBAL.`,
          reasonCode: "WRONG_MARKET",
        },
        { status: 409, headers: NO_STORE_HEADERS }
      );
    }

    const codeMeta = customOrderCode ? parseOrderCodeMeta(customOrderCode) : null;
    if (!existing && codeMeta && codeMeta.market !== "GLOBAL") {
      return NextResponse.json(
        {
          error: `Order code ${customOrderCode} belongs to ${codeMeta.market} rail, not Gumroad GLOBAL.`,
          reasonCode: "WRONG_MARKET",
        },
        { status: 409, headers: NO_STORE_HEADERS }
      );
    }

    const priorSaleOrder = await getOrderByProviderTxId(saleId);
    if (priorSaleOrder) {
      if (!customOrderCode || priorSaleOrder.order_code === customOrderCode) {
        if (priorSaleOrder.status === "PAID" && priorSaleOrder.license_key) {
          return NextResponse.json(
            {
              ok: true,
              alreadyPaid: true,
              orderCode: priorSaleOrder.order_code,
              productId: priorSaleOrder.product_id,
              licenseKey: priorSaleOrder.license_key,
            },
            { headers: NO_STORE_HEADERS }
          );
        }
      } else {
        return NextResponse.json(
          {
            error: `Gumroad sale ${saleId} was already used to settle order ${priorSaleOrder.order_code}.`,
            reasonCode: "TX_REPLAY",
          },
          { status: 409, headers: NO_STORE_HEADERS }
        );
      }
    }

    if (existing?.status === "PAID") {
      if (existing.provider_tx_id === saleId && existing.license_key) {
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
          error: `Order ${existing.order_code} was already settled with a different sale ID.`,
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
            error: `Underpaid Gumroad sale: received $${amountUsd.toFixed(2)} USD, expected $${Number(order.amount).toFixed(2)} USD.`,
            reasonCode: "UNDERPAID",
          },
          { status: 422, headers: NO_STORE_HEADERS }
        );
      }
    } else {
      const nameMatchedId = /all[- ]?in[- ]?one|automation|blueprint|playbook/i.test(productName)
        ? "automation-blueprint"
        : /bundle|kit|career/i.test(productName)
        ? "career-excel-bundle"
        : null;
      const targetProduct =
        (codeMeta?.productId ? getProductById(codeMeta.productId) : null) ||
        (nameMatchedId ? getProductById(nameMatchedId) : null) ||
        resolveProductForFiatAmount(amountUsd, "USD", products);

      if (!targetProduct || !isAmountSufficient(amountUsd, targetProduct.priceUsd, "USD")) {
        return NextResponse.json(
          {
            error: `Underpaid Gumroad sale ($${amountUsd.toFixed(2)} USD does not cover required product price).`,
            reasonCode: "UNDERPAID",
          },
          { status: 422, headers: NO_STORE_HEADERS }
        );
      }

      const orderCode = customOrderCode || generateOrderCode("GLOBAL", targetProduct.id);
      order = await ensureOrderIfMissing({
        order_code: orderCode,
        product_id: targetProduct.id,
        product_name: productName || targetProduct.nameEn,
        market: "GLOBAL",
        currency: "USD",
        amount: targetProduct.priceUsd,
        customer_email: email || undefined,
        payment_method: "GUMROAD",
        status: "PENDING",
        utm_source: "gumroad",
        created_at: new Date().toISOString(),
      });

      if (order.market !== "GLOBAL" || order.currency !== "USD") {
        return NextResponse.json(
          { error: `Order ${order.order_code} belongs to ${order.market} rail.`, reasonCode: "WRONG_MARKET" },
          { status: 409, headers: NO_STORE_HEADERS }
        );
      }
      if (!isAmountSufficient(amountUsd, Number(order.amount), "USD")) {
        return NextResponse.json(
          { error: "Underpaid Gumroad sale", reasonCode: "UNDERPAID" },
          { status: 422, headers: NO_STORE_HEADERS }
        );
      }
    }

    const licenseKey = generateLicenseKey(order.product_id, order.order_code);
    const settled = await markOrderPaid(order.order_code, {
      licenseKey,
      providerTxId: saleId,
      paymentMethod: "GUMROAD",
    });

    if (!settled) {
      const latest = await getOrderByCode(order.order_code);
      if (latest?.status === "PAID" && latest.provider_tx_id === saleId && latest.license_key) {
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
      const claimed = await getOrderByProviderTxId(saleId);
      if (claimed && claimed.order_code !== order.order_code) {
        return NextResponse.json(
          { error: "Gumroad sale ID already consumed by another order.", reasonCode: "TX_REPLAY" },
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
      utm_source: settled.utm_source || "gumroad",
      path: "/api/webhooks/gumroad",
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
      { error: err instanceof Error ? err.message : "Gumroad webhook error" },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
