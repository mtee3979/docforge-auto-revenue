import { NextRequest, NextResponse } from "next/server";
import { appConfig } from "@/lib/config";
import { timingSafeSecretEquals } from "@/lib/payments";
import { updateLeadStatus } from "@/lib/store";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" };

export async function PATCH(req: NextRequest) {
  const pass = req.headers.get("x-admin-password") || "";
  if (!timingSafeSecretEquals(pass, appConfig.adminPassword)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401, headers: NO_STORE_HEADERS });
  }

  try {
    const body = await req.json();
    const id = String(body.id || "");
    const status = body.status;
    if (!id || !["NEW", "APPROVED", "DISMISSED"].includes(status)) {
      return NextResponse.json({ error: "Invalid lead update" }, { status: 400, headers: NO_STORE_HEADERS });
    }
    await updateLeadStatus(id, status);
    return NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS });
  } catch {
    return NextResponse.json({ error: "Failed to update lead" }, { status: 500, headers: NO_STORE_HEADERS });
  }
}
