import { NextRequest, NextResponse } from "next/server";
import { appConfig } from "@/lib/config";
import { generateLicenseKey, generateOrderCode } from "@/lib/license";
import { createOrder, getOrderByCode, markOrderPaid, trackEvent } from "@/lib/store";

export async function POST(req: NextRequest) {
  try {
    const queryToken = req.nextUrl.searchParams.get("token") || "";
    if (appConfig.webhooks.gumroadToken && queryToken !== appConfig.webhooks.gumroadToken) {
      return NextResponse.json({ error: "Invalid Gumroad token" }, { status: 401 });
    }

    const contentType = req.headers.get("content-type") || "";
    const fields: Record<string, string> = {};

    if (contentType.includes("application/json")) {
      const json = (await req.json()) as Record<string, unknown>;
      for (const [k, v] of Object.entries(json)) fields[k] = String(v ?? "");
    } else {
      const form = await req.formData();
      form.forEach((v, k) => {
        fields[k] = String(v);
      });
    }

    if (
      appConfig.webhooks.gumroadSellerId &&
      fields.seller_id &&
      fields.seller_id !== appConfig.webhooks.gumroadSellerId
    ) {
      return NextResponse.json({ error: "Seller mismatch" }, { status: 403 });
    }

    const saleId = fields.sale_id || `GR-${Date.now()}`;
    const email = fields.email || "";
    const productName = fields.product_name || "DocForge Global Product";
    // Gumroad sends `price` in cents (e.g. 499 = $4.99)
    const priceCents = Number(fields.price || 499);
    const amountUsd = Number((priceCents / 100).toFixed(2));
    const customOrderCode = (fields["url_params[order_code]"] || fields.order_code || "").trim().toUpperCase();

    const productId = /blueprint|playbook/i.test(productName)
      ? "automation-blueprint"
      : /bundle|kit/i.test(productName)
      ? "career-excel-bundle"
      : "pro-pass";

    let orderCode = customOrderCode;
    const existing = orderCode ? await getOrderByCode(orderCode) : null;
    if (existing && existing.market !== "GLOBAL") {
      return NextResponse.json(
        { error: `Order ${existing.order_code} belongs to ${existing.market} rail, not Gumroad GLOBAL.` },
        { status: 409 }
      );
    }

    if (!existing) {
      orderCode = orderCode || generateOrderCode();
      await createOrder({
        order_code: orderCode,
        product_id: productId,
        product_name: productName,
        market: "GLOBAL",
        currency: "USD",
        amount: amountUsd,
        customer_email: email || undefined,
        payment_method: "GUMROAD",
        status: "PENDING",
        utm_source: "gumroad",
        created_at: new Date().toISOString(),
      });
    }

    const licenseKey = generateLicenseKey(existing?.product_id || productId, orderCode);
    await markOrderPaid(orderCode, {
      licenseKey,
      providerTxId: saleId,
      paymentMethod: "GUMROAD",
    });

    await trackEvent({
      event_type: "purchase",
      tool_name: productId,
      locale: "en",
      utm_source: "gumroad",
      path: "/api/webhooks/gumroad",
    });

    return NextResponse.json({ ok: true, orderCode, licenseKey });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Gumroad webhook error" },
      { status: 400 }
    );
  }
}
