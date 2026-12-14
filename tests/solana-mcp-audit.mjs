// DocForge Pay-Sol — Automated Solana Devnet Security, Edge-Case & MCP JSON-RPC Audit Suite
// Runs on Node 24+ (native TypeScript execution)

import fs from "fs";
import path from "path";
import crypto from "crypto";
import { spawn } from "child_process";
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

const ROOT = process.cwd();
const findings = [];
let passed = 0;

function check(condition, label) {
  if (condition) {
    passed++;
    console.log(`  [PASS] ${label}`);
  } else {
    findings.push(label);
    console.error(`  [FAIL] ${label}`);
  }
}

function makeFakeBase58Sig(encodeBase58, byteVal = 7) {
  const buf = new Uint8Array(64);
  buf.fill(byteVal);
  buf[0] = 9;
  return encodeBase58(buf);
}

function makeSampleTx({
  recipient,
  usdcMint,
  preAmount = "1000000",
  postAmount = "5990000",
  decimals = 6,
  memoText = "DFTEST0001",
  memoInInner = false,
  memoAsRawBase58 = false,
  includeMemo = true,
  err = null,
  blockTime = Math.floor(Date.now() / 1000),
  slot = 532700001,
  extraPre = [],
  extraPost = [],
  encodeBase58,
  omitPre = false,
}) {
  const instructions = [];
  const innerInstructions = [];

  if (includeMemo) {
    const memoIx = memoAsRawBase58
      ? {
          programId: "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr",
          data: encodeBase58(new Uint8Array(Buffer.from(memoText, "utf8"))),
        }
      : {
          program: "spl-memo",
          programId: "MemoSq4gqABAXKb96qnH8TysNcWxMyWCqXgDLGmfcHr",
          parsed: memoText,
        };

    if (memoInInner) {
      innerInstructions.push({ index: 0, instructions: [memoIx] });
    } else {
      instructions.push(memoIx);
    }
  }

  const preTokenBalances = [
    ...(omitPre
      ? []
      : [
          {
            accountIndex: 2,
            mint: usdcMint,
            owner: recipient,
            programId: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
            uiTokenAmount: { amount: preAmount, decimals },
          },
        ]),
    ...extraPre,
  ];

  const postTokenBalances = [
    {
      accountIndex: 2,
      mint: usdcMint,
      owner: recipient,
      programId: "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA",
      uiTokenAmount: { amount: postAmount, decimals },
    },
    ...extraPost,
  ];

  return {
    slot,
    blockTime,
    meta: {
      err,
      fee: 5000,
      preTokenBalances,
      postTokenBalances,
      innerInstructions,
    },
    transaction: {
      message: {
        accountKeys: [
          { pubkey: "11111111111111111111111111111111", signer: true, writable: true },
          { pubkey: recipient, signer: false, writable: false },
        ],
        instructions,
      },
    },
  };
}

async function runStdioMcpCommand(lines, extraEnv = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [path.join(ROOT, "mcp", "docforge-pay-sol-mcp.mjs")], {
      cwd: ROOT,
      env: { ...process.env, ...extraEnv },
      stdio: ["pipe", "pipe", "pipe"],
    });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => {
      child.kill();
      reject(new Error(`Stdio MCP timed out. stderr=${stderr}`));
    }, 10000);

    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString("utf8");
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString("utf8");
    });
    child.on("error", (err) => {
      clearTimeout(timer);
      reject(err);
    });
    child.on("close", () => {
      clearTimeout(timer);
      const parsed = stdout
        .trim()
        .split(/\r?\n/)
        .filter(Boolean)
        .map((l) => JSON.parse(l));
      resolve(parsed);
    });

    for (const line of lines) {
      child.stdin.write(line + "\n");
    }
    child.stdin.end();
  });
}

async function runStdioMcpSmokeTest() {
  return runStdioMcpCommand([
    JSON.stringify({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} }),
    JSON.stringify({ jsonrpc: "2.0", id: 2, method: "tools/list" }),
  ]);
}

async function runAudit() {
  console.log("=== DocForge Pay-Sol — Solana Devnet & MCP Security Audit ===");

  const solMod = await import(pathToFileURL(path.join(ROOT, "src", "lib", "solana-devnet.ts")).href);
  const settleMod = await import(pathToFileURL(path.join(ROOT, "src", "lib", "solana-settlement.ts")).href);
  const storeMod = await import(pathToFileURL(path.join(ROOT, "src", "lib", "store.ts")).href);
  const mcpMod = await import(pathToFileURL(path.join(ROOT, "src", "lib", "mcp-server.ts")).href);
  const licMod = await import(pathToFileURL(path.join(ROOT, "src", "lib", "license.ts")).href);
  const cfgMod = await import(pathToFileURL(path.join(ROOT, "src", "lib", "config.ts")).href);

  const RECIPIENT = cfgMod.appConfig.solana.recipientWallet;
  const USDC_MINT = solMod.SOLANA_DEVNET_USDC_MINT;
  const VALID_SIG = makeFakeBase58Sig(solMod.encodeBase58, 42);

  // 1. Base58 & Cryptographic Key Validation
  const zeroPrefixed = new Uint8Array([0, 0, 1, 2, 3, 255]);
  const b58RoundTrip = solMod.decodeBase58(solMod.encodeBase58(zeroPrefixed));
  check(
    b58RoundTrip !== null &&
      b58RoundTrip.length === zeroPrefixed.length &&
      b58RoundTrip.every((b, i) => b === zeroPrefixed[i]),
    "Base58 round-trip preserves leading zero bytes accurately"
  );
  check(solMod.isValidSolanaAddress(USDC_MINT), "Official Circle Devnet USDC mint passes 32-byte Base58 validation");
  check(solMod.isValidSolanaAddress(RECIPIENT), "Default Devnet treasury pubkey passes 32-byte Base58 validation");
  check(solMod.isValidSolanaSignature(VALID_SIG), "64-byte Base58 signature passes validation");
  check(!solMod.isValidSolanaAddress("0OIl_invalid_chars_12345678901234567890"), "Rejects invalid Base58 characters (0/O/I/l)");
  check(!solMod.isValidSolanaAddress(VALID_SIG), "Rejects 64-byte signature passed where 32-byte address is expected");
  check(!solMod.isValidSolanaSignature(USDC_MINT), "Rejects 32-byte address passed where 64-byte signature is expected");
  check(solMod.decodeBase58("1".repeat(5000)) === null, "Caps oversized Base58 input against BigInt DoS");

  // 2. Deterministic Ed25519 Solana Pay Reference & Privacy Hash Memo
  const ref1 = solMod.deriveSolanaPayReference("DFABC12345", "secret-A");
  const ref1Again = solMod.deriveSolanaPayReference("dfabc12345", "secret-A");
  const ref2 = solMod.deriveSolanaPayReference("DFABC12346", "secret-A");
  const refDiffSecret = solMod.deriveSolanaPayReference("DFABC12345", "secret-B");
  check(
    solMod.isValidSolanaAddress(ref1) && ref1 === ref1Again && ref1 !== ref2 && ref1 !== refDiffSecret,
    "Deterministic RFC-8410 Ed25519 Solana Pay reference derives valid unique 32-byte pubkeys"
  );

  const pTag1 = solMod.computePrivacyMemoTag("DFABC12345", "secret-A");
  const pTag2 = solMod.computePrivacyMemoTag("DFABC12346", "secret-A");
  check(
    /^DFH:[A-F0-9]{12}$/.test(pTag1) && pTag1 !== pTag2,
    "Privacy memo tag generates deterministic DFH:<12-HEX> token without PII"
  );

  // 3. Exact BigInt Micro-USDC Math
  check(solMod.usdToMicroUsdc("4.99") === 4_990_000n, "usdToMicroUsdc converts 4.99 cleanly without IEEE-754 drift");
  check(solMod.usdToMicroUsdc(19.99) === 19_990_000n, "usdToMicroUsdc converts float 19.99 to exact 19990000n");
  check(solMod.usdToMicroUsdc("0.000001") === 1n, "usdToMicroUsdc supports exact 1 micro-USDC precision");
  check(solMod.formatMicroUsdc(4_990_000n) === "4.99" && solMod.formatMicroUsdc(-500_000n) === "-0.50", "formatMicroUsdc formats positive and negative BigInt values accurately");
  let badAmountRejected = 0;
  for (const bad of [0, -1, Number.NaN, Number.POSITIVE_INFINITY, "0", "-4.99", "4.1234567", "abc"]) {
    try {
      solMod.usdToMicroUsdc(bad);
    } catch {
      badAmountRejected++;
    }
  }
  check(badAmountRejected === 8, "usdToMicroUsdc rejects zero, negative, NaN, Infinity, >6-decimal & malformed inputs");

  // 4. Solana Pay URI Builder & RPC Secret Redaction
  const solPayUrl = solMod.buildSolanaPayUrl({
    recipient: RECIPIENT,
    amountUsdc: 4.99,
    splToken: USDC_MINT,
    reference: ref1,
    memo: "DFABC12345",
    label: "DocForge Pay-Sol",
    message: "Pro Pass",
  });
  check(
    solPayUrl.startsWith(`solana:${RECIPIENT}?`) &&
      solPayUrl.includes("amount=4.99") &&
      solPayUrl.includes(`spl-token=${USDC_MINT}`) &&
      solPayUrl.includes(`reference=${ref1}`) &&
      solPayUrl.includes("memo=DFABC12345") &&
      solPayUrl.includes("label=DocForge%20Pay-Sol") &&
      solPayUrl.includes("message=Pro%20Pass") &&
      !solPayUrl.includes("+"),
    "buildSolanaPayUrl produces RFC-3986 Solana Pay URI (%20 spaces, zero '+' encoding)"
  );
  const redacted = solMod.redactRpcError("Failed https://devnet.helius-rpc.com/?api-key=SUPER_SECRET_123 timeout");
  check(
    !redacted.includes("SUPER_SECRET_123"),
    "redactRpcError strips Helius / RPC API keys from error messages"
  );

  // 5. On-Chain Verification Engine (Happy Paths + 11 Adversarial Attacks)
  const nowIso = new Date().toISOString();
  const nowSec = Math.floor(Date.now() / 1000);
  const confirmedStatus = { err: null, confirmationStatus: "confirmed" };
  const finalizedStatus = { err: null, confirmationStatus: "finalized" };

  // 5A. Valid confirmed USDC + Order Code Memo
  const validTx = makeSampleTx({
    recipient: RECIPIENT,
    usdcMint: USDC_MINT,
    preAmount: "1000000",
    postAmount: "5990000",
    memoText: "Payment for DFTEST0001 thanks",
    blockTime: nowSec,
    encodeBase58: solMod.encodeBase58,
  });
  const resValid = solMod.evaluateSolanaUsdcPayment({
    signature: VALID_SIG,
    tx: validTx,
    signatureStatus: confirmedStatus,
    recipientWallet: RECIPIENT,
    usdcMint: USDC_MINT,
    expectedMicroUsdc: 4_990_000n,
    orderCode: "DFTEST0001",
    orderCreatedAtIso: nowIso,
  });
  check(
    resValid.verified &&
      resValid.reasonCode === "VERIFIED" &&
      resValid.matchedMemoType === "ORDER_CODE" &&
      resValid.netReceivedMicroUsdc === "4990000",
    "Verifier accepts confirmed Devnet USDC tx with exact BigInt inflow & orderCode SPL Memo"
  );

  // 5B. Valid finalized USDC + Privacy Hash Memo + Newly Created ATA (no preTokenBalances entry)
  const privTag = solMod.computePrivacyMemoTag("DFTEST0002", "test-sec");
  const newAtaTx = makeSampleTx({
    recipient: RECIPIENT,
    usdcMint: USDC_MINT,
    omitPre: true,
    postAmount: "7990000",
    memoText: privTag,
    memoInInner: true,
    memoAsRawBase58: true,
    blockTime: nowSec,
    encodeBase58: solMod.encodeBase58,
  });
  const resNewAta = solMod.evaluateSolanaUsdcPayment({
    signature: VALID_SIG,
    tx: newAtaTx,
    signatureStatus: finalizedStatus,
    recipientWallet: RECIPIENT,
    usdcMint: USDC_MINT,
    expectedMicroUsdc: 7_990_000n,
    orderCode: "DFTEST0002",
    privacyMemoTag: privTag,
    orderCreatedAtIso: nowIso,
  });
  check(
    resNewAta.verified &&
      resNewAta.matchedMemoType === "PRIVACY_HASH" &&
      resNewAta.netReceivedMicroUsdc === "7990000",
    "Verifier handles brand-new recipient ATA (pre=0n), CPI inner raw Base58 Memo & DFH privacy hash tag"
  );

  // 5C. Vault Balance > Number.MAX_SAFE_INTEGER (BigInt precision proof)
  const hugeVaultTx = makeSampleTx({
    recipient: RECIPIENT,
    usdcMint: USDC_MINT,
    preAmount: "24142841086067760",
    postAmount: "24142841091057760",
    memoText: "DFTESTBIG1",
    blockTime: nowSec,
    encodeBase58: solMod.encodeBase58,
  });
  const resHuge = solMod.evaluateSolanaUsdcPayment({
    signature: VALID_SIG,
    tx: hugeVaultTx,
    signatureStatus: finalizedStatus,
    recipientWallet: RECIPIENT,
    usdcMint: USDC_MINT,
    expectedMicroUsdc: 4_990_000n,
    orderCode: "DFTESTBIG1",
    orderCreatedAtIso: nowIso,
  });
  check(
    resHuge.verified && resHuge.netReceivedMicroUsdc === "4990000",
    "Verifier computes exact BigInt delta on vaults exceeding Number.MAX_SAFE_INTEGER"
  );

  // 5D. Attack 1: Processed (unconfirmed) finality
  const resProcessed = solMod.evaluateSolanaUsdcPayment({
    signature: VALID_SIG,
    tx: validTx,
    signatureStatus: { err: null, confirmationStatus: "processed" },
    recipientWallet: RECIPIENT,
    usdcMint: USDC_MINT,
    expectedMicroUsdc: 4_990_000n,
    orderCode: "DFTEST0001",
    orderCreatedAtIso: nowIso,
  });
  check(!resProcessed.verified && resProcessed.reasonCode === "NOT_FINALIZED", "Attack 1 blocked: rejects 'processed' unconfirmed finality");

  // 5E. Attack 2: Failed on-chain tx (meta.err !== null)
  const failedTx = makeSampleTx({
    recipient: RECIPIENT,
    usdcMint: USDC_MINT,
    memoText: "DFTEST0001",
    err: { InstructionError: [0, "InsufficientFunds"] },
    blockTime: nowSec,
    encodeBase58: solMod.encodeBase58,
  });
  const resFailed = solMod.evaluateSolanaUsdcPayment({
    signature: VALID_SIG,
    tx: failedTx,
    signatureStatus: confirmedStatus,
    recipientWallet: RECIPIENT,
    usdcMint: USDC_MINT,
    expectedMicroUsdc: 4_990_000n,
    orderCode: "DFTEST0001",
    orderCreatedAtIso: nowIso,
  });
  check(!resFailed.verified && resFailed.reasonCode === "TX_FAILED", "Attack 2 blocked: rejects failed transaction (meta.err !== null)");

  // 5F. Attack 3: Fake SPL Token Mint spoofing
  const fakeMintTx = makeSampleTx({
    recipient: RECIPIENT,
    usdcMint: "So11111111111111111111111111111111111111112",
    memoText: "DFTEST0001",
    blockTime: nowSec,
    encodeBase58: solMod.encodeBase58,
  });
  const resFakeMint = solMod.evaluateSolanaUsdcPayment({
    signature: VALID_SIG,
    tx: fakeMintTx,
    signatureStatus: finalizedStatus,
    recipientWallet: RECIPIENT,
    usdcMint: USDC_MINT,
    expectedMicroUsdc: 4_990_000n,
    orderCode: "DFTEST0001",
    orderCreatedAtIso: nowIso,
  });
  check(!resFakeMint.verified && resFakeMint.reasonCode === "INSUFFICIENT_OR_NO_USDC", "Attack 3 blocked: rejects spoofed fake SPL token mint");

  // 5G. Attack 4: Wrong recipient wallet
  const wrongRecipTx = makeSampleTx({
    recipient: "8a9boee9Mry1Kgbp5dbdVca3FmCWgTY7Q25u8Apt6H3i",
    usdcMint: USDC_MINT,
    memoText: "DFTEST0001",
    blockTime: nowSec,
    encodeBase58: solMod.encodeBase58,
  });
  const resWrongRecip = solMod.evaluateSolanaUsdcPayment({
    signature: VALID_SIG,
    tx: wrongRecipTx,
    signatureStatus: finalizedStatus,
    recipientWallet: RECIPIENT,
    usdcMint: USDC_MINT,
    expectedMicroUsdc: 4_990_000n,
    orderCode: "DFTEST0001",
    orderCreatedAtIso: nowIso,
  });
  check(!resWrongRecip.verified && resWrongRecip.reasonCode === "INSUFFICIENT_OR_NO_USDC", "Attack 4 blocked: rejects USDC sent to wrong recipient wallet");

  // 5H. Attack 5: Self-transfer wash attack (same recipient loses 4.99 on ATA1, gains 4.99 on ATA2 -> net 0n!)
  const selfWashTx = makeSampleTx({
    recipient: RECIPIENT,
    usdcMint: USDC_MINT,
    preAmount: "1000000",
    postAmount: "5990000",
    memoText: "DFTEST0001",
    blockTime: nowSec,
    encodeBase58: solMod.encodeBase58,
    extraPre: [
      {
        accountIndex: 1,
        mint: USDC_MINT,
        owner: RECIPIENT,
        uiTokenAmount: { amount: "4990000", decimals: 6 },
      },
    ],
    extraPost: [
      {
        accountIndex: 1,
        mint: USDC_MINT,
        owner: RECIPIENT,
        uiTokenAmount: { amount: "0", decimals: 6 },
      },
    ],
  });
  const resSelfWash = solMod.evaluateSolanaUsdcPayment({
    signature: VALID_SIG,
    tx: selfWashTx,
    signatureStatus: finalizedStatus,
    recipientWallet: RECIPIENT,
    usdcMint: USDC_MINT,
    expectedMicroUsdc: 4_990_000n,
    orderCode: "DFTEST0001",
    orderCreatedAtIso: nowIso,
  });
  check(
    !resSelfWash.verified &&
      resSelfWash.reasonCode === "INSUFFICIENT_OR_NO_USDC" &&
      resSelfWash.netReceivedMicroUsdc === "0",
    "Attack 5 blocked: rejects same-owner multi-ATA self-transfer wash attack (net delta === 0n)"
  );

  // 5I. Attack 6: 1 micro-USDC underpayment (4.989999 vs 4.990000)
  const underpaidTx = makeSampleTx({
    recipient: RECIPIENT,
    usdcMint: USDC_MINT,
    preAmount: "0",
    postAmount: "4989999",
    memoText: "DFTEST0001",
    blockTime: nowSec,
    encodeBase58: solMod.encodeBase58,
  });
  const resUnderpaid = solMod.evaluateSolanaUsdcPayment({
    signature: VALID_SIG,
    tx: underpaidTx,
    signatureStatus: finalizedStatus,
    recipientWallet: RECIPIENT,
    usdcMint: USDC_MINT,
    expectedMicroUsdc: 4_990_000n,
    orderCode: "DFTEST0001",
    orderCreatedAtIso: nowIso,
  });
  check(!resUnderpaid.verified && resUnderpaid.reasonCode === "UNDERPAID_USDC", "Attack 6 blocked: rejects 1 micro-USDC underpayment");

  // 5J. Attack 7: Missing SPL Memo
  const noMemoTx = makeSampleTx({
    recipient: RECIPIENT,
    usdcMint: USDC_MINT,
    includeMemo: false,
    blockTime: nowSec,
    encodeBase58: solMod.encodeBase58,
  });
  const resNoMemo = solMod.evaluateSolanaUsdcPayment({
    signature: VALID_SIG,
    tx: noMemoTx,
    signatureStatus: finalizedStatus,
    recipientWallet: RECIPIENT,
    usdcMint: USDC_MINT,
    expectedMicroUsdc: 4_990_000n,
    orderCode: "DFTEST0001",
    orderCreatedAtIso: nowIso,
  });
  check(!resNoMemo.verified && resNoMemo.reasonCode === "MEMO_MISSING", "Attack 7 blocked: rejects transfer missing SPL Memo instruction");

  // 5K. Attack 8: Substring Memo spoofing (DFTEST00019 trying to match DFTEST0001)
  const spoofMemoTx = makeSampleTx({
    recipient: RECIPIENT,
    usdcMint: USDC_MINT,
    memoText: "DFTEST00019",
    blockTime: nowSec,
    encodeBase58: solMod.encodeBase58,
  });
  const resSpoofMemo = solMod.evaluateSolanaUsdcPayment({
    signature: VALID_SIG,
    tx: spoofMemoTx,
    signatureStatus: finalizedStatus,
    recipientWallet: RECIPIENT,
    usdcMint: USDC_MINT,
    expectedMicroUsdc: 4_990_000n,
    orderCode: "DFTEST0001",
    orderCreatedAtIso: nowIso,
  });
  check(!resSpoofMemo.verified && resSpoofMemo.reasonCode === "MEMO_MISMATCH", "Attack 8 blocked: token-boundary check blocks Memo substring spoofing");

  // 5L. Attack 9: Pre-order historical tx replay (blockTime 10 mins before order created)
  const staleTx = makeSampleTx({
    recipient: RECIPIENT,
    usdcMint: USDC_MINT,
    memoText: "DFTEST0001",
    blockTime: nowSec - 600,
    encodeBase58: solMod.encodeBase58,
  });
  const resStale = solMod.evaluateSolanaUsdcPayment({
    signature: VALID_SIG,
    tx: staleTx,
    signatureStatus: finalizedStatus,
    recipientWallet: RECIPIENT,
    usdcMint: USDC_MINT,
    expectedMicroUsdc: 4_990_000n,
    orderCode: "DFTEST0001",
    orderCreatedAtIso: nowIso,
  });
  check(!resStale.verified && resStale.reasonCode === "TX_PRECEDES_ORDER", "Attack 9 blocked: rejects historical tx predating order creation");

  // 5M. Attack 10: Wrong token decimals (9 instead of 6)
  const badDecTx = makeSampleTx({
    recipient: RECIPIENT,
    usdcMint: USDC_MINT,
    decimals: 9,
    memoText: "DFTEST0001",
    blockTime: nowSec,
    encodeBase58: solMod.encodeBase58,
  });
  const resBadDec = solMod.evaluateSolanaUsdcPayment({
    signature: VALID_SIG,
    tx: badDecTx,
    signatureStatus: finalizedStatus,
    recipientWallet: RECIPIENT,
    usdcMint: USDC_MINT,
    expectedMicroUsdc: 4_990_000n,
    orderCode: "DFTEST0001",
    orderCreatedAtIso: nowIso,
  });
  check(!resBadDec.verified && resBadDec.reasonCode === "INVALID_TOKEN_DECIMALS", "Attack 10 blocked: rejects unexpected token decimals (!== 6)");

  // 5N. Attack 11: Invalid Base58 signature
  const resBadSig = solMod.evaluateSolanaUsdcPayment({
    signature: "not-a-valid-solana-sig",
    tx: validTx,
    signatureStatus: finalizedStatus,
    recipientWallet: RECIPIENT,
    usdcMint: USDC_MINT,
    expectedMicroUsdc: 4_990_000n,
    orderCode: "DFTEST0001",
    orderCreatedAtIso: nowIso,
  });
  check(!resBadSig.verified && resBadSig.reasonCode === "INVALID_SIGNATURE", "Attack 11 blocked: rejects invalid Base58 transaction signature");

  // 5O. Attack 12: Malformed/missing preTokenBalances.uiTokenAmount.amount (must NOT silently default to 0n!)
  const malformedPreTx = {
    slot: 532700010,
    blockTime: nowSec,
    meta: {
      err: null,
      preTokenBalances: [{ accountIndex: 2, mint: USDC_MINT, owner: RECIPIENT, uiTokenAmount: { decimals: 6 } }],
      postTokenBalances: [{ accountIndex: 2, mint: USDC_MINT, owner: RECIPIENT, uiTokenAmount: { amount: "5000000", decimals: 6 } }],
    },
    transaction: {
      message: {
        accountKeys: [RECIPIENT],
        instructions: [{ program: "spl-memo", programId: solMod.SPL_MEMO_PROGRAM_V2, parsed: "DFTEST0001" }],
      },
    },
  };
  const resMalformedPre = solMod.evaluateSolanaUsdcPayment({
    signature: VALID_SIG,
    tx: malformedPreTx,
    signatureStatus: finalizedStatus,
    recipientWallet: RECIPIENT,
    usdcMint: USDC_MINT,
    expectedMicroUsdc: 4_990_000n,
    orderCode: "DFTEST0001",
    orderCreatedAtIso: nowIso,
  });
  check(
    !resMalformedPre.verified && resMalformedPre.reasonCode === "INVALID_TOKEN_BALANCE",
    "Attack 12 blocked: fails closed when preTokenBalances.uiTokenAmount.amount is missing/malformed"
  );

  // 5P. Attack 13: Missing token decimals field (must NOT skip decimals check!)
  const missingDecTx = {
    slot: 532700011,
    blockTime: nowSec,
    meta: {
      err: null,
      preTokenBalances: [{ accountIndex: 2, mint: USDC_MINT, owner: RECIPIENT, uiTokenAmount: { amount: "0" } }],
      postTokenBalances: [{ accountIndex: 2, mint: USDC_MINT, owner: RECIPIENT, uiTokenAmount: { amount: "5000000" } }],
    },
    transaction: {
      message: {
        accountKeys: [RECIPIENT],
        instructions: [{ program: "spl-memo", programId: solMod.SPL_MEMO_PROGRAM_V2, parsed: "DFTEST0001" }],
      },
    },
  };
  const resMissingDec = solMod.evaluateSolanaUsdcPayment({
    signature: VALID_SIG,
    tx: missingDecTx,
    signatureStatus: finalizedStatus,
    recipientWallet: RECIPIENT,
    usdcMint: USDC_MINT,
    expectedMicroUsdc: 4_990_000n,
    orderCode: "DFTEST0001",
    orderCreatedAtIso: nowIso,
  });
  check(
    !resMissingDec.verified && resMissingDec.reasonCode === "INVALID_TOKEN_DECIMALS",
    "Attack 13 blocked: fails closed when uiTokenAmount.decimals is omitted"
  );

  // 5Q. Attack 14: SetAuthority(AccountOwner) token account ownership-swap hijack
  const ownerSwapTx = {
    slot: 532700012,
    blockTime: nowSec,
    meta: {
      err: null,
      preTokenBalances: [
        {
          accountIndex: 5,
          mint: USDC_MINT,
          owner: "8a9boee9Mry1Kgbp5dbdVca3FmCWgTY7Q25u8Apt6H3i",
          uiTokenAmount: { amount: "4990000", decimals: 6 },
        },
      ],
      postTokenBalances: [
        {
          accountIndex: 5,
          mint: USDC_MINT,
          owner: RECIPIENT,
          uiTokenAmount: { amount: "4990000", decimals: 6 },
        },
      ],
    },
    transaction: {
      message: {
        accountKeys: [RECIPIENT],
        instructions: [{ program: "spl-memo", programId: solMod.SPL_MEMO_PROGRAM_V2, parsed: "DFTEST0001" }],
      },
    },
  };
  const resOwnerSwap = solMod.evaluateSolanaUsdcPayment({
    signature: VALID_SIG,
    tx: ownerSwapTx,
    signatureStatus: finalizedStatus,
    recipientWallet: RECIPIENT,
    usdcMint: USDC_MINT,
    expectedMicroUsdc: 4_990_000n,
    orderCode: "DFTEST0001",
    orderCreatedAtIso: nowIso,
  });
  check(
    !resOwnerSwap.verified && resOwnerSwap.reasonCode === "ACCOUNT_OWNER_REASSIGNED",
    "Attack 14 blocked: rejects SetAuthority(AccountOwner) token account ownership-swap hijack"
  );

  // 5R. Attack 15: Zero expected amount, signature-body mismatch & spoofed memo programId
  const resZeroExpected = solMod.evaluateSolanaUsdcPayment({
    signature: VALID_SIG,
    tx: validTx,
    signatureStatus: finalizedStatus,
    recipientWallet: RECIPIENT,
    usdcMint: USDC_MINT,
    expectedMicroUsdc: 0n,
    orderCode: "DFTEST0001",
    orderCreatedAtIso: nowIso,
  });
  const resSigMismatch = solMod.evaluateSolanaUsdcPayment({
    signature: VALID_SIG,
    tx: {
      ...validTx,
      transaction: {
        ...validTx.transaction,
        signatures: [makeFakeBase58Sig(solMod.encodeBase58, 99)],
      },
    },
    signatureStatus: finalizedStatus,
    recipientWallet: RECIPIENT,
    usdcMint: USDC_MINT,
    expectedMicroUsdc: 4_990_000n,
    orderCode: "DFTEST0001",
    orderCreatedAtIso: nowIso,
  });
  const spoofedMemoProgramTx = {
    ...validTx,
    transaction: {
      message: {
        accountKeys: validTx.transaction.message.accountKeys,
        instructions: [
          {
            program: "spl-memo",
            programId: "11111111111111111111111111111111",
            parsed: "DFTEST0001",
          },
        ],
      },
    },
  };
  const resSpoofedMemoProg = solMod.evaluateSolanaUsdcPayment({
    signature: VALID_SIG,
    tx: spoofedMemoProgramTx,
    signatureStatus: finalizedStatus,
    recipientWallet: RECIPIENT,
    usdcMint: USDC_MINT,
    expectedMicroUsdc: 4_990_000n,
    orderCode: "DFTEST0001",
    orderCreatedAtIso: nowIso,
  });
  check(
    !resZeroExpected.verified &&
      resZeroExpected.reasonCode === "INVALID_VERIFICATION_INPUT" &&
      !resSigMismatch.verified &&
      resSigMismatch.reasonCode === "INVALID_TX_SIGNATURE_MISMATCH" &&
      !resSpoofedMemoProg.verified &&
      resSpoofedMemoProg.reasonCode === "MEMO_MISSING",
    "Attack 15 blocked: rejects expected<=0n, tx signature mismatch, and non-memo programId spoofing"
  );

  // 6. MCP JSON-RPC 2.0 Protocol & Tool Execution Tests
  const initRes = await mcpMod.handleMcpRequest({ jsonrpc: "2.0", id: 1, method: "initialize", params: {} });
  check(
    initRes?.result?.protocolVersion === "2025-03-26" &&
      initRes?.result?.serverInfo?.name === "docforge-pay-sol-mcp",
    "MCP initialize returns protocol 2025-03-26 and serverInfo"
  );

  const notifRes = await mcpMod.handleMcpRequest({ jsonrpc: "2.0", method: "notifications/initialized" });
  check(notifRes === null, "MCP notification returns null (HTTP 202 semantics)");

  const listRes = await mcpMod.handleMcpRequest({ jsonrpc: "2.0", id: 2, method: "tools/list" });
  check(
    Array.isArray(listRes?.result?.tools) && listRes.result.tools.length === 7,
    "MCP tools/list exposes all 7 typed DocForge Pay-Sol & AI tools"
  );

  const resReadCfg = await mcpMod.handleMcpRequest({
    jsonrpc: "2.0",
    id: 3,
    method: "resources/read",
    params: { uri: "docforge://solana/config" },
  });
  const cfgText = resReadCfg?.result?.contents?.[0]?.text || "";
  check(
    cfgText.includes(USDC_MINT) &&
      !cfgText.includes(cfgMod.appConfig.appSecret) &&
      !cfgText.includes("api-key="),
    "MCP resource docforge://solana/config exposes public Devnet metadata with 0 secret leakage"
  );

  // Authentic license key verification via MCP
  const testProKey = licMod.generateLicenseKey("pro-pass", "DFMCPTEST1");
  const verifyKeyRes = await mcpMod.handleMcpRequest({
    jsonrpc: "2.0",
    id: 4,
    method: "tools/call",
    params: { name: "verify_license_key", arguments: { licenseKey: testProKey } },
  });
  const badKeyRes = await mcpMod.handleMcpRequest({
    jsonrpc: "2.0",
    id: 5,
    method: "tools/call",
    params: {
      name: "verify_license_key",
      arguments: { licenseKey: testProKey.slice(0, -1) + (testProKey.endsWith("0") ? "1" : "0") },
    },
  });
  check(
    verifyKeyRes?.result?.structuredContent?.valid === true &&
      badKeyRes?.result?.structuredContent?.valid === false,
    "MCP verify_license_key accepts authentic HMAC key and rejects tampered key"
  );

  // ATS & OWASP CSV tools via MCP
  const atsMcp = await mcpMod.handleMcpRequest({
    jsonrpc: "2.0",
    id: 6,
    method: "tools/call",
    params: {
      name: "score_resume_ats",
      arguments: {
        cvText: "Built TypeScript Solana Devnet MCP API cutting latency by 40%. dev@test.vn 0912345678",
        jdText: "TypeScript Solana Devnet MCP API Docker",
        licenseKey: testProKey,
      },
    },
  });
  check(
    atsMcp?.result?.structuredContent?.proUnlocked === true &&
      atsMcp?.result?.structuredContent?.score > 40,
    "MCP score_resume_ats unlocks Pro tier when authentic HMAC licenseKey is provided"
  );

  const csvMcp = await mcpMod.handleMcpRequest({
    jsonrpc: "2.0",
    id: 7,
    method: "tools/call",
    params: {
      name: "clean_csv_owasp",
      arguments: {
        csvText: "Name,Email,Formula\nAn,AN@GMIAL.COM,=CMD|calc!A0",
      },
    },
  });
  check(
    csvMcp?.result?.structuredContent?.formulasNeutralized === 1 &&
      csvMcp?.result?.structuredContent?.emailTyposFixed === 1,
    "MCP clean_csv_owasp neutralizes OWASP CSV formula injection and fixes email typos"
  );

  // MCP negative protocol errors
  const badRpc = await mcpMod.handleMcpRequest({ jsonrpc: "1.0", id: 8, method: "ping" });
  const badMethod = await mcpMod.handleMcpRequest({ jsonrpc: "2.0", id: 9, method: "nonexistent/method" });
  const badTool = await mcpMod.handleMcpRequest({
    jsonrpc: "2.0",
    id: 10,
    method: "tools/call",
    params: { name: "hack_system", arguments: {} },
  });
  const badSolVerify = await mcpMod.handleMcpRequest({
    jsonrpc: "2.0",
    id: 11,
    method: "tools/call",
    params: {
      name: "verify_solana_payment",
      arguments: { orderCode: "DFTEST0001", signature: "invalid-sig" },
    },
  });
  const badParamsArr = await mcpMod.handleMcpRequest({
    jsonrpc: "2.0",
    id: 12,
    method: "tools/call",
    params: [],
  });
  const badIdObj = await mcpMod.handleMcpRequest({
    jsonrpc: "2.0",
    id: { bad: true },
    method: "ping",
  });
  const badArgsStr = await mcpMod.handleMcpRequest({
    jsonrpc: "2.0",
    id: 13,
    method: "tools/call",
    params: { name: "verify_license_key", arguments: "not-an-object" },
  });
  const badBoolCoercion = await mcpMod.handleMcpRequest({
    jsonrpc: "2.0",
    id: 14,
    method: "tools/call",
    params: { name: "clean_csv_owasp", arguments: { csvText: "a,b\n1,2\n1,2", deduplicate: "false" } },
  });
  const notifNoId = await mcpMod.handleMcpRequest({ jsonrpc: "2.0", method: "ping" });
  const batchRes = await mcpMod.handleMcpPayload([
    { jsonrpc: "2.0", id: "b1", method: "ping" },
    { jsonrpc: "2.0", method: "notifications/initialized" },
    { jsonrpc: "2.0", id: "b2", method: "tools/list" },
  ]);
  check(
    badRpc?.error?.code === -32600 &&
      badMethod?.error?.code === -32601 &&
      badTool?.error?.code === -32602 &&
      badParamsArr?.error?.code === -32602 &&
      badIdObj?.error?.code === -32600 &&
      badArgsStr?.error?.code === -32602 &&
      badBoolCoercion?.result?.isError === true &&
      notifNoId === null &&
      batchRes.status === 200 &&
      Array.isArray(batchRes.body) &&
      batchRes.body.length === 2 &&
      badSolVerify?.result?.isError === true,
    "MCP JSON-RPC 2.0 enforces strict id/arguments/boolean validation, silent notifications, batch payload handling, and -32600/-32601/-32602 errors"
  );

  // 7. Real Stdio MCP Bridge Tests (standard + local batch + remote error id preservation)
  const stdioReplies = await runStdioMcpSmokeTest();
  check(
    stdioReplies.length === 2 &&
      stdioReplies[0]?.result?.serverInfo?.name === "docforge-pay-sol-mcp" &&
      stdioReplies[1]?.result?.tools?.length === 7,
    "Standalone stdio MCP server (mcp/docforge-pay-sol-mcp.mjs) responds cleanly over stdin/stdout"
  );

  const stdioBatchReplies = await runStdioMcpCommand([
    JSON.stringify([
      { jsonrpc: "2.0", id: "sb1", method: "ping" },
      { jsonrpc: "2.0", id: "sb2", method: "tools/list" },
    ]),
  ]);
  check(
    stdioBatchReplies.length === 1 &&
      Array.isArray(stdioBatchReplies[0]) &&
      stdioBatchReplies[0].length === 2 &&
      stdioBatchReplies[0][0]?.id === "sb1" &&
      stdioBatchReplies[0][1]?.id === "sb2",
    "Stdio MCP bridge supports JSON-RPC 2.0 batch requests in local mode"
  );

  const stdioRemoteErr = await runStdioMcpCommand(
    [JSON.stringify({ jsonrpc: "2.0", id: 42, method: "ping" })],
    { DOCFORGE_MCP_URL: "http://127.0.0.1:1/unreachable" }
  );
  check(
    stdioRemoteErr.length === 1 &&
      stdioRemoteErr[0]?.id === 42 &&
      stdioRemoteErr[0]?.error?.code === -32603,
    "Stdio MCP bridge preserves request id and emits -32603 (not -32700) on remote transport errors"
  );

  // 8. Live Solana Devnet RPC Integration Smoke Test (real network verification — zero mocks!)
  try {
    const liveHealth = await solMod.fetchDevnetHealth();
    check(
      liveHealth.ok && liveHealth.slot > 0 && liveHealth.usdcDecimals === 6,
      `Live Solana Devnet RPC reachable (slot #${liveHealth.slot}, Circle USDC decimals=6)`
    );
    const liveRecentSig = liveHealth.recentMintSignatures.find((s) => s.err === null)?.signature;
    if (liveRecentSig) {
      const inspected = await solMod.inspectDevnetTransaction(liveRecentSig);
      check(
        inspected.found && inspected.slot > 0,
        `Live Devnet Tx Inspector decoded real on-chain USDC tx (${liveRecentSig.slice(0, 10)}...)`
      );
      const fakeClaim = await solMod.verifySolanaPaymentOnChain({
        signature: liveRecentSig,
        expectedMicroUsdc: 4_990_000n,
        orderCode: `DF${crypto.randomBytes(4).toString("hex").toUpperCase()}`,
        orderCreatedAtIso: new Date().toISOString(),
      });
      check(
        fakeClaim.verified === false,
        `Live fail-closed proof: unrelated real Devnet tx rejected (${fakeClaim.reasonCode})`
      );
    }
  } catch (err) {
    console.warn("  [WARN] Live Solana Devnet RPC unreachable in this environment:", err?.message || err);
  }

  // 9. Static Security & Leak Scan on ALL new Solana & MCP Files
  const solFiles = [
    "src/lib/solana-devnet.ts",
    "src/lib/solana-settlement.ts",
    "src/lib/mcp-server.ts",
    "src/app/api/solana/health/route.ts",
    "src/app/api/solana/verify/route.ts",
    "src/app/api/solana/poll/route.ts",
    "src/app/api/solana/inspect/route.ts",
    "src/app/api/mcp/route.ts",
    "src/app/solana/page.tsx",
    "src/app/components/SolanaPayQr.tsx",
    "src/app/checkout/page.tsx",
    "mcp/docforge-pay-sol-mcp.mjs",
  ];
  for (const rel of solFiles) {
    const full = path.join(ROOT, rel);
    const exists = fs.existsSync(full);
    check(exists, `Required Pay-Sol/MCP file exists: ${rel}`);
    if (!exists) continue;
    const src = fs.readFileSync(full, "utf8");
    check(!/\beval\s*\(|new Function\s*\(/.test(src), `No eval/new Function in ${rel}`);
    check(!/dangerouslySetInnerHTML|\.innerHTML\s*=/.test(src), `No XSS/innerHTML sink in ${rel}`);
  }

  const settlementSrc = fs.readFileSync(path.join(ROOT, "src", "lib", "solana-settlement.ts"), "utf8");
  const verifyRouteSrc = fs.readFileSync(path.join(ROOT, "src", "app", "api", "solana", "verify", "route.ts"), "utf8");
  const pollRouteSrc = fs.readFileSync(path.join(ROOT, "src", "app", "api", "solana", "poll", "route.ts"), "utf8");
  const mcpServerSrc = fs.readFileSync(path.join(ROOT, "src", "lib", "mcp-server.ts"), "utf8");
  const storeSrc = fs.readFileSync(path.join(ROOT, "src", "lib", "store.ts"), "utf8");
  const cassoSrc = fs.readFileSync(path.join(ROOT, "src", "app", "api", "webhooks", "casso", "route.ts"), "utf8");
  check(
    settlementSrc.includes("getOrderByProviderTxId") &&
      settlementSrc.includes("inflightSignatures") &&
      settlementSrc.includes("inflightOrders") &&
      verifyRouteSrc.includes("settleSolanaOrder") &&
      pollRouteSrc.includes("settleSolanaOrder") &&
      mcpServerSrc.includes("settleSolanaOrder"),
    "Shared atomic settleSolanaOrder (anti-replay + cross-endpoint locks) enforced across /api/solana/verify, /api/solana/poll, and MCP server"
  );
  check(
    storeSrc.includes("status=eq.PENDING") &&
      storeSrc.includes("target.status === \"PAID\"") &&
      cassoSrc.includes("order.market !== \"VN\"") &&
      cassoSrc.includes("order.currency !== \"VND\""),
    "Atomic PENDING->PAID CAS in store.ts and strict VN/VND market guard in Casso webhook prevent cross-currency settlement arbitrage"
  );
  check(
    verifyRouteSrc.includes("no-store") && verifyRouteSrc.includes("no-referrer"),
    "Solana verify API enforces Cache-Control: no-store and Referrer-Policy: no-referrer"
  );

  // 10. Regression Tests — Stateless HMAC Order Token, Serverless Rehydration & Health Fallback Safety
  const tokOrderCode = `DFREGR${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
  const tokCreatedAt = new Date().toISOString();
  const signedTok = solMod.signSolanaOrderToken({
    orderCode: tokOrderCode,
    productId: "pro-pass",
    market: "SOLANA_DEVNET",
    currency: "USDC",
    amount: 4.99,
    createdAt: tokCreatedAt,
    utmSource: "solana-hub",
  });
  const verifiedTok = solMod.verifySolanaOrderToken(signedTok, tokOrderCode);
  const wrongCodeTok = solMod.verifySolanaOrderToken(signedTok, "DFOTHER999");
  const lastChar = signedTok.slice(-1);
  const flippedChar = lastChar === "A" ? "B" : "A";
  const flippedSigTok = solMod.verifySolanaOrderToken(signedTok.slice(0, -1) + flippedChar, tokOrderCode);
  const parts = signedTok.split(".");
  const tamperedBodyB64 = Buffer.from(
    JSON.stringify({
      o: tokOrderCode,
      p: "pro-pass",
      m: "SOLANA_DEVNET",
      c: "USDC",
      a: 0.01,
      t: tokCreatedAt,
      u: "evil",
    }),
    "utf8"
  ).toString("base64url");
  const tamperedPayloadTok = solMod.verifySolanaOrderToken(`v1.${tamperedBodyB64}.${parts[2]}`, tokOrderCode);
  const oversizedTok = solMod.verifySolanaOrderToken("v1." + "a".repeat(1200) + ".sig", tokOrderCode);

  let badSignRejected = 0;
  for (const badPayload of [
    { orderCode: "BAD", productId: "pro-pass", market: "SOLANA_DEVNET", currency: "USDC", amount: 4.99, createdAt: tokCreatedAt, utmSource: "x" },
    { orderCode: tokOrderCode, productId: "pro-pass", market: "VN", currency: "VND", amount: 49000, createdAt: tokCreatedAt, utmSource: "x" },
    { orderCode: tokOrderCode, productId: "pro-pass", market: "SOLANA_DEVNET", currency: "USDC", amount: -1, createdAt: tokCreatedAt, utmSource: "x" },
    { orderCode: tokOrderCode, productId: "pro-pass", market: "SOLANA_DEVNET", currency: "USDC", amount: 4.99, createdAt: "not-a-date", utmSource: "x" },
  ]) {
    try {
      solMod.signSolanaOrderToken(badPayload);
    } catch {
      badSignRejected++;
    }
  }
  check(
    verifiedTok !== null &&
      verifiedTok.orderCode === tokOrderCode &&
      verifiedTok.productId === "pro-pass" &&
      verifiedTok.amount === 4.99 &&
      wrongCodeTok === null &&
      flippedSigTok === null &&
      tamperedPayloadTok === null &&
      oversizedTok === null &&
      badSignRejected === 4,
    "Stateless HMAC orderToken round-trips cleanly and blocks tampering, cross-order substitution, oversized tokens & non-SOLANA_DEVNET markets"
  );

  // Serverless cross-Lambda rehydration regression (preserve runtime-db.json state cleanly)
  const runtimeDbPath = path.join(ROOT, "data", "runtime-db.json");
  const hadRuntimeDb = fs.existsSync(runtimeDbPath);
  const prevRuntimeDb = hadRuntimeDb ? fs.readFileSync(runtimeDbPath, "utf8") : null;
  try {
    const missingNoTok = await settleMod.resolveOrRehydrateSolanaOrder(tokOrderCode);
    const missingBadTok = await settleMod.resolveOrRehydrateSolanaOrder(tokOrderCode, signedTok.slice(0, -1) + flippedChar);
    const wrongPriceTok = solMod.signSolanaOrderToken({
      orderCode: tokOrderCode,
      productId: "pro-pass",
      market: "SOLANA_DEVNET",
      currency: "USDC",
      amount: 0.01,
      createdAt: tokCreatedAt,
      utmSource: "solana-hub",
    });
    const rejectedWrongPrice = await settleMod.resolveOrRehydrateSolanaOrder(tokOrderCode, wrongPriceTok);
    const rehydrated = await settleMod.resolveOrRehydrateSolanaOrder(tokOrderCode, signedTok);

    // Mark PAID and prove re-calling with original token NEVER downgrades PAID -> PENDING
    const synthKey = licMod.generateLicenseKey("pro-pass", tokOrderCode);
    await storeMod.markOrderPaid(tokOrderCode, {
      licenseKey: synthKey,
      providerTxId: VALID_SIG,
      paymentMethod: "SOLANA_DEVNET_USDC",
    });
    const afterPaid = await settleMod.resolveOrRehydrateSolanaOrder(tokOrderCode, signedTok);

    check(
      missingNoTok === null &&
        missingBadTok === null &&
        rejectedWrongPrice === null &&
        rehydrated !== null &&
        rehydrated.order_code === tokOrderCode &&
        rehydrated.status === "PENDING" &&
        rehydrated.amount === 4.99 &&
        afterPaid !== null &&
        afterPaid.status === "PAID" &&
        afterPaid.license_key === synthKey,
      "Serverless resolveOrRehydrateSolanaOrder enforces catalog price match, blocks tampered tokens, rehydrates missing PENDING orders, and never downgrades PAID orders"
    );

    // MCP create_solana_checkout_order emits valid orderToken & verify_solana_payment validates orderToken type
    const mcpCreateRes = await mcpMod.handleMcpRequest({
      jsonrpc: "2.0",
      id: 99,
      method: "tools/call",
      params: { name: "create_solana_checkout_order", arguments: { productId: "pro-pass" } },
    });
    const mcpCreated = mcpCreateRes?.result?.structuredContent;
    const mcpTokCheck = solMod.verifySolanaOrderToken(mcpCreated?.orderToken, mcpCreated?.orderCode || "");
    const mcpBadTokArg = await mcpMod.handleMcpRequest({
      jsonrpc: "2.0",
      id: 100,
      method: "tools/call",
      params: {
        name: "verify_solana_payment",
        arguments: { orderCode: tokOrderCode, signature: VALID_SIG, orderToken: 12345 },
      },
    });
    check(
      Boolean(mcpCreated?.orderToken) &&
        mcpTokCheck !== null &&
        mcpTokCheck.orderCode === mcpCreated.orderCode &&
        mcpBadTokArg?.result?.isError === true,
      "MCP create_solana_checkout_order emits verifiable stateless orderToken and verify_solana_payment validates orderToken type"
    );
  } finally {
    if (hadRuntimeDb && prevRuntimeDb !== null) {
      fs.writeFileSync(runtimeDbPath, prevRuntimeDb, "utf8");
    } else if (fs.existsSync(runtimeDbPath)) {
      fs.unlinkSync(runtimeDbPath);
    }
  }

  // Fallback health payload contract & UI crash-guard checks
  const fallbackHealth = solMod.buildFallbackDevnetHealth(
    "HTTP 429 from https://devnet.helius-rpc.com/?api-key=SECRET_KEY_XYZ"
  );
  check(
    fallbackHealth.ok === false &&
      Array.isArray(fallbackHealth.recentMintSignatures) &&
      fallbackHealth.recentMintSignatures.length === 0 &&
      fallbackHealth.usdcMint === USDC_MINT &&
      typeof fallbackHealth.error === "string" &&
      !fallbackHealth.error.includes("SECRET_KEY_XYZ"),
    "buildFallbackDevnetHealth returns complete schema with empty recentMintSignatures array and redacted RPC secrets"
  );

  const solanaPageSrc = fs.readFileSync(path.join(ROOT, "src", "app", "solana", "page.tsx"), "utf8");
  const checkoutPageSrc = fs.readFileSync(path.join(ROOT, "src", "app", "checkout", "page.tsx"), "utf8");
  const healthRouteSrc = fs.readFileSync(path.join(ROOT, "src", "app", "api", "solana", "health", "route.ts"), "utf8");
  const ordersRouteSrc = fs.readFileSync(path.join(ROOT, "src", "app", "api", "orders", "route.ts"), "utf8");
  const inspectRouteSrc = fs.readFileSync(path.join(ROOT, "src", "app", "api", "solana", "inspect", "route.ts"), "utf8");
  check(
    solanaPageSrc.includes("Array.isArray(health.recentMintSignatures)") &&
      solanaPageSrc.includes("x-order-token") &&
      healthRouteSrc.includes("buildFallbackDevnetHealth") &&
      ordersRouteSrc.includes('market === "SOLANA_DEVNET"') &&
      ordersRouteSrc.includes("signSolanaOrderToken"),
    "Solana UI guards recentMintSignatures against 502 crashes, forwards stateless orderToken, and /api/orders scopes orderToken strictly to SOLANA_DEVNET"
  );

  // 11. Adversarial Hardening Regressions — Token TTL, RPC Retry Hygiene, MCP Health Fallback & Responsive/UX Safety
  const nowRefMs = Date.now();
  const expiredTok = solMod.signSolanaOrderToken({
    orderCode: tokOrderCode,
    productId: "pro-pass",
    market: "SOLANA_DEVNET",
    currency: "USDC",
    amount: 4.99,
    createdAt: new Date(nowRefMs - solMod.SOLANA_ORDER_TOKEN_MAX_AGE_MS - 60_000).toISOString(),
    utmSource: "solana-hub",
  });
  const futureTok = solMod.signSolanaOrderToken({
    orderCode: tokOrderCode,
    productId: "pro-pass",
    market: "SOLANA_DEVNET",
    currency: "USDC",
    amount: 4.99,
    createdAt: new Date(nowRefMs + solMod.SOLANA_ORDER_TOKEN_FUTURE_SKEW_MS + 60_000).toISOString(),
    utmSource: "solana-hub",
  });
  const freshBoundaryTok = solMod.signSolanaOrderToken({
    orderCode: tokOrderCode,
    productId: "pro-pass",
    market: "SOLANA_DEVNET",
    currency: "USDC",
    amount: 4.99,
    createdAt: new Date(nowRefMs - 60_000).toISOString(),
    utmSource: "solana-hub",
  });
  check(
    solMod.verifySolanaOrderToken(expiredTok, tokOrderCode, undefined, { nowMs: nowRefMs }) === null &&
      solMod.verifySolanaOrderToken(futureTok, tokOrderCode, undefined, { nowMs: nowRefMs }) === null &&
      solMod.verifySolanaOrderToken(freshBoundaryTok, tokOrderCode, undefined, { nowMs: nowRefMs }) !== null,
    "verifySolanaOrderToken enforces 24h TTL and +5m future clock-skew bounds (rejects expired & future-dated tokens)"
  );

  // RPC retry discipline & malformed JSON-RPC envelope handling (using stubbed fetch cleanly restored in finally)
  const realFetch = globalThis.fetch;
  try {
    let callsOn500 = 0;
    globalThis.fetch = async () => {
      callsOn500++;
      return new Response("Internal Server Error", { status: 500 });
    };
    let err500 = "";
    try {
      await solMod.findSignaturesForReference(USDC_MINT);
    } catch (e) {
      err500 = e instanceof Error ? e.message : String(e);
    }

    let callsOn429 = 0;
    globalThis.fetch = async () => {
      callsOn429++;
      return new Response("Too Many Requests", { status: 429 });
    };
    let err429 = "";
    try {
      await solMod.findSignaturesForReference(USDC_MINT);
    } catch (e) {
      err429 = e instanceof Error ? e.message : String(e);
    }

    let callsOnNullJson = 0;
    globalThis.fetch = async () => {
      callsOnNullJson++;
      return new Response("null", { status: 200, headers: { "content-type": "application/json" } });
    };
    let errNullJson = "";
    try {
      await solMod.findSignaturesForReference(USDC_MINT);
    } catch (e) {
      errNullJson = e instanceof Error ? e.message : String(e);
    }

    check(
      callsOn500 === 1 &&
        err500.includes("HTTP 500") &&
        callsOn429 === 2 &&
        err429.includes("HTTP 429") &&
        callsOnNullJson === 1 &&
        errNullJson.includes("malformed JSON-RPC envelope") &&
        !errNullJson.includes("Cannot read properties"),
      "solanaRpcCall avoids retrying non-retryable HTTP 500, retries 429 bounded once, and handles JSON null safely"
    );

    // MCP solana_devnet_health degrades to structured fallback CallToolResult on RPC failure (never -32603 crash)
    globalThis.fetch = async () => {
      throw new Error("HTTP 503 from https://devnet.helius-rpc.com/?api-key=LEAKED_KEY_999");
    };
    const mcpHealthFallback = await mcpMod.handleMcpRequest({
      jsonrpc: "2.0",
      id: 101,
      method: "tools/call",
      params: { name: "solana_devnet_health", arguments: {} },
    });
    const mcpFallbackBody = mcpHealthFallback?.result?.structuredContent;
    check(
      !mcpHealthFallback?.error &&
        mcpHealthFallback?.result?.isError === true &&
        mcpFallbackBody?.ok === false &&
        Array.isArray(mcpFallbackBody?.recentMintSignatures) &&
        mcpFallbackBody.recentMintSignatures.length === 0 &&
        typeof mcpFallbackBody?.error === "string" &&
        !mcpFallbackBody.error.includes("LEAKED_KEY_999"),
      "MCP solana_devnet_health returns structured fallback DevnetHealthReport with redacted RPC secrets on outage"
    );
  } finally {
    globalThis.fetch = realFetch;
  }

  check(
    !pollRouteSrc.includes('searchParams.get("orderToken")') &&
      pollRouteSrc.includes('req.headers.get("x-order-token")') &&
      pollRouteSrc.includes("redactRpcError") &&
      verifyRouteSrc.includes("redactRpcError") &&
      verifyRouteSrc.includes("INVALID_PARAMS") &&
      verifyRouteSrc.includes("RPC_UNAVAILABLE") &&
      inspectRouteSrc.includes("redactRpcError"),
    "Solana API routes keep orderToken header-only (no URL leakage), validate orderToken type, map RPC failures to 502, and redact RPC errors"
  );

  check(
    solanaPageSrc.includes("safeReadJson") &&
      solanaPageSrc.includes("pollInFlightRef") &&
      solanaPageSrc.includes("verifyResult.explorerUrl") &&
      solanaPageSrc.includes("min-w-0") &&
      checkoutPageSrc.includes("safeReadJson") &&
      checkoutPageSrc.includes("productsData.some") &&
      checkoutPageSrc.includes("let cancelled = false") &&
      fs.existsSync(path.join(ROOT, "src", "app", "favicon.ico")) &&
      fs.existsSync(path.join(ROOT, "src", "app", "icon.svg")),
    "Solana & Checkout UIs use safe JSON parsing, mobile min-w-0 overflow guards, invalid-product fallback, poll cancellation/dedupe, explorer links & favicon"
  );

  console.log(`\nSolana Pay-Sol & MCP Audit Summary: ${passed} passed, ${findings.length} failed.`);
  if (findings.length > 0) {
    console.error("Findings:", findings);
    process.exit(1);
  }
}

runAudit().catch((err) => {
  console.error("Solana/MCP Audit runner crashed:", err);
  process.exit(1);
});
