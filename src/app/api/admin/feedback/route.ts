import { NextRequest, NextResponse } from "next/server";
import { appConfig } from "@/lib/config";
import { resolveFeedback } from "@/lib/store";

export async function PATCH(req: NextRequest) {
  const pass = req.headers.get("x-admin-password") || "";
  if (pass !== appConfig.adminPassword) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const id = String(body.id || "");
    if (!id) {
      return NextResponse.json({ error: "Missing feedback id" }, { status: 400 });
    }
    await resolveFeedback(id);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to resolve feedback" }, { status: 500 });
  }
}
