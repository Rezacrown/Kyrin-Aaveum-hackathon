/**
 * Autonomous AI Agent HTTP 402 (x402) client using a scoped Kyrin Agent Card.
 * The Agent key holds ZERO tQDAY/ETH gas and ZERO tUSD8 tokens — it only signs
 * CardSpendIntent EIP-712 messages off-chain within its on-chain guardrails.
 *
 * Usage:
 *   KYRIN_AGENT_KEY=0x... KYRIN_CARD_ID=0x... pnpm --filter examples run agent-x402
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  createPublicClient,
  getAddress,
  http,
  isHex,
  zeroAddress,
  type Address,
  type Hex,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import {
  X402_HEADERS,
  X402_SCHEME,
  X402_VERSION,
  buildCardSpendIntentTypedData,
  cardVaultAbi,
  decodePaymentRequired,
  decodePaymentResponse,
  encodePaymentSignature,
  formatBaseUnits,
  getChainById,
  type PaymentRequiredPayload,
  type PaymentResponsePayload,
} from "@kyrin/core";

export interface AgentX402Options {
  agentPrivateKey: Hex;
  cardId: Hex;
  targetUrl: string;
  maxBudgetBaseUnits: bigint;
  rpcUrl?: string;
  cardVaultAddress?: Address;
  deadlineSeconds?: number;
  fetchImpl?: typeof fetch;
  /** Re-send an already signed PAYMENT-SIGNATURE header (for idempotent retry verification). */
  reusePaymentSignatureHeader?: string;
  /** Optional explicit nonce override (default reads live card.spendNonce from CardVault RPC). */
  overrideNonce?: bigint;
}

export interface AgentX402Result {
  status: number;
  body: unknown;
  paymentRequired?: PaymentRequiredPayload;
  paymentSignatureHeader?: string;
  paymentResponse?: PaymentResponsePayload;
}

export async function runAgentX402Request(
  options: AgentX402Options,
): Promise<AgentX402Result> {
  const fetchFn = options.fetchImpl ?? globalThis.fetch;
  const rawKey = options.agentPrivateKey.startsWith("0x")
    ? options.agentPrivateKey
    : (`0x${options.agentPrivateKey}` as Hex);

  if (!isHex(rawKey) || rawKey.length !== 66) {
    throw new Error("Invalid KYRIN_AGENT_KEY: expected 32-byte hex private key.");
  }

  const agentAccount = privateKeyToAccount(rawKey);
  const cardId = options.cardId.toLowerCase() as Hex;

  if (options.reusePaymentSignatureHeader) {
    const replayRes = await fetchFn(options.targetUrl, {
      method: "GET",
      headers: {
        Accept: "application/json",
        [X402_HEADERS.PAYMENT_SIGNATURE]: options.reusePaymentSignatureHeader,
      },
    });
    const replayBody = await replayRes.json().catch(() => null);
    const respHeader = replayRes.headers.get(X402_HEADERS.PAYMENT_RESPONSE);
    const paymentResponse = respHeader
      ? decodePaymentResponse(respHeader)
      : undefined;

    return {
      status: replayRes.status,
      body: replayBody,
      paymentSignatureHeader: options.reusePaymentSignatureHeader,
      paymentResponse,
    };
  }

  // 1. Initial unauthenticated request -> expect HTTP 402 Payment Required
  const initialRes = await fetchFn(options.targetUrl, {
    method: "GET",
    headers: { Accept: "application/json" },
  });

  if (initialRes.status === 200) {
    const body = await initialRes.json().catch(() => null);
    return { status: 200, body };
  }

  if (initialRes.status !== 402) {
    const text = await initialRes.text().catch(() => "");
    throw new Error(
      `Expected HTTP 402 Payment Required from ${options.targetUrl}, got ${initialRes.status}: ${text}`,
    );
  }

  const requiredHeader = initialRes.headers.get(X402_HEADERS.PAYMENT_REQUIRED);
  if (!requiredHeader) {
    throw new Error(
      `HTTP 402 response from ${options.targetUrl} is missing ${X402_HEADERS.PAYMENT_REQUIRED} header.`,
    );
  }

  const paymentRequired = decodePaymentRequired(requiredHeader);
  const chainMatch = paymentRequired.network.match(/^eip155:(\d+)$/);
  if (!chainMatch) {
    throw new Error(
      `Unsupported x402 network identifier: ${paymentRequired.network}`,
    );
  }
  const chainId = Number(chainMatch[1]);

  const cardVaultAddress = paymentRequired.cardVault
    ? getAddress(paymentRequired.cardVault)
    : options.cardVaultAddress
      ? getAddress(options.cardVaultAddress)
      : undefined;

  if (!cardVaultAddress) {
    throw new Error(
      "x402 PAYMENT-REQUIRED payload omitted cardVault address and CARD_VAULT_ADDRESS is unset.",
    );
  }

  if (
    options.cardVaultAddress &&
    getAddress(options.cardVaultAddress) !== cardVaultAddress
  ) {
    throw new Error(
      `CardVault mismatch: quote specifies ${cardVaultAddress}, expected ${getAddress(options.cardVaultAddress)}.`,
    );
  }

  const totalRequired = BigInt(paymentRequired.total);
  if (totalRequired > options.maxBudgetBaseUnits) {
    throw new Error(
      `Charge total ${formatBaseUnits(totalRequired)} tUSD8 exceeds local agent max budget ${formatBaseUnits(options.maxBudgetBaseUnits)} tUSD8.`,
    );
  }

  // 2. Read live card.spendNonce from CardVault RPC
  const baseChain = getChainById(chainId);
  const rpcUrl = options.rpcUrl ?? baseChain.rpcUrls.default.http[0];
  const publicClient = createPublicClient({
    chain: {
      ...baseChain,
      id: chainId,
      rpcUrls: { default: { http: [rpcUrl] } },
    },
    transport: http(rpcUrl, { timeout: 15_000 }),
    cacheTime: 0,
  });

  const onChainCard = await publicClient.readContract({
    address: cardVaultAddress,
    abi: cardVaultAbi,
    functionName: "getCard",
    args: [cardId],
  });

  if (onChainCard.owner === zeroAddress) {
    throw new Error(`Card ${cardId} does not exist on CardVault ${cardVaultAddress}.`);
  }

  if (onChainCard.signer.toLowerCase() !== agentAccount.address.toLowerCase()) {
    throw new Error(
      `KYRIN_AGENT_KEY (${agentAccount.address}) does not match card.signer (${onChainCard.signer}).`,
    );
  }

  const nonce = options.overrideNonce ?? onChainCard.spendNonce;
  const deadline = BigInt(
    Math.floor(Date.now() / 1000) + (options.deadlineSeconds ?? 300),
  );

  // 3. Sign CardSpendIntent EIP-712 off-chain (0 gas, 0 tokens)
  const intentTyped = buildCardSpendIntentTypedData({
    chainId,
    cardVault: cardVaultAddress,
    cardId,
    chargeId: paymentRequired.chargeId as Hex,
    amount: BigInt(paymentRequired.quote.amount),
    maxFee: BigInt(paymentRequired.platformFee),
    deadline,
    nonce,
  });

  const cardSignature = await agentAccount.signTypedData(intentTyped);

  const paymentSignatureHeader = encodePaymentSignature({
    version: X402_VERSION,
    scheme: X402_SCHEME,
    network: paymentRequired.network,
    chargeId: paymentRequired.chargeId,
    intent: {
      cardId,
      chargeId: paymentRequired.chargeId,
      amount: paymentRequired.quote.amount,
      maxFee: paymentRequired.platformFee,
      deadline: deadline.toString(),
      nonce: nonce.toString(),
    },
    cardSignature,
  });

  // 4. Retry exact HTTP resource with PAYMENT-SIGNATURE header
  const settleRes = await fetchFn(options.targetUrl, {
    method: "GET",
    headers: {
      Accept: "application/json",
      [X402_HEADERS.PAYMENT_SIGNATURE]: paymentSignatureHeader,
    },
  });

  const settleBody = await settleRes.json().catch(() => null);
  const respHeader = settleRes.headers.get(X402_HEADERS.PAYMENT_RESPONSE);
  const paymentResponse = respHeader
    ? decodePaymentResponse(respHeader)
    : undefined;

  return {
    status: settleRes.status,
    body: settleBody,
    paymentRequired,
    paymentSignatureHeader,
    paymentResponse,
  };
}

async function main() {
  const agentKey = process.env.KYRIN_AGENT_KEY?.trim() as Hex | undefined;
  const cardId = process.env.KYRIN_CARD_ID?.trim() as Hex | undefined;
  const targetUrl =
    process.env.KYRIN_TARGET_URL?.trim() ||
    "http://127.0.0.1:3000/api/demo-merchant/insight";
  const maxBudgetStr =
    process.env.KYRIN_MAX_BUDGET_BASE_UNITS?.trim() || "1000000";

  if (!agentKey) {
    throw new Error("Missing KYRIN_AGENT_KEY environment variable.");
  }
  if (!cardId) {
    throw new Error("Missing KYRIN_CARD_ID environment variable.");
  }

  const result = await runAgentX402Request({
    agentPrivateKey: agentKey,
    cardId,
    targetUrl,
    maxBudgetBaseUnits: BigInt(maxBudgetStr),
    rpcUrl: process.env.RPC_URL?.trim(),
    cardVaultAddress: process.env.CARD_VAULT_ADDRESS?.trim() as
      | Address
      | undefined,
  });

  console.log(`HTTP ${result.status}`);
  console.log("Response JSON:", JSON.stringify(result.body, null, 2));
  if (result.paymentResponse) {
    console.log(
      "PAYMENT-RESPONSE:",
      JSON.stringify(result.paymentResponse, null, 2),
    );
  }

  if (result.status !== 200) {
    process.exitCode = 1;
  }
}

const isEntrypoint =
  Boolean(process.argv[1]) &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isEntrypoint) {
  main().catch((err) => {
    console.error("[agent-x402] error:", err);
    process.exit(1);
  });
}
