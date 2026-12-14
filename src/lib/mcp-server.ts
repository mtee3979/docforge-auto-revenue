import { appConfig } from "./config";
import { getDeliverablesMetaForTier } from "./deliverables";
import { getTierEntitlements, normalizeTier } from "./entitlements";
import { generateOrderCode, verifyLicenseKeyCrypto } from "./license";
import { getProductById, getProducts } from "./seo";
import {
  buildExplorerAddressUrl,
  buildFallbackDevnetHealth,
  buildSolanaPayUrl,
  CIRCLE_DEVNET_FAUCET_URL,
  computePrivacyMemoTag,
  deriveSolanaPayReference,
  fetchDevnetHealth,
  inspectDevnetTransaction,
  isValidSolanaSignature,
  redactRpcError,
  signSolanaOrderToken,
  SOLANA_DEVNET_FAUCET_URL,
  usdToMicroUsdc,
} from "./solana-devnet";
import { settleSolanaOrder } from "./solana-settlement";
import { createOrder, getLicense, trackEvent } from "./store";
import { analyzeCvAgainstJd, cleanCsvData } from "./tools-engine";

export const MCP_PROTOCOL_VERSION = "2025-03-26";
export const MCP_MAX_BATCH_SIZE = 10;
export const MCP_SERVER_INFO = {
  name: "docforge-pay-sol-mcp",
  version: "1.0.0",
};

export interface JsonRpcRequest {
  jsonrpc: "2.0";
  id?: string | number | null;
  method: string;
  params?: Record<string, unknown>;
}

export interface JsonRpcResponse {
  jsonrpc: "2.0";
  id: string | number | null;
  result?: unknown;
  error?: {
    code: number;
    message: string;
    data?: unknown;
  };
}

export const MCP_TOOLS = [
  {
    name: "solana_devnet_health",
    description:
      "Query live Solana Devnet RPC health, current confirmed slot, Circle Devnet USDC mint metadata, merchant Devnet treasury wallet, and latest on-chain Devnet USDC transaction signatures.",
    inputSchema: {
      type: "object",
      properties: {},
      additionalProperties: false,
    },
  },
  {
    name: "create_solana_checkout_order",
    description:
      "Create a DocForge Pay-Sol checkout order denominated in Solana Devnet USDC with an ephemeral 0-PII order memo, privacy hash memo tag, deterministic Ed25519 Solana Pay reference pubkey, and spec-compliant Solana Pay URI.",
    inputSchema: {
      type: "object",
      properties: {
        productId: {
          type: "string",
          enum: ["pro-pass", "career-excel-bundle", "automation-blueprint"],
          description: "DocForge digital product ID",
        },
        customerEmail: {
          type: "string",
          description: "Optional off-chain buyer email (NEVER written to Solana on-chain memo)",
        },
        privacyMemoMode: {
          type: "boolean",
          description: "If true, use hash-committed DFH:... memo inside Solana Pay URI instead of plain order code",
        },
      },
      required: ["productId"],
      additionalProperties: false,
    },
  },
  {
    name: "verify_solana_payment",
    description:
      "Verify a real Solana Devnet USDC + SPL Memo transaction signature via Solana Devnet RPC (checking finality, execution status, exact BigInt USDC net inflow, memo match, order freshness, and anti-replay) and issue a cryptographic HMAC-SHA256 DocForge License Key.",
    inputSchema: {
      type: "object",
      properties: {
        orderCode: {
          type: "string",
          description: "Order code returned by create_solana_checkout_order (e.g. DF...)",
        },
        signature: {
          type: "string",
          description: "64-byte Base58 Solana Devnet transaction signature",
        },
        orderToken: {
          type: "string",
          description: "Optional HMAC-SHA256 stateless orderToken from create_solana_checkout_order for serverless verification",
        },
      },
      required: ["orderCode", "signature"],
      additionalProperties: false,
    },
  },
  {
    name: "inspect_solana_transaction",
    description:
      "Read-only Solana Devnet transaction inspector returning slot, finality status, fee lamports, exact BigInt SPL Token balance deltas (flagging Circle Devnet USDC), and decoded SPL Memo instructions.",
    inputSchema: {
      type: "object",
      properties: {
        signature: {
          type: "string",
          description: "64-byte Base58 Solana Devnet transaction signature",
        },
      },
      required: ["signature"],
      additionalProperties: false,
    },
  },
  {
    name: "verify_license_key",
    description:
      "Cryptographically verify a DocForge HMAC-SHA256 license key (timing-safe signature + revocation check) and list unlocked digital deliverables.",
    inputSchema: {
      type: "object",
      properties: {
        licenseKey: {
          type: "string",
          description: "DocForge License Key (DFPRO-PRO-... / DFPRO-KIT-... / DFPRO-ALL-...)",
        },
      },
      required: ["licenseKey"],
      additionalProperties: false,
    },
  },
  {
    name: "score_resume_ats",
    description:
      "Run DocForge's bilingual (EN/VI) ATS Resume vs Job Description scorer with 4-tier unlocks: FREE (top 5 missing keywords), PRO (all missing keywords + full tips), KIT (+ 6-section structural audit, weak-phrase detector, dynamic Google XYZ bullets & Markdown action plan), ALL (+ tailored Recruiter Pitch & structured JSON API report).",
    inputSchema: {
      type: "object",
      properties: {
        cvText: { type: "string", description: "Resume / CV plain text" },
        jdText: { type: "string", description: "Target Job Description plain text" },
        licenseKey: { type: "string", description: "Optional DocForge License Key (PRO / KIT / ALL)" },
      },
      required: ["cvText", "jdText"],
      additionalProperties: false,
    },
  },
  {
    name: "clean_csv_owasp",
    description:
      "Clean and deduplicate CSV/CRM spreadsheets with OWASP CSV Formula Injection Defense, Vietnamese phone normalization, email typo auto-fix, UTF-8 BOM output, plus tiered unlocks: PRO (10k rows), KIT (column quality profiler & key-column dedup), ALL (live row filter, modified-row split & automation pipeline JSON).",
    inputSchema: {
      type: "object",
      properties: {
        csvText: { type: "string", description: "Raw CSV input text" },
        deduplicate: { type: "boolean" },
        normalizeVnPhone: { type: "boolean" },
        fixEmailTypos: { type: "boolean" },
        dedupKeyColumn: {
          type: "string",
          description: "KIT/ALL tier: optional column header name to deduplicate by (e.g. Email or Phone)",
        },
        filterQuery: {
          type: "string",
          description: "ALL tier: optional case-insensitive row filter substring",
        },
        onlyModifiedRows: {
          type: "boolean",
          description: "ALL tier: if true, return only rows where phones/emails/formulas were fixed",
        },
        licenseKey: { type: "string", description: "Optional DocForge License Key (PRO / KIT / ALL)" },
      },
      required: ["csvText"],
      additionalProperties: false,
    },
  },
] as const;

export const MCP_RESOURCES = [
  {
    uri: "docforge://catalog/products",
    name: "DocForge Digital Product Catalog",
    description: "Available DocForge Pro passes and digital kits with VND, USD, and Solana Devnet USDC pricing.",
    mimeType: "application/json",
  },
  {
    uri: "docforge://solana/config",
    name: "DocForge Pay-Sol Devnet Configuration",
    description: "Public Solana Devnet USDC mint, merchant treasury address, RPC provider label, and faucet links (0 secrets).",
    mimeType: "application/json",
  },
] as const;

function makeToolResult(payload: unknown, isError = false) {
  return {
    content: [
      {
        type: "text",
        text: JSON.stringify(payload, null, 2),
      },
    ],
    structuredContent: payload,
    isError,
  };
}

function requireStringArg(args: Record<string, unknown>, key: string): string | null {
  const val = args[key];
  if (typeof val !== "string") return null;
  return val;
}

function optionalBooleanArg(
  args: Record<string, unknown>,
  key: string,
  defaultValue: boolean
): { ok: true; value: boolean } | { ok: false; error: string } {
  if (args[key] === undefined) return { ok: true, value: defaultValue };
  if (typeof args[key] !== "boolean") {
    return { ok: false, error: `Argument "${key}" must be a boolean (true or false)` };
  }
  return { ok: true, value: args[key] as boolean };
}

async function resolveProStatus(rawKey: unknown): Promise<{ isPro: boolean; tier: string | null }> {
  if (typeof rawKey !== "string") return { isPro: false, tier: null };
  const key = rawKey.trim().toUpperCase();
  if (!key) return { isPro: false, tier: null };
  const verified = verifyLicenseKeyCrypto(key);
  if (!verified.valid || !verified.tier) return { isPro: false, tier: null };
  try {
    const dbRec = await getLicense(key);
    if (dbRec && !dbRec.active) return { isPro: false, tier: null };
    return { isPro: true, tier: verified.tier };
  } catch {
    // Fail closed if license store is temporarily unavailable
    return { isPro: false, tier: null };
  }
}

async function executeToolCall(
  name: string,
  args: Record<string, unknown>
): Promise<ReturnType<typeof makeToolResult>> {
  switch (name) {
    case "solana_devnet_health": {
      try {
        const report = await fetchDevnetHealth();
        return makeToolResult(report, !report.ok);
      } catch (err) {
        const fallback = buildFallbackDevnetHealth(
          err instanceof Error ? err.message : "Solana Devnet RPC unreachable"
        );
        return makeToolResult(fallback, true);
      }
    }

    case "create_solana_checkout_order": {
      const rawProductId = requireStringArg(args, "productId");
      const productId = (rawProductId || "").trim();
      const product = getProductById(productId);
      if (!product) {
        return makeToolResult(
          { error: `Unknown productId "${productId}". Allowed: pro-pass, career-excel-bundle, automation-blueprint.` },
          true
        );
      }
      if (args.customerEmail !== undefined && typeof args.customerEmail !== "string") {
        return makeToolResult({ error: 'Argument "customerEmail" must be a string' }, true);
      }
      const privFlag = optionalBooleanArg(args, "privacyMemoMode", false);
      if (!privFlag.ok) {
        return makeToolResult({ error: privFlag.error }, true);
      }
      const customerEmail = (typeof args.customerEmail === "string" ? args.customerEmail : "").trim().slice(0, 120);
      const privacyMemoMode = privFlag.value;
      const orderCode = generateOrderCode("SOLANA_DEVNET", product.id);
      const reference = deriveSolanaPayReference(orderCode);
      const privacyMemoTag = computePrivacyMemoTag(orderCode);
      const amountMicroUsdc = usdToMicroUsdc(product.priceUsd);

      const solanaPayOrderUrl = buildSolanaPayUrl({
        recipient: appConfig.solana.recipientWallet,
        amountUsdc: product.priceUsd,
        splToken: appConfig.solana.usdcMint,
        reference,
        memo: orderCode,
        label: "DocForge Pay-Sol",
        message: `${product.nameEn} (${orderCode})`,
      });
      const solanaPayPrivacyUrl = buildSolanaPayUrl({
        recipient: appConfig.solana.recipientWallet,
        amountUsdc: product.priceUsd,
        splToken: appConfig.solana.usdcMint,
        reference,
        memo: privacyMemoTag,
        label: "DocForge Pay-Sol",
        message: "DocForge Digital License",
      });

      const createdAt = new Date().toISOString();
      const orderToken = signSolanaOrderToken({
        orderCode,
        productId: product.id,
        market: "SOLANA_DEVNET",
        currency: "USDC",
        amount: product.priceUsd,
        createdAt,
        utmSource: "mcp-agent",
      });

      const order = await createOrder({
        order_code: orderCode,
        product_id: product.id,
        product_name: product.nameEn,
        market: "SOLANA_DEVNET",
        currency: "USDC",
        amount: product.priceUsd,
        customer_email: customerEmail || undefined,
        payment_method: "SOLANA_DEVNET_USDC",
        status: "PENDING",
        utm_source: "mcp-agent",
        created_at: createdAt,
      });

      await trackEvent({
        event_type: "checkout_open",
        tool_name: product.id,
        locale: "en",
        utm_source: "mcp-agent",
        path: "/api/mcp",
      }).catch(() => {});

      const activeMemo = privacyMemoMode ? privacyMemoTag : orderCode;
      const solanaPayUrl = privacyMemoMode ? solanaPayPrivacyUrl : solanaPayOrderUrl;

      return makeToolResult({
        orderCode: order.order_code,
        productId: order.product_id,
        productName: order.product_name,
        network: appConfig.solana.network,
        amountUsdc: product.priceUsd,
        amountMicroUsdc: amountMicroUsdc.toString(),
        usdcMint: appConfig.solana.usdcMint,
        recipientWallet: appConfig.solana.recipientWallet,
        recipientConfigured: appConfig.solana.recipientConfigured,
        reference,
        orderToken,
        privacyMemoMode,
        activeMemo,
        memo: orderCode,
        privacyMemoTag,
        privacyGuarantee: "0 PII on-chain (buyer email is never written to SPL Memo)",
        solanaPayUrl,
        solanaPayPrivacyUrl,
        explorerRecipientUrl: buildExplorerAddressUrl(appConfig.solana.recipientWallet),
        faucets: {
          devnetUsdc: CIRCLE_DEVNET_FAUCET_URL,
          devnetSol: SOLANA_DEVNET_FAUCET_URL,
        },
      });
    }

    case "verify_solana_payment": {
      const orderCode = requireStringArg(args, "orderCode");
      const signature = requireStringArg(args, "signature");
      if (orderCode === null || signature === null) {
        return makeToolResult(
          { verified: false, reasonCode: "INVALID_PARAMS", error: "Both orderCode and signature must be strings" },
          true
        );
      }
      if (args.orderToken !== undefined && typeof args.orderToken !== "string") {
        return makeToolResult(
          { verified: false, reasonCode: "INVALID_PARAMS", error: 'Argument "orderToken" must be a string' },
          true
        );
      }
      const orderToken = typeof args.orderToken === "string" ? args.orderToken.trim() || undefined : undefined;

      const outcome = await settleSolanaOrder({
        orderCode,
        signature,
        orderToken,
        sourcePath: "/api/mcp",
        utmFallback: "mcp-agent",
      });
      const { httpStatus: _httpStatus, ...payload } = outcome;
      return makeToolResult(payload, !outcome.verified);
    }

    case "inspect_solana_transaction": {
      const rawSig = requireStringArg(args, "signature");
      const signature = (rawSig || "").trim();
      if (!isValidSolanaSignature(signature)) {
        return makeToolResult({ error: "Invalid 64-byte Base58 Solana transaction signature" }, true);
      }
      const report = await inspectDevnetTransaction(signature);
      return makeToolResult(report, !report.found);
    }

    case "verify_license_key": {
      const rawKey = requireStringArg(args, "licenseKey");
      const key = (rawKey || "").trim().toUpperCase();
      if (!key) {
        return makeToolResult({ valid: false, error: "licenseKey is required (string)" }, true);
      }
      const cryptoCheck = verifyLicenseKeyCrypto(key);
      if (!cryptoCheck.valid || !cryptoCheck.tier) {
        return makeToolResult({ valid: false, error: "Invalid cryptographic license signature" });
      }
      try {
        const dbRec = await getLicense(key);
        if (dbRec && !dbRec.active) {
          return makeToolResult({ valid: false, error: "License key has been revoked" });
        }
      } catch {
        return makeToolResult({ valid: false, error: "License store unavailable" }, true);
      }
      const deliverables = getDeliverablesMetaForTier(cryptoCheck.tier);
      const entitlements = getTierEntitlements(cryptoCheck.tier);
      return makeToolResult({
        valid: true,
        tier: cryptoCheck.tier,
        productId: cryptoCheck.productId,
        entitlements,
        deliverables,
      });
    }

    case "score_resume_ats": {
      const cvText = requireStringArg(args, "cvText");
      const jdText = requireStringArg(args, "jdText");
      if (!cvText?.trim() || !jdText?.trim()) {
        return makeToolResult({ error: "Both cvText and jdText are required strings" }, true);
      }
      if (args.licenseKey !== undefined && typeof args.licenseKey !== "string") {
        return makeToolResult({ error: 'Argument "licenseKey" must be a string' }, true);
      }
      const pro = await resolveProStatus(args.licenseKey);
      const effectiveTier = normalizeTier(pro.tier);
      const result = analyzeCvAgainstJd(cvText.slice(0, 80_000), jdText.slice(0, 80_000), effectiveTier);
      const { tier: _resultTier, ...atsFields } = result;
      return makeToolResult({
        proUnlocked: pro.isPro,
        tier: pro.tier,
        effectiveTier,
        ...atsFields,
      });
    }

    case "clean_csv_owasp": {
      const csvText = requireStringArg(args, "csvText");
      if (!csvText?.trim()) {
        return makeToolResult({ error: "csvText is required (string)" }, true);
      }
      const dedup = optionalBooleanArg(args, "deduplicate", true);
      if (!dedup.ok) return makeToolResult({ error: dedup.error }, true);
      const normPhone = optionalBooleanArg(args, "normalizeVnPhone", true);
      if (!normPhone.ok) return makeToolResult({ error: normPhone.error }, true);
      const fixEmail = optionalBooleanArg(args, "fixEmailTypos", true);
      if (!fixEmail.ok) return makeToolResult({ error: fixEmail.error }, true);
      const onlyMod = optionalBooleanArg(args, "onlyModifiedRows", false);
      if (!onlyMod.ok) return makeToolResult({ error: onlyMod.error }, true);
      if (args.dedupKeyColumn !== undefined && typeof args.dedupKeyColumn !== "string") {
        return makeToolResult({ error: 'Argument "dedupKeyColumn" must be a string' }, true);
      }
      if (args.filterQuery !== undefined && typeof args.filterQuery !== "string") {
        return makeToolResult({ error: 'Argument "filterQuery" must be a string' }, true);
      }
      if (args.licenseKey !== undefined && typeof args.licenseKey !== "string") {
        return makeToolResult({ error: 'Argument "licenseKey" must be a string' }, true);
      }

      const pro = await resolveProStatus(args.licenseKey);
      const effectiveTier = normalizeTier(pro.tier);
      const cleaned = cleanCsvData(
        csvText.slice(0, 250_000),
        {
          deduplicate: dedup.value,
          trimSpaces: true,
          normalizeVnPhone: normPhone.value,
          lowercaseEmails: true,
          fixEmailTypos: fixEmail.value,
          titleCaseNames: true,
          dedupKeyColumn: typeof args.dedupKeyColumn === "string" ? args.dedupKeyColumn : undefined,
          filterQuery: typeof args.filterQuery === "string" ? args.filterQuery : undefined,
          onlyModifiedRows: onlyMod.value,
        },
        effectiveTier
      );
      return makeToolResult({
        proUnlocked: pro.isPro,
        tier: pro.tier,
        effectiveTier,
        originalRowCount: cleaned.originalRowCount,
        cleanedRowCount: cleaned.cleanedRowCount,
        duplicatesRemoved: cleaned.duplicatesRemoved,
        dedupKeyUsed: cleaned.dedupKeyUsed,
        phonesFixed: cleaned.phonesFixed,
        emailTyposFixed: cleaned.emailTyposFixed,
        formulasNeutralized: cleaned.formulasNeutralized,
        modifiedRowCount: cleaned.modifiedRowCount,
        filteredOutCount: cleaned.filteredOutCount,
        truncatedFreeLimit: cleaned.truncatedFreeLimit,
        headers: cleaned.headers,
        columnProfiles: cleaned.columnProfiles,
        previewRows: cleaned.rows.slice(0, 20),
        csvOutputWithBom: cleaned.csvOutputWithBom,
        automationBundleJson: cleaned.automationBundleJson,
      });
    }

    default:
      return makeToolResult({ error: `Unknown tool: ${name}` }, true);
  }
}

function isValidJsonRpcId(val: unknown): val is string | number | null {
  return (
    val === null ||
    typeof val === "string" ||
    (typeof val === "number" && Number.isFinite(val))
  );
}

export async function handleMcpRequest(raw: unknown): Promise<JsonRpcResponse | null> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return {
      jsonrpc: "2.0",
      id: null,
      error: { code: -32600, message: "Invalid Request: expected JSON-RPC 2.0 object" },
    };
  }

  const record = raw as Record<string, unknown>;
  const hasId = Object.prototype.hasOwnProperty.call(record, "id") && record.id !== undefined;
  if (hasId && !isValidJsonRpcId(record.id)) {
    return {
      jsonrpc: "2.0",
      id: null,
      error: { code: -32600, message: "Invalid Request: id must be a string, finite number, or null" },
    };
  }
  const id: string | number | null = hasId ? (record.id as string | number | null) : null;

  if (record.jsonrpc !== "2.0" || typeof record.method !== "string" || !record.method.trim()) {
    return {
      jsonrpc: "2.0",
      id,
      error: { code: -32600, message: "Invalid Request: jsonrpc must be '2.0' and method must be a non-empty string" },
    };
  }

  const method = record.method.trim();
  if (
    record.params !== undefined &&
    (typeof record.params !== "object" || record.params === null || Array.isArray(record.params))
  ) {
    if (!hasId) return null;
    return {
      jsonrpc: "2.0",
      id,
      error: { code: -32602, message: "Invalid params: expected JSON object" },
    };
  }
  const params = (record.params as Record<string, unknown> | undefined) || {};

  // JSON-RPC 2.0 notifications omit `id` and MUST NOT receive a response
  if (!hasId || method === "notifications/initialized" || method.startsWith("notifications/")) {
    return null;
  }

  try {
    switch (method) {
      case "initialize":
        return {
          jsonrpc: "2.0",
          id,
          result: {
            protocolVersion: MCP_PROTOCOL_VERSION,
            serverInfo: MCP_SERVER_INFO,
            capabilities: {
              tools: { listChanged: false },
              resources: { subscribe: false, listChanged: false },
            },
            instructions:
              "DocForge Pay-Sol MCP Server: Query live Solana Devnet USDC health, create 0-PII Solana Pay Devnet orders, verify on-chain USDC + SPL Memo finality to issue HMAC-SHA256 license keys, and invoke DocForge AI productivity tools.",
          },
        };

      case "ping":
        return { jsonrpc: "2.0", id, result: {} };

      case "tools/list":
        return {
          jsonrpc: "2.0",
          id,
          result: { tools: MCP_TOOLS },
        };

      case "tools/call": {
        const toolName = typeof params.name === "string" ? params.name.trim() : "";
        const known = MCP_TOOLS.some((t) => t.name === toolName);
        if (!toolName || !known) {
          return {
            jsonrpc: "2.0",
            id,
            error: {
              code: -32602,
              message: `Unknown MCP tool "${toolName}". Call tools/list to inspect supported tools.`,
            },
          };
        }
        if (
          params.arguments !== undefined &&
          (typeof params.arguments !== "object" ||
            params.arguments === null ||
            Array.isArray(params.arguments))
        ) {
          return {
            jsonrpc: "2.0",
            id,
            error: {
              code: -32602,
              message: "Invalid params: arguments must be a JSON object",
            },
          };
        }
        const toolArgs = (params.arguments as Record<string, unknown> | undefined) || {};
        const result = await executeToolCall(toolName, toolArgs);
        return { jsonrpc: "2.0", id, result };
      }

      case "resources/list":
        return {
          jsonrpc: "2.0",
          id,
          result: { resources: MCP_RESOURCES },
        };

      case "resources/read": {
        const uri = String(params.uri || "").trim();
        if (uri === "docforge://catalog/products") {
          return {
            jsonrpc: "2.0",
            id,
            result: {
              contents: [
                {
                  uri,
                  mimeType: "application/json",
                  text: JSON.stringify(getProducts(), null, 2),
                },
              ],
            },
          };
        }
        if (uri === "docforge://solana/config") {
          const publicConfig = {
            network: appConfig.solana.network,
            rpcProvider: appConfig.solana.rpcProviderLabel,
            usdcMint: appConfig.solana.usdcMint,
            usdcDecimals: appConfig.solana.usdcDecimals,
            recipientWallet: appConfig.solana.recipientWallet,
            recipientConfigured: appConfig.solana.recipientConfigured,
            explorerRecipientUrl: buildExplorerAddressUrl(appConfig.solana.recipientWallet),
            faucets: {
              devnetUsdc: CIRCLE_DEVNET_FAUCET_URL,
              devnetSol: SOLANA_DEVNET_FAUCET_URL,
            },
          };
          return {
            jsonrpc: "2.0",
            id,
            result: {
              contents: [
                {
                  uri,
                  mimeType: "application/json",
                  text: JSON.stringify(publicConfig, null, 2),
                },
              ],
            },
          };
        }
        return {
          jsonrpc: "2.0",
          id,
          error: { code: -32602, message: `Unknown resource URI: ${uri}` },
        };
      }

      default:
        return {
          jsonrpc: "2.0",
          id,
          error: { code: -32601, message: `Method not found: ${method}` },
        };
    }
  } catch (err) {
    return {
      jsonrpc: "2.0",
      id,
      error: {
        code: -32603,
        message: redactRpcError(err instanceof Error ? err.message : "Internal MCP server error"),
      },
    };
  }
}

/**
 * Handles both single JSON-RPC 2.0 payloads and batch arrays (1..MCP_MAX_BATCH_SIZE items).
 * Executes batch items sequentially to preserve deterministic ordering and prevent intra-batch settlement races.
 */
export async function handleMcpPayload(
  parsed: unknown
): Promise<
  | { status: 202; body: null }
  | { status: 200 | 400; body: JsonRpcResponse | JsonRpcResponse[] }
> {
  if (Array.isArray(parsed)) {
    if (parsed.length === 0 || parsed.length > MCP_MAX_BATCH_SIZE) {
      return {
        status: 400,
        body: {
          jsonrpc: "2.0",
          id: null,
          error: {
            code: -32600,
            message: `Batch request must contain between 1 and ${MCP_MAX_BATCH_SIZE} items`,
          },
        },
      };
    }
    const results: JsonRpcResponse[] = [];
    for (const item of parsed) {
      const reply = await handleMcpRequest(item);
      if (reply !== null) results.push(reply);
    }
    if (results.length === 0) {
      return { status: 202, body: null };
    }
    return { status: 200, body: results };
  }

  const response = await handleMcpRequest(parsed);
  if (response === null) {
    return { status: 202, body: null };
  }
  return { status: 200, body: response };
}
