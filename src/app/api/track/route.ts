import { NextRequest, NextResponse } from "next/server";
import { trackEvent } from "@/lib/store";

const ALLOWED_TYPES = new Set([
  "pageview",
  "tool_run",
  "ai_chat",
  "checkout_open",
  "purchase",
]);

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const eventType = String(body.event_type || "");
    if (!ALLOWED_TYPES.has(eventType)) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }
    await trackEvent({
      event_type: eventType as "pageview" | "tool_run" | "ai_chat" | "checkout_open" | "purchase",
      tool_name: body.tool_name ? String(body.tool_name).slice(0, 60) : undefined,
      locale: body.locale === "en" ? "en" : "vi",
      utm_source: body.utm_source ? String(body.utm_source).slice(0, 80) : "direct",
      path: body.path ? String(body.path).slice(0, 120) : "/",
    });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
