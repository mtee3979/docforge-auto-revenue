import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { saveFeedback } from "@/lib/store";

const ALLOWED_CATEGORIES = new Set(["BUG", "FEATURE", "UX", "AUTO_ERROR"]);

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const message = String(body.message || "").trim().slice(0, 1000);
    if (!message || message.length < 4) {
      return NextResponse.json({ error: "Feedback message too short" }, { status: 400 });
    }
    const rawCat = String(body.category || "FEATURE").toUpperCase();
    const category = ALLOWED_CATEGORIES.has(rawCat)
      ? (rawCat as "BUG" | "FEATURE" | "UX" | "AUTO_ERROR")
      : "FEATURE";
    const toolName = String(body.tool_name || "general").trim().slice(0, 40);
    const ratingNum = Number(body.rating);
    const rating =
      Number.isInteger(ratingNum) && ratingNum >= 1 && ratingNum <= 5
        ? ratingNum
        : undefined;

    const record = await saveFeedback({
      id: `fb-${crypto.randomBytes(4).toString("hex")}`,
      tool_name: toolName,
      category,
      rating,
      message,
      locale: body.locale === "en" ? "en" : "vi",
      status: "OPEN",
      created_at: new Date().toISOString(),
    });

    return NextResponse.json({ ok: true, id: record.id });
  } catch {
    return NextResponse.json({ error: "Could not save feedback" }, { status: 400 });
  }
}
