import { NextRequest, NextResponse } from "next/server";
import { redactRpcError } from "@/lib/solana-devnet";
import { settleSolanaOrder } from "@/lib/solana-settlement";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
};

export async function POST(req: NextRequest) {
  let body: Record<string, unknown>;
  try {
    const parsed = await req.json();
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return NextResponse.json(
        { verified: false, reasonCode: "INVALID_JSON", error: "Request body must be a JSON object." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { verified: false, reasonCode: "INVALID_JSON", error: "Malformed JSON request body." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const orderCode = typeof body.orderCode === "string" ? body.orderCode : "";
    const signature = typeof body.signature === "string" ? body.signature : "";
    if (body.orderToken !== undefined && body.orderToken !== null && typeof body.orderToken !== "string") {
      return NextResponse.json(
        {
          verified: false,
          reasonCode: "INVALID_PARAMS",
          error: 'Field "orderToken" must be a string when provided.',
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    const orderToken = typeof body.orderToken === "string" ? body.orderToken.trim() || undefined : undefined;

    const outcome = await settleSolanaOrder({
      orderCode,
      signature,
      orderToken,
      sourcePath: "/api/solana/verify",
      utmFallback: "solana-devnet",
    });

    const { httpStatus, ...payload } = outcome;
    return NextResponse.json(payload, { status: httpStatus, headers: NO_STORE_HEADERS });
  } catch (err) {
    const rawMsg = err instanceof Error ? err.message : "Failed to verify Solana Devnet payment";
    const safeMsg = redactRpcError(rawMsg);
    const isUpstreamRpc = /Solana (?:Devnet )?RPC|AbortError|aborted|timed out|fetch failed/i.test(safeMsg);
    return NextResponse.json(
      {
        verified: false,
        reasonCode: isUpstreamRpc ? "RPC_UNAVAILABLE" : "VERIFY_ERROR",
        error: safeMsg,
      },
      { status: isUpstreamRpc ? 502 : 500, headers: NO_STORE_HEADERS }
    );
  }
}
