import { NextRequest, NextResponse } from "next/server";
import { isValidOrderCode } from "@/lib/payments";
import { getOrderByCode } from "@/lib/store";
import { buildExplorerTxUrl, isValidSolanaSignature } from "@/lib/solana-devnet";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
};

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const cleanedCode = String(code ?? "").trim().toUpperCase();
  if (!isValidOrderCode(cleanedCode)) {
    return NextResponse.json(
      { error: "Invalid order code format" },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const order = await getOrderByCode(cleanedCode);
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404, headers: NO_STORE_HEADERS });
    }
    const explorerUrl =
      order.market === "SOLANA_DEVNET" && order.provider_tx_id && isValidSolanaSignature(order.provider_tx_id)
        ? buildExplorerTxUrl(order.provider_tx_id)
        : null;

    return NextResponse.json(
      {
        order_code: order.order_code,
        product_id: order.product_id,
        product_name: order.product_name,
        market: order.market,
        payment_method: order.payment_method,
        status: order.status,
        currency: order.currency,
        amount: order.amount,
        license_key: order.status === "PAID" ? order.license_key : null,
        provider_tx_id: order.status === "PAID" ? order.provider_tx_id || null : null,
        explorer_url: order.status === "PAID" ? explorerUrl : null,
        created_at: order.created_at,
        paid_at: order.paid_at || null,
      },
      { headers: NO_STORE_HEADERS }
    );
  } catch {
    return NextResponse.json(
      { error: "Order status service temporarily unavailable" },
      { status: 503, headers: NO_STORE_HEADERS }
    );
  }
}
