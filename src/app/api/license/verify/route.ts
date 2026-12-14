import { NextRequest, NextResponse } from "next/server";
import { verifyLicenseKeyCrypto } from "@/lib/license";
import { getLicense } from "@/lib/store";
import { getDeliverablesMetaForTier } from "@/lib/deliverables";
import { getTierEntitlements } from "@/lib/entitlements";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
};

export async function GET(req: NextRequest) {
  const key = (
    req.nextUrl.searchParams.get("key") ||
    req.headers.get("x-license-key") ||
    ""
  )
    .trim()
    .toUpperCase();
  if (!key) {
    return NextResponse.json({ valid: false, error: "Missing key" }, { status: 400, headers: NO_STORE_HEADERS });
  }

  const cryptoCheck = verifyLicenseKeyCrypto(key);
  if (!cryptoCheck.valid || !cryptoCheck.tier) {
    return NextResponse.json({ valid: false }, { headers: NO_STORE_HEADERS });
  }

  try {
    const dbRecord = await getLicense(key);
    if (dbRecord && !dbRecord.active) {
      return NextResponse.json(
        { valid: false, error: "License revoked" },
        { headers: NO_STORE_HEADERS }
      );
    }
  } catch {
    return NextResponse.json(
      { valid: false, error: "License verification temporarily unavailable" },
      { status: 503, headers: NO_STORE_HEADERS }
    );
  }

  const deliverables = getDeliverablesMetaForTier(cryptoCheck.tier);
  const entitlements = getTierEntitlements(cryptoCheck.tier);

  return NextResponse.json(
    {
      valid: true,
      tier: cryptoCheck.tier,
      productId: cryptoCheck.productId,
      entitlements,
      deliverables,
    },
    { headers: NO_STORE_HEADERS }
  );
}
