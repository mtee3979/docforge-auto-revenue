import { NextRequest, NextResponse } from "next/server";
import { appConfig } from "@/lib/config";
import { timingSafeSecretEquals } from "@/lib/payments";
import { updateOpportunityStatus } from "@/lib/store";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" };

const ALLOWED_STATUSES = new Set([
  "QUALIFIED",
  "IN_PROGRESS",
  "SUBMITTED",
  "WON",
  "DISMISSED",
]);

export async function PATCH(req: NextRequest) {
  const pass = req.headers.get("x-admin-password") || "";
  if (!timingSafeSecretEquals(pass, appConfig.adminPassword)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE_HEADERS });
  }

  try {
    const body = await req.json();
    const id = String(body.id || "").trim();
    const status = String(body.status || "").toUpperCase();
    if (!id || !ALLOWED_STATUSES.has(status)) {
      return NextResponse.json({ error: "Invalid opportunity status update" }, { status: 400, headers: NO_STORE_HEADERS });
    }
    await updateOpportunityStatus(
      id,
      status as "QUALIFIED" | "IN_PROGRESS" | "SUBMITTED" | "WON" | "DISMISSED"
    );
    return NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS });
  } catch {
    return NextResponse.json({ error: "Failed to update opportunity" }, { status: 500, headers: NO_STORE_HEADERS });
  }
}
