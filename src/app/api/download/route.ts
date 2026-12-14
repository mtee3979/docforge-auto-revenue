import { NextRequest, NextResponse } from "next/server";
import { verifyLicenseKeyCrypto } from "@/lib/license";
import { getLicense } from "@/lib/store";
import { getDeliverableById, getDeliverablesForTier } from "@/lib/deliverables";

export const dynamic = "force-dynamic";

const SECURITY_HEADERS = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
};

export async function GET(req: NextRequest) {
  const id = (req.nextUrl.searchParams.get("id") || "").trim();
  const key = (
    req.nextUrl.searchParams.get("key") ||
    req.headers.get("x-license-key") ||
    ""
  )
    .trim()
    .toUpperCase();

  const verified = verifyLicenseKeyCrypto(key);
  if (!verified.valid || !verified.tier) {
    return NextResponse.json(
      { error: "Invalid or missing Pro License Key" },
      { status: 403, headers: SECURITY_HEADERS }
    );
  }

  try {
    const dbRecord = await getLicense(key);
    if (dbRecord && !dbRecord.active) {
      return NextResponse.json(
        { error: "License key has been revoked" },
        { status: 403, headers: SECURITY_HEADERS }
      );
    }
  } catch {
    return NextResponse.json(
      { error: "License verification temporarily unavailable" },
      { status: 503, headers: SECURITY_HEADERS }
    );
  }

  if (!id) {
    return NextResponse.json(
      { error: "Missing deliverable id" },
      { status: 400, headers: SECURITY_HEADERS }
    );
  }

  const file = getDeliverableById(id);
  if (!file) {
    return NextResponse.json(
      { error: "Deliverable not found" },
      { status: 404, headers: SECURITY_HEADERS }
    );
  }

  const allowed = getDeliverablesForTier(verified.tier);
  if (!allowed.some((d) => d.id === file.id)) {
    return NextResponse.json(
      {
        error: `Your ${verified.tier} license tier does not include this deliverable (requires ${file.minTier})`,
        requiredTier: file.minTier,
        currentTier: verified.tier,
      },
      { status: 403, headers: SECURITY_HEADERS }
    );
  }

  return new NextResponse(file.content, {
    headers: {
      "Content-Type": file.contentType,
      "Content-Disposition": `attachment; filename="${file.filename}"`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    },
  });
}
