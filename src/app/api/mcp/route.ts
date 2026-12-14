import { NextRequest, NextResponse } from "next/server";
import { appConfig } from "@/lib/config";
import {
  handleMcpPayload,
  MCP_PROTOCOL_VERSION,
  MCP_RESOURCES,
  MCP_SERVER_INFO,
  MCP_TOOLS,
} from "@/lib/mcp-server";

export const dynamic = "force-dynamic";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
  "Referrer-Policy": "no-referrer",
};

const MAX_BODY_BYTES = 256 * 1024;

export async function GET() {
  const endpoint = `${appConfig.siteUrl}/api/mcp`;
  return NextResponse.json(
    {
      name: MCP_SERVER_INFO.name,
      version: MCP_SERVER_INFO.version,
      protocolVersion: MCP_PROTOCOL_VERSION,
      transport: "Streamable HTTP (JSON-RPC 2.0)",
      endpoint,
      tools: MCP_TOOLS.map((t) => ({ name: t.name, description: t.description })),
      resources: MCP_RESOURCES,
      exampleCurl: `curl -sS -X POST ${endpoint} -H "Content-Type: application/json" -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'`,
    },
    { headers: NO_STORE_HEADERS }
  );
}

export async function POST(req: NextRequest) {
  try {
    const rawText = await req.text();
    if (Buffer.byteLength(rawText, "utf8") > MAX_BODY_BYTES) {
      return NextResponse.json(
        {
          jsonrpc: "2.0",
          id: null,
          error: { code: -32600, message: "Request body exceeds 256 KB limit" },
        },
        { status: 413, headers: NO_STORE_HEADERS }
      );
    }

    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      return NextResponse.json(
        {
          jsonrpc: "2.0",
          id: null,
          error: { code: -32700, message: "Parse error: invalid JSON payload" },
        },
        { status: 400, headers: NO_STORE_HEADERS }
      );
    }

    const outcome = await handleMcpPayload(parsed);
    if (outcome.status === 202 || outcome.body === null) {
      return new NextResponse(null, { status: 202, headers: NO_STORE_HEADERS });
    }
    return NextResponse.json(outcome.body, { status: outcome.status, headers: NO_STORE_HEADERS });
  } catch (err) {
    return NextResponse.json(
      {
        jsonrpc: "2.0",
        id: null,
        error: {
          code: -32603,
          message: err instanceof Error ? err.message : "Internal MCP transport error",
        },
      },
      { status: 500, headers: NO_STORE_HEADERS }
    );
  }
}
