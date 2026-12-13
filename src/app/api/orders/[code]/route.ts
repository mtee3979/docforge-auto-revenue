import { NextRequest, NextResponse } from "next/server";
import { getOrderByCode } from "@/lib/store";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ code: string }> }
) {
  const { code } = await context.params;
  const order = await getOrderByCode(code);
  if (!order) {
    return NextResponse.json({ error: "Order not found" }, { status: 404 });
  }
  return NextResponse.json({
    order_code: order.order_code,
    product_id: order.product_id,
    status: order.status,
    currency: order.currency,
    amount: order.amount,
    license_key: order.status === "PAID" ? order.license_key : null,
    paid_at: order.paid_at || null,
  });
}
