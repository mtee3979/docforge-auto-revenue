import { NextRequest, NextResponse } from "next/server";
import { verifyLicenseKeyCrypto } from "@/lib/license";
import { getOrderByProviderTxId } from "@/lib/store";
import {
  buildExplorerTxUrl,
  deriveSolanaPayReference,
  findSignaturesForReference,
  redactRpcError,
} from "@/lib/solana-devnet";
import {
  ORDER_CODE_REGEX,
  resolveOrRehydrateSolanaOrder,
  settleSolanaOrder,
} from "@/lib/solana-settlement";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
};

export async function GET(req: NextRequest) {
  const orderCode = (req.nextUrl.searchParams.get("orderCode") || "").trim().toUpperCase();
  if (!ORDER_CODE_REGEX.test(orderCode)) {
    return NextResponse.json(
      { error: "Invalid orderCode query parameter" },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  try {
    // Accept signed orderToken strictly via header so capability tokens never leak into URL logs
    const orderToken = (req.headers.get("x-order-token") || "").trim() || undefined;
    const order = await resolveOrRehydrateSolanaOrder(orderCode, orderToken);
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404, headers: NO_STORE_HEADERS });
    }
    if (order.market !== "SOLANA_DEVNET") {
      return NextResponse.json(
        { error: "Order is not a Solana Devnet order" },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    if (order.status === "PAID" && order.license_key) {
      const keyInfo = verifyLicenseKeyCrypto(order.license_key);
      return NextResponse.json(
        {
          status: "PAID",
          verified: true,
          orderCode: order.order_code,
          productId: order.product_id,
          tier: keyInfo.tier,
          licenseKey: order.license_key,
          signature: order.provider_tx_id || null,
          explorerUrl: order.provider_tx_id ? buildExplorerTxUrl(order.provider_tx_id) : null,
        },
        { headers: NO_STORE_HEADERS }
      );
    }

    const reference = deriveSolanaPayReference(order.order_code);
    const candidates = await findSignaturesForReference(reference, 5);
    let lastReason: string | null = null;

    for (const c of candidates) {
      if (c.err !== null) continue;
      if (c.confirmationStatus !== "confirmed" && c.confirmationStatus !== "finalized") continue;

      const existing = await getOrderByProviderTxId(c.signature);
      if (existing && existing.order_code !== order.order_code) continue;

      const outcome = await settleSolanaOrder({
        orderCode: order.order_code,
        signature: c.signature,
        orderToken,
        sourcePath: "/api/solana/poll",
        utmFallback: "solana-devnet",
      });

      if (outcome.verified && outcome.licenseKey) {
        return NextResponse.json(
          {
            status: "PAID",
            verified: true,
            orderCode: outcome.orderCode,
            productId: outcome.productId,
            tier: outcome.tier,
            licenseKey: outcome.licenseKey,
            signature: outcome.signature,
            explorerUrl: outcome.explorerUrl,
            checks: outcome.checks,
            verification: outcome.verification,
          },
          { headers: NO_STORE_HEADERS }
        );
      } else {
        lastReason = outcome.error || outcome.reasonCode;
      }
    }

    return NextResponse.json(
      {
        status: "PENDING",
        verified: false,
        orderCode: order.order_code,
        reference,
        checkedSignatures: candidates.length,
        lastReason,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch (err) {
    return NextResponse.json(
      {
        status: "PENDING",
        verified: false,
        error: redactRpcError(err instanceof Error ? err.message : "Failed to poll Solana Devnet"),
      },
      { status: 502, headers: NO_STORE_HEADERS }
    );
  }
}
