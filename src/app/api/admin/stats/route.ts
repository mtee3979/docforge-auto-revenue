import { NextRequest, NextResponse } from "next/server";
import { appConfig } from "@/lib/config";
import { generateLicenseKey, generateOrderCode } from "@/lib/license";
import {
  isValidOrderCode,
  parseOrderCodeMeta,
  sanitizeCsvCell,
  timingSafeSecretEquals,
} from "@/lib/payments";
import {
  ensureOrderIfMissing,
  getDashboardSummary,
  getOrderByCode,
  listOrders,
  markOrderPaid,
  trackEvent,
} from "@/lib/store";
import { getAllSeoPosts, getProductById } from "@/lib/seo";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
};

function isAuthorized(req: NextRequest): boolean {
  const pass =
    req.headers.get("x-admin-password") ||
    req.nextUrl.searchParams.get("password") ||
    "";
  return timingSafeSecretEquals(pass, appConfig.adminPassword);
}

export async function GET(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE_HEADERS });
  }

  const summary = await getDashboardSummary();
  const seoPostsCount = getAllSeoPosts().length;

  if (req.nextUrl.searchParams.get("format") === "csv") {
    const allOrders = await listOrders(1000);
    const header =
      "OrderCode,CreatedAt,PaidAt,Product,Market,Currency,Amount,PaymentMethod,Status,UtmSource,LicenseKey";
    const rows = allOrders.map((o) =>
      [
        sanitizeCsvCell(o.order_code),
        sanitizeCsvCell(o.created_at),
        sanitizeCsvCell(o.paid_at || ""),
        sanitizeCsvCell(o.product_name || ""),
        sanitizeCsvCell(o.market),
        sanitizeCsvCell(o.currency),
        sanitizeCsvCell(o.amount),
        sanitizeCsvCell(o.payment_method),
        sanitizeCsvCell(o.status),
        sanitizeCsvCell(o.utm_source || "direct"),
        sanitizeCsvCell(o.license_key || ""),
      ].join(",")
    );
    const csv = `\uFEFF${header}\r\n${rows.join("\r\n")}`;
    return new NextResponse(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="DocForge-PnL-Orders-Report.csv"',
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
        "Referrer-Policy": "no-referrer",
      },
    });
  }

  return NextResponse.json(
    {
      ...summary,
      seoPostsCount,
    },
    { headers: NO_STORE_HEADERS }
  );
}

export async function POST(req: NextRequest) {
  if (!isAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE_HEADERS });
  }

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
    const action = String(body.action || "");
    if (
      action === "simulate_payment" ||
      action === "confirm_payment" ||
      action === "manual_confirm_payment"
    ) {
      const rawOrderCode = String(body.orderCode || "").trim().toUpperCase();
      const isManualIssue = action === "manual_confirm_payment";

      if (rawOrderCode && !isValidOrderCode(rawOrderCode)) {
        return NextResponse.json(
          { error: "Invalid order code format (expected DF... e.g. DFVPXXXXXXX)" },
          { status: 400, headers: NO_STORE_HEADERS }
        );
      }

      let order = rawOrderCode ? await getOrderByCode(rawOrderCode) : null;

      if (!order && isManualIssue) {
        const meta = rawOrderCode ? parseOrderCodeMeta(rawOrderCode) : null;
        if (meta && meta.market === "SOLANA_DEVNET") {
          return NextResponse.json(
            { error: "Solana Devnet orders must be verified on-chain via /api/solana/verify." },
            { status: 400, headers: NO_STORE_HEADERS }
          );
        }
        // When a typed order code (DFVP/DFVK/DFVA/DFGP/DFGK/DFGA) is supplied, trust its encoded tier & market
        // so an admin leaving default dropdowns selected can never issue a downgraded PRO key for a KIT/ALL order.
        const forceOverride = body.forceOverride === true;
        const requestedProductId =
          !forceOverride && meta?.productId
            ? meta.productId
            : typeof body.productId === "string" && body.productId.trim()
            ? body.productId.trim()
            : meta?.productId || "pro-pass";
        const product = getProductById(requestedProductId);
        if (!product) {
          return NextResponse.json(
            { error: "Unknown productId" },
            { status: 400, headers: NO_STORE_HEADERS }
          );
        }
        const rawMarket =
          !forceOverride && meta?.market
            ? meta.market
            : typeof body.market === "string" && body.market.trim()
            ? body.market.trim().toUpperCase()
            : meta?.market || "VN";
        const market: "VN" | "GLOBAL" = rawMarket === "GLOBAL" ? "GLOBAL" : "VN";
        const orderCode = rawOrderCode || generateOrderCode(market, product.id);
        const customerEmail =
          typeof body.email === "string" ? body.email.trim().slice(0, 120) : undefined;

        order = await ensureOrderIfMissing({
          order_code: orderCode,
          product_id: product.id,
          product_name: market === "VN" ? product.nameVi : product.nameEn,
          market,
          currency: market === "VN" ? "VND" : "USD",
          amount: market === "VN" ? product.priceVnd : product.priceUsd,
          customer_email: customerEmail || undefined,
          payment_method: market === "GLOBAL" ? "PAYPAL" : "VIETQR_CASSO",
          status: "PENDING",
          utm_source: "admin-manual-confirm",
          created_at: new Date().toISOString(),
        });
      }

      if (!order) {
        return NextResponse.json({ error: "Order not found" }, { status: 404, headers: NO_STORE_HEADERS });
      }

      // Idempotent return if order was already PAID (never double-count analytics or return null)
      if (order.status === "PAID" && order.license_key) {
        return NextResponse.json(
          { ok: true, alreadyPaid: true, order, licenseKey: order.license_key },
          { headers: NO_STORE_HEADERS }
        );
      }

      const isRealConfirm = action === "confirm_payment" || action === "manual_confirm_payment";
      const method = isRealConfirm
        ? order.market === "GLOBAL"
          ? "PAYPAL"
          : order.market === "SOLANA_DEVNET"
          ? "SOLANA_DEVNET_USDC"
          : "VIETQR_CASSO"
        : "SANDBOX";
      const licenseKey = generateLicenseKey(order.product_id, order.order_code);
      const updated = await markOrderPaid(order.order_code, {
        licenseKey,
        providerTxId: `${isRealConfirm ? "CONFIRMED" : "SANDBOX"}-${order.order_code}-${Date.now()}`,
        paymentMethod: method,
      });

      if (!updated) {
        const latest = await getOrderByCode(order.order_code);
        return NextResponse.json(
          {
            ok: Boolean(latest?.status === "PAID"),
            alreadyPaid: Boolean(latest?.status === "PAID"),
            order: latest,
            licenseKey: latest?.license_key || licenseKey,
          },
          { status: latest?.status === "PAID" ? 200 : 409, headers: NO_STORE_HEADERS }
        );
      }

      await trackEvent({
        event_type: "purchase",
        tool_name: updated.product_id,
        locale: updated.market === "VN" ? "vi" : "en",
        utm_source: updated.utm_source || (isRealConfirm ? "direct" : "sandbox"),
        path: "/dashboard",
      }).catch(() => {});

      return NextResponse.json(
        { ok: true, alreadyPaid: false, order: updated, licenseKey },
        { headers: NO_STORE_HEADERS }
      );
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400, headers: NO_STORE_HEADERS });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Admin action failed" },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
