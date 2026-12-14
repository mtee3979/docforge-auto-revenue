import { NextRequest, NextResponse } from "next/server";
import { inspectDevnetTransaction, isValidSolanaSignature, redactRpcError } from "@/lib/solana-devnet";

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
        { error: "Request body must be a JSON object." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }
    body = parsed as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { error: "Malformed JSON request body." },
      { status: 400, headers: NO_STORE_HEADERS }
    );
  }

  try {
    const signature = String(body.signature || "").trim();

    if (!isValidSolanaSignature(signature)) {
      return NextResponse.json(
        { error: "Invalid Solana transaction signature (expected 64-byte Base58 string)." },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const report = await inspectDevnetTransaction(signature);
    return NextResponse.json(report, { headers: NO_STORE_HEADERS });
  } catch (err) {
    return NextResponse.json(
      { error: redactRpcError(err instanceof Error ? err.message : "Failed to inspect Devnet transaction") },
      { status: 502, headers: NO_STORE_HEADERS }
    );
  }
}
