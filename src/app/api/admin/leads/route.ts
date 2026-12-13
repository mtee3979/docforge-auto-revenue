import { NextRequest, NextResponse } from "next/server";
import { appConfig } from "@/lib/config";
import { updateLeadStatus } from "@/lib/store";

export async function PATCH(req: NextRequest) {
  const pass = req.headers.get("x-admin-password") || "";
  if (pass !== appConfig.adminPassword) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await req.json();
    const id = String(body.id || "");
    const status = body.status;
    if (!id || !["NEW", "APPROVED", "DISMISSED"].includes(status)) {
      return NextResponse.json({ error: "Invalid lead update" }, { status: 400 });
    }
    await updateLeadStatus(id, status);
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Failed to update lead" }, { status: 500 });
  }
}
