import { NextRequest, NextResponse } from "next/server";
import { appConfig, buildVietQrUrl } from "@/lib/config";
import { generateOrderCode } from "@/lib/license";
import { getProductById } from "@/lib/seo";
import { createOrder, trackEvent } from "@/lib/store";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const productId = String(body.productId || "pro-pass");
    const market = body.market === "GLOBAL" ? "GLOBAL" : "VN";
    const customerEmail = String(body.email || "").trim().slice(0, 120);
    const customerName = String(body.name || "").trim().slice(0, 100);
    const utmSource = String(body.utmSource || "direct").trim().slice(0, 80);

    const product = getProductById(productId);
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404 });
    }

    const orderCode = generateOrderCode();
    const currency = market === "VN" ? "VND" : "USD";
    const amount = market === "VN" ? product.priceVnd : product.priceUsd;
    const paymentMethod = market === "VN" ? "VIETQR_CASSO" : "GUMROAD";

    const order = await createOrder({
      order_code: orderCode,
      product_id: product.id,
      product_name: market === "VN" ? product.nameVi : product.nameEn,
      market,
      currency,
      amount,
      customer_email: customerEmail || undefined,
      customer_name: customerName || undefined,
      payment_method: paymentMethod,
      status: "PENDING",
      utm_source: utmSource,
      created_at: new Date().toISOString(),
    });

    await trackEvent({
      event_type: "checkout_open",
      tool_name: product.id,
      locale: market === "VN" ? "vi" : "en",
      utm_source: utmSource,
      path: "/checkout",
    });

    const vietQrUrl = buildVietQrUrl({
      bankId: appConfig.vietqr.bankId,
      accountNo: appConfig.vietqr.accountNo,
      accountName: appConfig.vietqr.accountName,
      amountVnd: product.priceVnd,
      memo: orderCode,
    });

    const baseGumroadUrl =
      product.id === "pro-pass"
        ? appConfig.globalPayments.gumroadProUrl
        : appConfig.globalPayments.gumroadBundleUrl || appConfig.globalPayments.gumroadProUrl;

    const gumroadUrl = baseGumroadUrl
      ? `${baseGumroadUrl}${baseGumroadUrl.includes("?") ? "&" : "?"}order_code=${encodeURIComponent(
          orderCode
        )}&email=${encodeURIComponent(customerEmail)}`
      : "";

    const paypalMeUrl = appConfig.globalPayments.paypalMeUrl
      ? `${appConfig.globalPayments.paypalMeUrl.replace(/\/$/, "")}/${product.priceUsd.toFixed(2)}USD`
      : "";

    return NextResponse.json({
      order,
      vietqr: {
        qrUrl: vietQrUrl,
        bankId: appConfig.vietqr.bankId,
        accountNo: appConfig.vietqr.accountNo,
        accountName: appConfig.vietqr.accountName,
        amountVnd: product.priceVnd,
        memo: orderCode,
      },
      global: {
        gumroadUrl,
        paypalMeUrl,
        amountUsd: product.priceUsd,
      },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create order" },
      { status: 500 }
    );
  }
}
