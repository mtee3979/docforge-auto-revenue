import { NextRequest, NextResponse } from "next/server";
import { appConfig } from "@/lib/config";
import { updateOpportunityStatus } from "@/lib/store";

const ALLOWED_STATUSES = new Set([
  "QUALIFIED",
  "IN_PROGRESS",
  "SUBMITTED",
  "WON",
  "DISMISSED",
]);

export async function PATCH(req: NextRequest) {
  const pass = req.headers.get("x-admin-password") || "";
  if (pass !== appConfig.adminPassword) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const id = String(body.id || "").trim();
    const status = String(body.status || "").toUpperCase();
    if (!id || !ALLOWED_STATUSES.has(status)) {
      return NextResponse.json({ error: "Invalid opportunity status update" }, { status: 400 });
    }
    await updateOpportunityStatus(
      id,
      status as "QUALIFIED" | "IN_PROGRESS" | "SUBMITTED" | "WON" | "DISMISSED"
    );
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to update opportunity" }, { status: 500 });
  }
}
