import { NextRequest, NextResponse } from "next/server";
import { saveSubscriber } from "@/lib/store";

const EMAIL_RE = /^[a-z0-9._%+-]{1,64}@[a-z0-9.-]{1,180}\.[a-z]{2,24}$/i;

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = String(body.email || "").trim().toLowerCase().slice(0, 180);
    if (!EMAIL_RE.test(email)) {
      return NextResponse.json({ error: "Invalid email address" }, { status: 400 });
    }
    const locale = body.locale === "en" ? "en" : "vi";
    const utmSource = String(body.utm_source || "direct").trim().slice(0, 80);

    await saveSubscriber({
      email,
      locale,
      utm_source: utmSource,
      created_at: new Date().toISOString(),
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Subscription failed" }, { status: 400 });
  }
}
