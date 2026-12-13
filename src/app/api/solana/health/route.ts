import { NextResponse } from "next/server";
import { fetchDevnetHealth } from "@/lib/solana-devnet";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
};

export async function GET() {
  try {
    const report = await fetchDevnetHealth();
    return NextResponse.json(report, { headers: NO_STORE_HEADERS });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        network: "devnet",
        error: err instanceof Error ? err.message : "Solana Devnet RPC unreachable",
      },
      { status: 502, headers: NO_STORE_HEADERS }
    );
  }
}
