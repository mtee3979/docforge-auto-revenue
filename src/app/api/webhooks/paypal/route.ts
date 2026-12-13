import { NextRequest, NextResponse } from "next/server";
import { appConfig } from "@/lib/config";
import { generateLicenseKey, generateOrderCode } from "@/lib/license";
import { createOrder, getOrderByCode, markOrderPaid, trackEvent } from "@/lib/store";

export async function POST(req: NextRequest) {
  const token = req.nextUrl.searchParams.get("token") || "";
  if (appConfig.webhooks.paypalToken && token !== appConfig.webhooks.paypalToken) {
    return NextResponse.json({ error: "Invalid PayPal webhook token" }, { status: 401 });
  }

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const eventType = String(body.event_type || "");
    if (eventType && !/COMPLETED|CAPTURED/i.test(eventType)) {
      return NextResponse.json({ ok: true, ignored: eventType });
    }

    const resource = (body.resource || {}) as Record<string, unknown>;
    const amountObj = (resource.amount || {}) as Record<string, unknown>;
    const amountUsd = Number(amountObj.value || body.amount || 4.99);
    const customCode = String(resource.custom_id || body.order_code || "").trim().toUpperCase();
    const txId = String(resource.id || `PP-${Date.now()}`);

    const existing = customCode ? await getOrderByCode(customCode) : null;
    if (existing && existing.market !== "GLOBAL") {
      return NextResponse.json(
        { error: `Order ${existing.order_code} belongs to ${existing.market} rail, not PayPal GLOBAL.` },
        { status: 409 }
      );
    }
    const orderCode = existing?.order_code || customCode || generateOrderCode();
    const productId = existing?.product_id || "pro-pass";

    if (!existing) {
      await createOrder({
        order_code: orderCode,
        product_id: productId,
        product_name: "DocForge Pro Pass (PayPal)",
        market: "GLOBAL",
        currency: "USD",
        amount: amountUsd,
        payment_method: "PAYPAL",
        status: "PENDING",
        utm_source: "paypal",
        created_at: new Date().toISOString(),
      });
    }

    const licenseKey = generateLicenseKey(productId, orderCode);
    await markOrderPaid(orderCode, {
      licenseKey,
      providerTxId: txId,
      paymentMethod: "PAYPAL",
    });

    await trackEvent({
      event_type: "purchase",
      tool_name: productId,
      locale: "en",
      utm_source: "paypal",
      path: "/api/webhooks/paypal",
    });

    return NextResponse.json({ ok: true, orderCode, licenseKey });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "PayPal webhook error" },
      { status: 400 }
    );
  }
}
