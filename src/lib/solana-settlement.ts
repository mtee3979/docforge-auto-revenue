import { generateLicenseKey, verifyLicenseKeyCrypto } from "./license";
import { getProductById } from "./seo";
import {
  buildExplorerTxUrl,
  computePrivacyMemoTag,
  deriveSolanaPayReference,
  isValidSolanaSignature,
  usdToMicroUsdc,
  verifySolanaOrderToken,
  verifySolanaPaymentOnChain,
  type SolanaPaymentVerificationResult,
} from "./solana-devnet";
import {
  ensureLocalOrderIfMissing,
  getOrderByCode,
  getOrderByProviderTxId,
  isCloudStorageEnabled,
  markOrderPaid,
  trackEvent,
  type OrderRecord,
} from "./store";

export const ORDER_CODE_REGEX = /^DF[A-Z0-9]{6,16}$/;

/**
 * Looks up a Solana Devnet order from persistent storage, and in ephemeral LOCAL_JSON
 * serverless environments (no Supabase configured) safely rehydrates it from an
 * HMAC-SHA256 signed orderToken validated against the authoritative product catalog.
 */
export async function resolveOrRehydrateSolanaOrder(
  orderCode: string,
  orderToken?: string
): Promise<OrderRecord | null> {
  const code = String(orderCode || "").trim().toUpperCase();
  if (!ORDER_CODE_REGEX.test(code)) return null;

  const existing = await getOrderByCode(code);
  if (existing) return existing;

  if (!orderToken || isCloudStorageEnabled()) return null;

  const verified = verifySolanaOrderToken(orderToken, code);
  if (!verified) return null;

  const product = getProductById(verified.productId);
  if (!product || product.priceUsd !== verified.amount) return null;

  return ensureLocalOrderIfMissing({
    order_code: verified.orderCode,
    product_id: product.id,
    product_name: product.nameEn,
    market: "SOLANA_DEVNET",
    currency: "USDC",
    amount: product.priceUsd,
    payment_method: "SOLANA_DEVNET_USDC",
    status: "PENDING",
    utm_source: verified.utmSource || "solana-devnet",
    created_at: verified.createdAt,
  });
}

// Process-wide locks shared across /api/solana/verify, /api/solana/poll, and /api/mcp
// Prevents concurrent cross-endpoint or MCP-batch replay races on the same signature OR order.
const inflightSignatures = new Set<string>();
const inflightOrders = new Set<string>();

export interface SettleSolanaOrderOutcome {
  httpStatus: number;
  verified: boolean;
  alreadyPaid?: boolean;
  reasonCode: string;
  error?: string;
  orderCode?: string;
  productId?: string;
  tier?: string | null;
  licenseKey?: string;
  signature?: string;
  explorerUrl?: string;
  checks?: SolanaPaymentVerificationResult["checks"];
  verification?: SolanaPaymentVerificationResult;
}

export async function settleSolanaOrder(params: {
  orderCode: string;
  signature: string;
  orderToken?: string;
  sourcePath: "/api/solana/verify" | "/api/solana/poll" | "/api/mcp";
  utmFallback?: string;
}): Promise<SettleSolanaOrderOutcome> {
  const orderCode = String(params.orderCode || "").trim().toUpperCase();
  const signature = String(params.signature || "").trim();

  if (!ORDER_CODE_REGEX.test(orderCode)) {
    return {
      httpStatus: 400,
      verified: false,
      reasonCode: "INVALID_ORDER_CODE",
      error: "Invalid orderCode format (expected DF...)",
    };
  }

  if (!isValidSolanaSignature(signature)) {
    return {
      httpStatus: 400,
      verified: false,
      reasonCode: "INVALID_SIGNATURE",
      error: "Invalid Solana transaction signature (must be a 64-byte Base58 string).",
    };
  }

  if (inflightSignatures.has(signature) || inflightOrders.has(orderCode)) {
    return {
      httpStatus: 409,
      verified: false,
      reasonCode: "TX_VERIFICATION_IN_PROGRESS",
      error: "Verification for this order or transaction signature is already in progress.",
    };
  }

  inflightSignatures.add(signature);
  inflightOrders.add(orderCode);

  try {
    const order = await resolveOrRehydrateSolanaOrder(orderCode, params.orderToken);
    if (!order) {
      return {
        httpStatus: 404,
        verified: false,
        reasonCode: "ORDER_NOT_FOUND",
        error: "Order not found.",
      };
    }

    if (order.market !== "SOLANA_DEVNET") {
      return {
        httpStatus: 400,
        verified: false,
        reasonCode: "WRONG_MARKET",
        error: "Order was not created for Solana Devnet USDC settlement.",
      };
    }

    // Idempotent settlement check
    if (order.status === "PAID") {
      if (order.provider_tx_id === signature && order.license_key) {
        const keyInfo = verifyLicenseKeyCrypto(order.license_key);
        return {
          httpStatus: 200,
          verified: true,
          alreadyPaid: true,
          reasonCode: "VERIFIED",
          orderCode: order.order_code,
          productId: order.product_id,
          tier: keyInfo.tier,
          licenseKey: order.license_key,
          signature,
          explorerUrl: buildExplorerTxUrl(signature),
        };
      }
      return {
        httpStatus: 409,
        verified: false,
        reasonCode: "ORDER_ALREADY_SETTLED",
        error: "This order was already settled with a different transaction signature.",
      };
    }

    // Replay-attack guard: one Devnet transaction can NEVER settle two orders
    const priorOrderForTx = await getOrderByProviderTxId(signature);
    if (priorOrderForTx && priorOrderForTx.order_code !== order.order_code) {
      return {
        httpStatus: 409,
        verified: false,
        reasonCode: "TX_SIGNATURE_REPLAY",
        error: `Transaction signature was already used to settle order ${priorOrderForTx.order_code}.`,
      };
    }

    const expectedMicroUsdc = usdToMicroUsdc(order.amount);
    const reference = deriveSolanaPayReference(order.order_code);
    const privacyMemoTag = computePrivacyMemoTag(order.order_code);

    const verification = await verifySolanaPaymentOnChain({
      signature,
      expectedMicroUsdc,
      orderCode: order.order_code,
      privacyMemoTag,
      reference,
      orderCreatedAtIso: order.created_at,
      requireMemo: true,
    });

    if (!verification.verified) {
      return {
        httpStatus: 422,
        verified: false,
        reasonCode: verification.reasonCode,
        error: verification.reason,
        checks: verification.checks,
        verification,
      };
    }

    // Re-check replay right before committing atomic settlement
    const replayDoubleCheck = await getOrderByProviderTxId(signature);
    if (replayDoubleCheck && replayDoubleCheck.order_code !== order.order_code) {
      return {
        httpStatus: 409,
        verified: false,
        reasonCode: "TX_SIGNATURE_REPLAY",
        error: "Transaction signature was already consumed by another order.",
      };
    }

    const licenseKey = generateLicenseKey(order.product_id, order.order_code);
    const keyInfo = verifyLicenseKeyCrypto(licenseKey);

    // Atomic CAS: returns null if another instance already settled this order or consumed this signature
    const settled = await markOrderPaid(order.order_code, {
      licenseKey,
      providerTxId: signature,
      paymentMethod: "SOLANA_DEVNET_USDC",
    });

    if (!settled) {
      const latestOrder = await getOrderByCode(order.order_code);
      if (latestOrder?.status === "PAID" && latestOrder.provider_tx_id === signature && latestOrder.license_key) {
        const latestInfo = verifyLicenseKeyCrypto(latestOrder.license_key);
        return {
          httpStatus: 200,
          verified: true,
          alreadyPaid: true,
          reasonCode: "VERIFIED",
          orderCode: latestOrder.order_code,
          productId: latestOrder.product_id,
          tier: latestInfo.tier,
          licenseKey: latestOrder.license_key,
          signature,
          explorerUrl: verification.explorerUrl,
          checks: verification.checks,
          verification,
        };
      }
      const claimedBy = await getOrderByProviderTxId(signature);
      if (claimedBy && claimedBy.order_code !== order.order_code) {
        return {
          httpStatus: 409,
          verified: false,
          reasonCode: "TX_SIGNATURE_REPLAY",
          error: "Transaction signature was already consumed by another order.",
        };
      }
      return {
        httpStatus: 409,
        verified: false,
        reasonCode: "ORDER_ALREADY_SETTLED",
        error: "Order was already settled concurrently.",
      };
    }

    await trackEvent({
      event_type: "purchase",
      tool_name: order.product_id,
      locale: "en",
      utm_source: order.utm_source || params.utmFallback || "solana-devnet",
      path: params.sourcePath,
    }).catch(() => {});

    return {
      httpStatus: 200,
      verified: true,
      alreadyPaid: false,
      reasonCode: "VERIFIED",
      orderCode: order.order_code,
      productId: order.product_id,
      tier: keyInfo.tier,
      licenseKey,
      signature,
      explorerUrl: verification.explorerUrl,
      checks: verification.checks,
      verification,
    };
  } finally {
    inflightSignatures.delete(signature);
    inflightOrders.delete(orderCode);
  }
}
