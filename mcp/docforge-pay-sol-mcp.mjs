#!/usr/bin/env node
// DocForge Pay-Sol — Stdio MCP Bridge (JSON-RPC 2.0 over stdin/stdout)
// Works natively with Claude Desktop, Cursor, Antigravity, and MCP Inspector.
// Mode 1 (default local): Executes src/lib/mcp-server.ts directly via Node 24 native TS!
// Mode 2 (remote): Set DOCFORGE_MCP_URL=https://docforge-auto-revenue.vercel.app/api/mcp to proxy live cloud deployment.

import fs from "fs";
import path from "path";
import readline from "readline";
import * as nodeModule from "node:module";
import { fileURLToPath, pathToFileURL } from "url";

if (typeof nodeModule.registerHooks === "function") {
  nodeModule.registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier.startsWith(".") && !path.extname(specifier) && context.parentURL) {
        const parentDir = path.dirname(fileURLToPath(context.parentURL));
        const tsCandidate = path.join(parentDir, `${specifier}.ts`);
        if (fs.existsSync(tsCandidate)) {
          return { url: pathToFileURL(tsCandidate).href, shortCircuit: true };
        }
      }
      return nextResolve(specifier, context);
    },
  });
}

const REMOTE_URL = (process.env.DOCFORGE_MCP_URL || "").trim();
const REMOTE_TIMEOUT_MS = 15_000;
let localPayloadHandler = null;

function extractRequestId(parsed) {
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { hasId: false, id: null };
  }
  const hasId = Object.prototype.hasOwnProperty.call(parsed, "id") && parsed.id !== undefined;
  if (!hasId) return { hasId: false, id: null };
  const val = parsed.id;
  if (val === null || typeof val === "string" || (typeof val === "number" && Number.isFinite(val))) {
    return { hasId: true, id: val };
  }
  return { hasId: true, id: null };
}

async function dispatch(payload) {
  if (REMOTE_URL) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), REMOTE_TIMEOUT_MS);
    try {
      const res = await fetch(REMOTE_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      if (res.status === 202) return null;
      const text = await res.text();
      if (!text.trim()) {
        if (!res.ok) throw new Error(`Remote MCP HTTP ${res.status}`);
        return null;
      }
      let json;
      try {
        json = JSON.parse(text);
      } catch {
        throw new Error(`Remote MCP HTTP ${res.status}: non-JSON response`);
      }
      return json;
    } finally {
      clearTimeout(timer);
    }
  }

  if (!localPayloadHandler) {
    const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
    if (process.cwd() !== rootDir && fs.existsSync(path.join(rootDir, "data", "products.json"))) {
      process.chdir(rootDir);
    }
    const mod = await import(pathToFileURL(path.join(rootDir, "src", "lib", "mcp-server.ts")).href);
    localPayloadHandler = mod.handleMcpPayload;
  }
  const outcome = await localPayloadHandler(payload);
  return outcome.status === 202 ? null : outcome.body;
}

async function main() {
  const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });

  // Sequential async iteration guarantees strict framing order and completes all requests before EOF exit
  for await (const line of rl) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    let parsed;
    try {
      parsed = JSON.parse(trimmed);
    } catch (err) {
      const parseErr = {
        jsonrpc: "2.0",
        id: null,
        error: {
          code: -32700,
          message: err instanceof Error ? `Parse error: ${err.message}` : "Parse error",
        },
      };
      process.stdout.write(`${JSON.stringify(parseErr)}\n`);
      continue;
    }

    try {
      const result = await dispatch(parsed);
      if (result !== null && result !== undefined) {
        process.stdout.write(`${JSON.stringify(result)}\n`);
      }
    } catch (err) {
      // Preserve JSON-RPC request id with code -32603 (Internal error) so MCP clients never hang waiting on id
      if (Array.isArray(parsed)) {
        const batchErrors = [];
        for (const item of parsed) {
          const { hasId, id } = extractRequestId(item);
          if (hasId) {
            batchErrors.push({
              jsonrpc: "2.0",
              id,
              error: {
                code: -32603,
                message: err instanceof Error ? err.message : "Internal MCP bridge error",
              },
            });
          }
        }
        if (batchErrors.length > 0) {
          process.stdout.write(`${JSON.stringify(batchErrors)}\n`);
        }
      } else {
        const { hasId, id } = extractRequestId(parsed);
        // Never emit error responses for JSON-RPC notifications (omitted id)
        if (hasId) {
          const internalErr = {
            jsonrpc: "2.0",
            id,
            error: {
              code: -32603,
              message: err instanceof Error ? err.message : "Internal MCP bridge error",
            },
          };
          process.stdout.write(`${JSON.stringify(internalErr)}\n`);
        }
      }
    }
  }
}

main().catch((err) => {
  process.stderr.write(`DocForge Pay-Sol MCP stdio fatal error: ${err instanceof Error ? err.message : String(err)}\n`);
  process.exit(1);
});
