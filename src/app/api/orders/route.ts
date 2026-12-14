import { NextRequest, NextResponse } from "next/server";
import { appConfig, buildPayPalMeUrl, buildVietQrUrl } from "@/lib/config";
import { generateOrderCode } from "@/lib/license";
import {
  buildEmvVietQrPayload,
  resolveVietQrBankBin,
  validateEmailOptional,
} from "@/lib/payments";
import { getProductById } from "@/lib/seo";
import { createOrder, trackEvent } from "@/lib/store";
import {
  buildExplorerAddressUrl,
  buildSolanaPayUrl,
  CIRCLE_DEVNET_FAUCET_URL,
  computePrivacyMemoTag,
  deriveSolanaPayReference,
  signSolanaOrderToken,
  SOLANA_DEVNET_FAUCET_URL,
  usdToMicroUsdc,
} from "@/lib/solana-devnet";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
};

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json(
        { error: "Request body must be a JSON object" },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "Malformed JSON request body" },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const productId = typeof body.productId === "string" ? body.productId.trim() : "pro-pass";
    const rawMarket = typeof body.market === "string" ? body.market.trim().toUpperCase() : "VN";
    const market =
      rawMarket === "SOLANA_DEVNET"
        ? "SOLANA_DEVNET"
        : rawMarket === "GLOBAL"
        ? "GLOBAL"
        : "VN";

    const emailCheck = validateEmailOptional(body.email);
    if (!emailCheck.ok) {
      return NextResponse.json({ error: emailCheck.error }, { status: 400, headers: NO_STORE_HEADERS });
    }
    const customerEmail = emailCheck.email;
    const customerName = typeof body.name === "string" ? body.name.trim().slice(0, 100) : "";
    const utmSource =
      typeof body.utmSource === "string" && body.utmSource.trim()
        ? body.utmSource.trim().slice(0, 80)
        : "direct";

    const product = getProductById(productId);
    if (!product) {
      return NextResponse.json({ error: "Product not found" }, { status: 404, headers: NO_STORE_HEADERS });
    }

    const orderCode = generateOrderCode(market, product.id);
    const currency =
      market === "VN" ? "VND" : market === "SOLANA_DEVNET" ? "USDC" : "USD";
    const amount = market === "VN" ? product.priceVnd : product.priceUsd;

    // Build payment metadata BEFORE persisting order so any validation error never leaves orphan DB rows
    const vietQrUrl = buildVietQrUrl({
      bankId: appConfig.vietqr.bankId,
      accountNo: appConfig.vietqr.accountNo,
      accountName: appConfig.vietqr.accountName,
      amountVnd: product.priceVnd,
      memo: orderCode,
    });
    const vietQrEmvPayload = buildEmvVietQrPayload({
      bankId: appConfig.vietqr.bankId,
      accountNo: appConfig.vietqr.accountNo,
      amountVnd: product.priceVnd,
      memo: orderCode,
    });
    const vietQrBankBin = resolveVietQrBankBin(appConfig.vietqr.bankId);

    const baseGumroadUrl =
      product.id === "pro-pass"
        ? appConfig.globalPayments.gumroadProUrl
        : product.id === "automation-blueprint"
        ? appConfig.globalPayments.gumroadAllUrl ||
          appConfig.globalPayments.gumroadBundleUrl ||
          appConfig.globalPayments.gumroadProUrl
        : appConfig.globalPayments.gumroadBundleUrl || appConfig.globalPayments.gumroadProUrl;

    const gumroadUrl = baseGumroadUrl
      ? `${baseGumroadUrl}${baseGumroadUrl.includes("?") ? "&" : "?"}order_code=${encodeURIComponent(
          orderCode
        )}&email=${encodeURIComponent(customerEmail)}`
      : "";

    const paypalMeUrl = buildPayPalMeUrl(appConfig.globalPayments.paypalMeUrl, product.priceUsd);

    const paymentMethod =
      market === "VN"
        ? "VIETQR_CASSO"
        : market === "SOLANA_DEVNET"
        ? "SOLANA_DEVNET_USDC"
        : gumroadUrl
        ? "GUMROAD"
        : paypalMeUrl
        ? "PAYPAL"
        : "GUMROAD";

    const solanaReference = deriveSolanaPayReference(orderCode);
    const privacyMemoTag = computePrivacyMemoTag(orderCode);
    const amountMicroUsdc = usdToMicroUsdc(product.priceUsd);
    const solanaPayUrl = buildSolanaPayUrl({
      recipient: appConfig.solana.recipientWallet,
      amountUsdc: product.priceUsd,
      splToken: appConfig.solana.usdcMint,
      reference: solanaReference,
      memo: orderCode,
      label: "DocForge Pay-Sol",
      message: `${product.nameEn} (${orderCode})`,
    });
    const solanaPayPrivacyUrl = buildSolanaPayUrl({
      recipient: appConfig.solana.recipientWallet,
      amountUsdc: product.priceUsd,
      splToken: appConfig.solana.usdcMint,
      reference: solanaReference,
      memo: privacyMemoTag,
      label: "DocForge Pay-Sol",
      message: "DocForge Digital License",
    });

    const createdAt = new Date().toISOString();
    const solanaOrderToken =
      market === "SOLANA_DEVNET"
        ? signSolanaOrderToken({
            orderCode,
            productId: product.id,
            market: "SOLANA_DEVNET",
            currency: "USDC",
            amount: product.priceUsd,
            createdAt,
            utmSource,
          })
        : null;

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
      created_at: createdAt,
    });

    await trackEvent({
      event_type: "checkout_open",
      tool_name: product.id,
      locale: market === "VN" ? "vi" : "en",
      utm_source: utmSource,
      path: market === "SOLANA_DEVNET" ? "/checkout?market=SOLANA_DEVNET" : "/checkout",
    }).catch(() => {});

    return NextResponse.json(
      {
        order,
        vietqr: {
          qrUrl: vietQrUrl,
          emvQrPayload: vietQrEmvPayload,
          bankId: appConfig.vietqr.bankId,
          bankBin: vietQrBankBin,
          accountNo: appConfig.vietqr.accountNo,
          accountName: appConfig.vietqr.accountName,
          configured: appConfig.vietqr.configured,
          amountVnd: product.priceVnd,
          memo: orderCode,
        },
        global: {
          gumroadUrl,
          paypalMeUrl,
          amountUsd: product.priceUsd,
        },
        solana: {
          network: appConfig.solana.network,
          rpcProvider: appConfig.solana.rpcProviderLabel,
          usdcMint: appConfig.solana.usdcMint,
          usdcDecimals: appConfig.solana.usdcDecimals,
          recipientWallet: appConfig.solana.recipientWallet,
          recipientConfigured: appConfig.solana.recipientConfigured,
          amountUsdc: product.priceUsd,
          amountMicroUsdc: amountMicroUsdc.toString(),
          memo: orderCode,
          privacyMemoTag,
          reference: solanaReference,
          orderToken: solanaOrderToken,
          solanaPayUrl,
          solanaPayPrivacyUrl,
          explorerRecipientUrl: buildExplorerAddressUrl(appConfig.solana.recipientWallet),
          faucetUsdcUrl: CIRCLE_DEVNET_FAUCET_URL,
          faucetSolUrl: SOLANA_DEVNET_FAUCET_URL,
        },
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create order" },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
