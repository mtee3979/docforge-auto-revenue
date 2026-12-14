import { NextRequest, NextResponse } from "next/server";
import { appConfig } from "@/lib/config";
import { timingSafeSecretEquals } from "@/lib/payments";
import { resolveFeedback } from "@/lib/store";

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
    if (!id) {
      return NextResponse.json({ error: "Missing feedback id" }, { status: 400, headers: NO_STORE_HEADERS });
    }
    await resolveFeedback(id);
    return NextResponse.json({ ok: true }, { headers: NO_STORE_HEADERS });
  } catch {
    return NextResponse.json({ error: "Failed to resolve feedback" }, { status: 500, headers: NO_STORE_HEADERS });
  }
}
