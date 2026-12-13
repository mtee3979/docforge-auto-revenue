import { NextRequest, NextResponse } from "next/server";
import { appConfig } from "@/lib/config";
import { generateLicenseKey } from "@/lib/license";
import {
  getDashboardSummary,
  getOrderByCode,
  markOrderPaid,
  trackEvent,
} from "@/lib/store";
import { getAllSeoPosts } from "@/lib/seo";

function isAuthorized(req: NextRequest): boolean {
  const pass =
    req.headers.get("x-admin-password") ||
    req.nextUrl.searchParams.get("password") ||
    "";
  return pass === appConfig.adminPassword;
}

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const summary = await getDashboardSummary();
  const seoPostsCount = getAllSeoPosts().length;

  if (req.nextUrl.searchParams.get("format") === "csv") {
    const header =
      "OrderCode,CreatedAt,PaidAt,Product,Market,Currency,Amount,PaymentMethod,Status,UtmSource,LicenseKey";
    const rows = summary.recentOrders.map((o) =>
      [
        o.order_code,
        o.created_at,
        o.paid_at || "",
        `"${(o.product_name || "").replace(/"/g, '""')}"`,
        o.market,
        o.currency,
        o.amount,
        o.payment_method,
        o.status,
        o.utm_source || "direct",
        o.license_key || "",
      ].join(",")
    );
    const csv = `\uFEFF${header}\r\n${rows.join("\r\n")}`;
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="DocForge-PnL-Orders-Report.csv"',
      },
    });
  }

  return NextResponse.json({
    ...summary,
    seoPostsCount,
  });
}

export async function POST(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    if (body.action === "simulate_payment" || body.action === "confirm_payment") {
      const orderCode = String(body.orderCode || "").trim().toUpperCase();
      const order = await getOrderByCode(orderCode);
      if (!order) {
        return NextResponse.json({ error: "Order not found" }, { status: 404 });
      }
      const isRealConfirm = body.action === "confirm_payment";
      const method = isRealConfirm
        ? order.market === "GLOBAL"
          ? "PAYPAL"
          : "VIETQR_CASSO"
        : "SANDBOX";
      const licenseKey = generateLicenseKey(order.product_id, order.order_code);
      const updated = await markOrderPaid(order.order_code, {
        licenseKey,
        providerTxId: `${isRealConfirm ? "CONFIRMED" : "SANDBOX"}-${Date.now()}`,
        paymentMethod: method,
      });
      await trackEvent({
        event_type: "purchase",
        tool_name: order.product_id,
        locale: order.market === "VN" ? "vi" : "en",
        utm_source: order.utm_source || (isRealConfirm ? "direct" : "sandbox"),
        path: "/dashboard",
      });
      return NextResponse.json({ ok: true, order: updated, licenseKey });
    }
    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Admin action failed" },
      { status: 500 }
    );
  }
}
