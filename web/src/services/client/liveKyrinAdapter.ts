import {
  bytesToHex,
  createPublicClient,
  getAddress,
  http,
  zeroAddress,
  type Address,
  type Hex,
  type PublicClient,
} from "viem";
import { privateKeyToAccount } from "viem/accounts";
import {
  AEVUM_CHAIN_ID,
  AEVUM_RPC_URL,
  AEVUM_TUSD8_ADDRESS,
  DEFAULT_FEE_BPS,
  MAX_FEE_BPS,
  X402_HEADERS,
  X402_SCHEME,
  X402_VERSION,
  buildCardSpendIntentTypedData,
  buildDepositWithAuthorizationTypedData,
  buildIssueCardTypedData,
  buildRegisterMerchantTypedData,
  buildRevokeCardTypedData,
  buildSetCardFrozenTypedData,
  buildWithdrawTreasuryTypedData,
  cardVaultAbi,
  computeHandleHash,
  decodePaymentRequired,
  encodePaymentSignature,
  getChainById,
  normalizeHandle,
  quotePlatformFee,
  tusd8Abi,
  type ChargeQuoteJson,
  type PaymentRequiredPayload,
} from "@kyrin/core";
import {
  cacheSessionAgentKey,
  getActiveWalletAddress,
  getCurrentPrivySessionUser,
  getPrivyAccessToken,
  getPrivyBridgeState,
  getSessionAgentKey,
  signTypedDataWithActiveWallet,
  triggerLoginAndWait,
  triggerLogout,
  waitForPrivyReady,
  type TypedDataInput,
} from "@/integrations/privy/privyBridge";
import type {
  ApiKeyRecord,
  Charge,
  CreateChargeRequest,
  GuardrailErrorCode,
  IssueCardRequest,
  KyrinAppSnapshot,
  MerchantProfile,
  MoneyFlowEntry,
  RegisterMerchantRequest,
  SettleChargeRequest,
  SettleChargeResult,
  TreasurySummary,
  VirtualCard,
  WebhookDelivery,
} from "@/types/kyrin";
import type {
  KyrinGatewayAdapter,
  SimulateAgentAttemptRequest,
} from "../kyrinAdapter";

interface GatewayPublicConfig {
  chainId: number;
  rpcUrl: string;
  explorerUrl: string | null;
  contracts: {
    tUSD8: Address;
    cardVault: Address;
    merchantRegistry: Address;
    ecdsaVerifier: Address | null;
  };
  feeBps: number;
  maxFeeBps: number;
}

const ZERO_ADDRESS_32_SIG = (`0x${"00".repeat(65)}`) as Hex;

function randomBytes32Hex(): Hex {
  const bytes = new Uint8Array(32);
  globalThis.crypto.getRandomValues(bytes);
  return bytesToHex(bytes);
}

function readFallbackEnvConfig(): GatewayPublicConfig {
  const chainId = Number(process.env.NEXT_PUBLIC_CHAIN_ID || AEVUM_CHAIN_ID);
  const rpcUrl =
    process.env.NEXT_PUBLIC_RPC_URL?.trim() ||
    getChainById(chainId).rpcUrls.default.http[0] ||
    AEVUM_RPC_URL;
  const tusd8 = (process.env.NEXT_PUBLIC_TUSD8_ADDRESS?.trim() ||
    AEVUM_TUSD8_ADDRESS) as Address;
  const cardVault = (process.env.NEXT_PUBLIC_CARD_VAULT_ADDRESS?.trim() ||
    zeroAddress) as Address;
  const merchantRegistry = (process.env.NEXT_PUBLIC_MERCHANT_REGISTRY_ADDRESS?.trim() ||
    zeroAddress) as Address;

  return {
    chainId: Number.isInteger(chainId) && chainId > 0 ? chainId : AEVUM_CHAIN_ID,
    rpcUrl,
    explorerUrl: null,
    contracts: {
      tUSD8: getAddress(tusd8),
      cardVault: getAddress(cardVault),
      merchantRegistry: getAddress(merchantRegistry),
      ecdsaVerifier: null,
    },
    feeBps: DEFAULT_FEE_BPS,
    maxFeeBps: MAX_FEE_BPS,
  };
}

function buildEmptySnapshot(
  cfg: GatewayPublicConfig,
  overrides?: Partial<KyrinAppSnapshot>,
): KyrinAppSnapshot {
  return {
    session: overrides?.session ?? {
      authenticated: false,
      authMethod: "privy-email",
      identifier: "",
      ownerAddress: zeroAddress,
      gasBalanceTqd: "0",
    },
    treasury: overrides?.treasury ?? {
      vaultBalanceBaseUnits: "0",
      externalWalletBalanceBaseUnits: "0",
      feeBps: cfg.feeBps,
      maxFeeBps: cfg.maxFeeBps,
      tokenSymbol: "tUSD8",
      tokenAddress: cfg.contracts.tUSD8,
      chainId: cfg.chainId,
    },
    cards: overrides?.cards ?? [],
    merchant: overrides?.merchant ?? null,
    apiKeys: overrides?.apiKeys ?? [],
    charges: overrides?.charges ?? [],
    webhooks: overrides?.webhooks ?? [],
    moneyFlow: overrides?.moneyFlow ?? [],
  };
}

function extractErrorMessage(body: unknown, fallback: string): string {
  if (body && typeof body === "object") {
    const rec = body as Record<string, unknown>;
    if (typeof rec.error === "string" && rec.error.trim()) return rec.error;
    if (typeof rec.message === "string" && rec.message.trim()) return rec.message;
    if (typeof rec.reasonHuman === "string" && rec.reasonHuman.trim()) {
      return rec.reasonHuman;
    }
  }
  return fallback;
}

async function readJsonSafe<T = Record<string, unknown>>(
  res: Response,
): Promise<T | null> {
  try {
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export function createLiveKyrinAdapter(): KyrinGatewayAdapter {
  let cachedConfig: GatewayPublicConfig | null = null;
  let inFlightConfigPromise: Promise<GatewayPublicConfig> | null = null;
  const publicClients = new Map<string, PublicClient>();

  async function fetchGatewayConfig(
    strict: boolean,
  ): Promise<GatewayPublicConfig> {
    if (cachedConfig) return cachedConfig;

    if (!inFlightConfigPromise) {
      inFlightConfigPromise = (async () => {
        const res = await fetch("/api/config", {
          method: "GET",
          headers: { Accept: "application/json" },
          cache: "no-store",
        });
        const body = await readJsonSafe<GatewayPublicConfig & { error?: string }>(
          res,
        );
        if (!res.ok || !body || !body.contracts?.cardVault) {
          throw new Error(
            extractErrorMessage(
              body,
              "Kyrin Gateway is not configured yet — populate .env.",
            ),
          );
        }
        const normalized: GatewayPublicConfig = {
          chainId: Number(body.chainId),
          rpcUrl: body.rpcUrl,
          explorerUrl: body.explorerUrl ?? null,
          contracts: {
            tUSD8: getAddress(body.contracts.tUSD8),
            cardVault: getAddress(body.contracts.cardVault),
            merchantRegistry: getAddress(body.contracts.merchantRegistry),
            ecdsaVerifier: body.contracts.ecdsaVerifier
              ? getAddress(body.contracts.ecdsaVerifier)
              : null,
          },
          feeBps: Number(body.feeBps),
          maxFeeBps: Number(body.maxFeeBps),
        };
        cachedConfig = normalized;
        return normalized;
      })().finally(() => {
        inFlightConfigPromise = null;
      });
    }

    try {
      return await inFlightConfigPromise;
    } catch (err) {
      if (strict) throw err;
      return readFallbackEnvConfig();
    }
  }

  function getClient(cfg: GatewayPublicConfig): PublicClient {
    const key = `${cfg.chainId}:${cfg.rpcUrl}`;
    const existing = publicClients.get(key);
    if (existing) return existing;

    const baseChain = getChainById(cfg.chainId);
    const chain = {
      ...baseChain,
      id: cfg.chainId,
      rpcUrls: { default: { http: [cfg.rpcUrl] } },
    };

    const client = createPublicClient({
      chain,
      transport: http(cfg.rpcUrl, { timeout: 15_000, retryCount: 2 }),
      cacheTime: 0,
    });
    publicClients.set(key, client);
    return client;
  }

  async function getChainNowSeconds(client: PublicClient): Promise<bigint> {
    const wallSec = BigInt(Math.floor(Date.now() / 1000));
    try {
      const block = await client.getBlock({ blockTag: "latest" });
      return block.timestamp > wallSec ? block.timestamp : wallSec;
    } catch {
      return wallSec;
    }
  }

  async function readTokenEip712Meta(
    client: PublicClient,
    tokenAddress: Address,
  ): Promise<{ name: string; version: string }> {
    const [nameRes, versionRes] = await Promise.allSettled([
      client.readContract({
        address: tokenAddress,
        abi: tusd8Abi,
        functionName: "name",
      }),
      client.readContract({
        address: tokenAddress,
        abi: tusd8Abi,
        functionName: "version",
      }),
    ]);

    return {
      name:
        nameRes.status === "fulfilled" &&
        typeof nameRes.value === "string" &&
        nameRes.value
          ? nameRes.value
          : "tUSD8",
      version:
        versionRes.status === "fulfilled" &&
        typeof versionRes.value === "string" &&
        versionRes.value
          ? versionRes.value
          : "2",
    };
  }

  async function requireAuthContext(): Promise<{
    owner: Address;
    token: string;
    cfg: GatewayPublicConfig;
    client: PublicClient;
  }> {
    const bridge = getPrivyBridgeState();
    const owner = getActiveWalletAddress();
    if (!bridge.authenticated || !owner) {
      throw new Error("Sign in with Privy before performing this action.");
    }

    const token = await getPrivyAccessToken();
    if (!token) {
      throw new Error("Privy access token expired — please sign in again.");
    }

    const cfg = await fetchGatewayConfig(true);
    if (
      cfg.contracts.cardVault === zeroAddress ||
      cfg.contracts.merchantRegistry === zeroAddress
    ) {
      throw new Error(
        "Kyrin contracts are not configured on this Gateway yet.",
      );
    }

    return {
      owner: getAddress(owner),
      token,
      cfg,
      client: getClient(cfg),
    };
  }

  async function authFetch(
    path: string,
    opts: {
      method?: string;
      body?: unknown;
      token?: string;
      owner?: Address | null;
      headers?: Record<string, string>;
    } = {},
  ): Promise<Response> {
    const token = opts.token ?? (await getPrivyAccessToken());
    if (!token) {
      throw new Error("Authentication required — missing Privy access token.");
    }
    const owner = opts.owner !== undefined ? opts.owner : getActiveWalletAddress();

    const headers: Record<string, string> = {
      Accept: "application/json",
      Authorization: `Bearer ${token}`,
      ...(owner ? { "x-kyrin-owner": owner } : {}),
      ...(opts.body !== undefined ? { "Content-Type": "application/json" } : {}),
      ...(opts.headers ?? {}),
    };

    let url = path;
    if (
      owner &&
      (opts.method === undefined || opts.method.toUpperCase() === "GET") &&
      !path.includes("owner=")
    ) {
      url += `${path.includes("?") ? "&" : "?"}owner=${encodeURIComponent(owner)}`;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 100_000);
    try {
      return await fetch(url, {
        method: opts.method ?? (opts.body !== undefined ? "POST" : "GET"),
        headers,
        body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
        cache: "no-store",
        signal: controller.signal,
      });
    } catch (err) {
      if (controller.signal.aborted) {
        throw new Error(
          "The request timed out after 100s. The testnet may still confirm it; refresh and check before retrying.",
        );
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  type ProgressStage =
    | "preparing"
    | "signing"
    | "broadcasting"
    | "confirming"
    | "confirmed"
    | "error";

  function emitProgress(detail: {
    action: string;
    stage: ProgressStage;
    message: string;
    txHash?: string;
    explorerUrl?: string;
  }): void {
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("kyrin:tx-progress", { detail }));
    }
  }

  async function pollRelayTxStatus<
    T extends {
      status?: string;
      reason?: string;
      error?: string;
      txHash?: string;
      explorerUrl?: string;
    },
  >(params: {
    action: string;
    txHash: Hex;
    owner: Address;
    token: string;
    explorerUrl?: string;
    extraQuery?: Record<string, string>;
    confirmingMessage?: string;
    confirmedMessage?: string;
    revertFallback?: string;
  }): Promise<T> {
    emitProgress({
      action: params.action,
      stage: "confirming",
      message:
        params.confirmingMessage ??
        "Broadcasted! Polling QDay Aevum for block confirmation...",
      txHash: params.txHash,
      explorerUrl: params.explorerUrl,
    });

    const deadlineMs = Date.now() + 15 * 60_000;
    while (Date.now() < deadlineMs) {
      await new Promise((r) => setTimeout(r, 2_000));
      const q = new URLSearchParams({
        txHash: params.txHash,
        owner: params.owner,
        ...(params.extraQuery ?? {}),
      });
      const stRes = await authFetch(`/api/relay/status?${q.toString()}`, {
        token: params.token,
        owner: params.owner,
      }).catch(() => null);
      const st = stRes ? await readJsonSafe<T>(stRes) : null;
      if (st?.status === "SUCCESS") {
        emitProgress({
          action: params.action,
          stage: "confirmed",
          message: params.confirmedMessage ?? "Confirmed on QDay Aevum!",
          txHash: params.txHash,
          explorerUrl: st.explorerUrl ?? params.explorerUrl,
        });
        return st;
      }
      if (st?.status === "REVERTED") {
        const msg =
          st.reason ?? params.revertFallback ?? "Transaction reverted on-chain.";
        emitProgress({
          action: params.action,
          stage: "error",
          message: msg,
          txHash: params.txHash,
          explorerUrl: st.explorerUrl ?? params.explorerUrl,
        });
        throw new Error(msg);
      }
    }

    const timeoutMsg = `Transaction ${params.txHash} is still pending on Aevum. It remains tracked in Postgres and will finish syncing automatically once mined.`;
    emitProgress({
      action: params.action,
      stage: "error",
      message: timeoutMsg,
      txHash: params.txHash,
      explorerUrl: params.explorerUrl,
    });
    throw new Error(timeoutMsg);
  }

  async function signCardSpendIntent(params: {
    cardId: string;
    owner: Address;
    onChainSigner: Address;
    typedData: TypedDataInput;
    chainId: number;
    agentPrivateKey?: string;
  }): Promise<Hex> {
    const rawOverride = params.agentPrivateKey?.trim();
    if (rawOverride) {
      const normalizedKey = (
        rawOverride.startsWith("0x") ? rawOverride : `0x${rawOverride}`
      ) as Hex;
      if (!/^0x[a-fA-F0-9]{64}$/.test(normalizedKey)) {
        throw new Error(
          "Invalid KYRIN_AGENT_KEY format — expected a 64-character hex private key.",
        );
      }
      const account = privateKeyToAccount(normalizedKey);
      if (
        params.onChainSigner !== zeroAddress &&
        account.address.toLowerCase() !== params.onChainSigner.toLowerCase()
      ) {
        throw new Error(
          `Entered KYRIN_AGENT_KEY signs for ${account.address}, but this card's on-chain signer is ${params.onChainSigner}.`,
        );
      }
      cacheSessionAgentKey(params.cardId, normalizedKey);
      return account.signTypedData(
        params.typedData as Parameters<typeof account.signTypedData>[0],
      );
    }

    const sessionKey = getSessionAgentKey(params.cardId);
    if (sessionKey) {
      const account = privateKeyToAccount(sessionKey);
      if (
        params.onChainSigner === zeroAddress ||
        account.address.toLowerCase() === params.onChainSigner.toLowerCase()
      ) {
        return account.signTypedData(
          params.typedData as Parameters<typeof account.signTypedData>[0],
        );
      }
    }

    if (
      params.onChainSigner === zeroAddress ||
      params.onChainSigner.toLowerCase() === params.owner.toLowerCase()
    ) {
      return signTypedDataWithActiveWallet(params.typedData, params.chainId);
    }

    throw new Error(
      `Card signer ${params.onChainSigner} is not in this browser tab's memory. Paste its KYRIN_AGENT_KEY above to sign here, or issue a card with your Privy wallet.`,
    );
  }

  async function fetchLiveSnapshot(forceSync = false): Promise<KyrinAppSnapshot> {
    await waitForPrivyReady(3000);
    const bridge = getPrivyBridgeState();
    const activeOwner = getActiveWalletAddress();

    if (!bridge.authenticated || !activeOwner) {
      const cfg = await fetchGatewayConfig(false);
      return buildEmptySnapshot(cfg);
    }

    const token = await getPrivyAccessToken();
    if (!token) {
      const cfg = await fetchGatewayConfig(false);
      return buildEmptySnapshot(cfg);
    }

    const endpoint = forceSync ? "/api/snapshot?sync=1" : "/api/snapshot";
    const res = await authFetch(endpoint, {
      token,
      owner: activeOwner,
    });
    if (res.ok) {
      return (await res.json()) as KyrinAppSnapshot;
    }
    if (res.status === 401) {
      const cfg = await fetchGatewayConfig(false);
      return buildEmptySnapshot(cfg);
    }
    const errBody = await readJsonSafe(res);
    throw new Error(
      extractErrorMessage(errBody, `Failed to load Gateway snapshot (${res.status}).`),
    );
  }

  function chargeFromPaymentRequired(
    pr: PaymentRequiredPayload,
    fallbackDesc: string,
  ): Charge {
    return {
      chargeId: pr.chargeId,
      merchantHandle: pr.merchantHandle ?? "datafeed",
      merchantPayoutAddress: pr.quote.payoutAddress,
      description: pr.description ?? fallbackDesc,
      subtotalBaseUnits: pr.subtotal,
      platformFeeBaseUnits: pr.platformFee,
      feeBps: pr.feeBps,
      totalBaseUnits: pr.total,
      status: "OPEN",
      expiresAt:
        pr.expiresAt ??
        new Date(Number(pr.quote.expiresAt) * 1000).toISOString(),
      settledAt: null,
      txHash: null,
      cardId: null,
      cardType: null,
      cardLabel: null,
      createdAt: new Date().toISOString(),
    };
  }

  async function settleChargeInternal(
    input: SettleChargeRequest & {
      agentPrivateKey?: string;
      progressAction?: string;
    },
  ): Promise<SettleChargeResult> {
    const progressAction = input.progressAction ?? "settleCharge";
    emitProgress({
      action: progressAction,
      stage: "preparing",
      message: "Reading charge quote and CardVault state...",
    });

    const { owner, token, cfg, client } = await requireAuthContext();

    const chargeRes = await fetch(
      `/api/v1/charges/${encodeURIComponent(input.chargeId)}`,
      {
        method: "GET",
        headers: { Accept: "application/json" },
        cache: "no-store",
      },
    );
    const chargeBody = await readJsonSafe<{
      charge: Charge;
      quote: ChargeQuoteJson;
      merchantSignature: Hex;
      cardVaultAddress?: Address;
      error?: string;
    }>(chargeRes);

    if (!chargeRes.ok || !chargeBody?.quote || !chargeBody?.merchantSignature) {
      throw new Error(
        extractErrorMessage(chargeBody, "Charge could not be loaded."),
      );
    }

    const cardIdHex = input.cardId.trim().toLowerCase() as Hex;
    const cardVaultAddress = chargeBody.cardVaultAddress
      ? getAddress(chargeBody.cardVaultAddress)
      : cfg.contracts.cardVault;

    const [onChainCard, nowSec] = await Promise.all([
      client.readContract({
        address: cardVaultAddress,
        abi: cardVaultAbi,
        functionName: "getCard",
        args: [cardIdHex],
      }),
      getChainNowSeconds(client),
    ]);

    const deadline = nowSec + 3600n;
    const intentTyped = buildCardSpendIntentTypedData({
      chainId: cfg.chainId,
      cardVault: cardVaultAddress,
      cardId: cardIdHex,
      chargeId: input.chargeId as Hex,
      amount: BigInt(chargeBody.quote.amount),
      maxFee: BigInt(input.maxFeeBaseUnits),
      deadline,
      nonce: onChainCard.spendNonce,
    });

    emitProgress({
      action: progressAction,
      stage: "signing",
      message: "Sign EIP-712 CardSpendIntent...",
    });

    const cardSignature = await signCardSpendIntent({
      cardId: cardIdHex,
      owner,
      onChainSigner: onChainCard.signer,
      typedData: intentTyped,
      chainId: cfg.chainId,
      agentPrivateKey: input.agentPrivateKey,
    });

    emitProgress({
      action: progressAction,
      stage: "broadcasting",
      message: "Simulating CardVault guardrails & broadcasting...",
    });

    const settleRes = await authFetch("/api/relay/settle", {
      method: "POST",
      token,
      owner,
      body: {
        chainId: cfg.chainId,
        chargeId: input.chargeId,
        intent: {
          cardId: cardIdHex,
          chargeId: input.chargeId,
          amount: chargeBody.quote.amount,
          maxFee: input.maxFeeBaseUnits,
          deadline: deadline.toString(),
          nonce: onChainCard.spendNonce.toString(),
        },
        cardSignature,
        quote: chargeBody.quote,
        merchantSignature: chargeBody.merchantSignature,
      },
    });

    const settleBody = await readJsonSafe<{
      ok?: boolean;
      status?: string;
      txHash?: Hex;
      explorerUrl?: string;
      charge?: Charge;
      card?: VirtualCard;
      treasury?: TreasurySummary;
      entry?: MoneyFlowEntry;
      webhook?: WebhookDelivery;
      errorCode?: GuardrailErrorCode;
      reasonHuman?: string;
      declinedEntry?: MoneyFlowEntry;
      error?: string;
    }>(settleRes);

    if (
      (settleRes.status === 402 || settleRes.status === 403) &&
      settleBody?.ok === false &&
      settleBody.declinedEntry
    ) {
      emitProgress({
        action: progressAction,
        stage: "error",
        message:
          settleBody.reasonHuman ?? "Payment declined by CardVault guardrails.",
      });
      return {
        ok: false,
        errorCode: (settleBody.errorCode ?? "TransactionFailed") as GuardrailErrorCode,
        reasonHuman:
          settleBody.reasonHuman ?? "Payment declined by CardVault guardrails.",
        declinedEntry: settleBody.declinedEntry,
      };
    }

    if (!settleRes.ok || !settleBody?.ok) {
      throw new Error(
        extractErrorMessage(settleBody, "Failed to settle charge."),
      );
    }

    if (settleBody.status === "PENDING" && settleBody.txHash) {
      const st = await pollRelayTxStatus<{
        status?: string;
        reason?: string;
        error?: string;
        txHash?: string;
        explorerUrl?: string;
        charge?: Charge;
        card?: VirtualCard;
        treasury?: TreasurySummary;
        entry?: MoneyFlowEntry;
        webhook?: WebhookDelivery;
      }>({
        action: progressAction,
        txHash: settleBody.txHash,
        owner,
        token,
        explorerUrl: settleBody.explorerUrl,
        confirmedMessage: "Charge settled on QDay Aevum!",
        revertFallback: "Settlement transaction reverted on-chain.",
      });

      if (!st.charge || !st.card || !st.treasury || !st.entry) {
        throw new Error("Confirmed settlement returned incomplete state.");
      }

      return {
        ok: true,
        charge: st.charge,
        card: st.card,
        treasury: st.treasury,
        entry: st.entry,
        ...(st.webhook ? { webhook: st.webhook } : {}),
      };
    }

    if (
      !settleBody.charge ||
      !settleBody.card ||
      !settleBody.treasury ||
      !settleBody.entry
    ) {
      throw new Error(
        extractErrorMessage(settleBody, "Failed to settle charge."),
      );
    }

    emitProgress({
      action: progressAction,
      stage: "confirmed",
      message: "Charge settled on-chain!",
      txHash: settleBody.txHash,
      explorerUrl: settleBody.explorerUrl,
    });

    return {
      ok: true,
      charge: settleBody.charge,
      card: settleBody.card,
      treasury: settleBody.treasury,
      entry: settleBody.entry,
      ...(settleBody.webhook ? { webhook: settleBody.webhook } : {}),
    };
  }

  return {
    async loadSnapshot() {
      return fetchLiveSnapshot(false);
    },

    async signIn() {
      return triggerLoginAndWait();
    },

    async signOut() {
      await triggerLogout();
    },

    async depositTreasury(amountBaseUnits) {
      emitProgress({
        action: "deposit",
        stage: "preparing",
        message: "Preparing EIP-3009 authorization...",
      });
      const { owner, token, cfg, client } = await requireAuthContext();
      const amount = BigInt(amountBaseUnits);
      if (amount <= 0n) {
        throw new Error("Deposit amount must be greater than zero.");
      }

      const [{ name, version }, nowSec] = await Promise.all([
        readTokenEip712Meta(client, cfg.contracts.tUSD8),
        getChainNowSeconds(client),
      ]);

      const validAfter = 0n;
      const validBefore = nowSec + 3600n;
      const salt = randomBytes32Hex();

      const typedData = buildDepositWithAuthorizationTypedData({
        chainId: cfg.chainId,
        token: cfg.contracts.tUSD8,
        cardVault: cfg.contracts.cardVault,
        owner,
        amount,
        validAfter,
        validBefore,
        salt,
        tokenName: name,
        tokenVersion: version,
      });

      emitProgress({
        action: "deposit",
        stage: "signing",
        message: "Sign EIP-3009 authorization in your wallet...",
      });
      const signature = await signTypedDataWithActiveWallet(
        typedData,
        cfg.chainId,
      );

      emitProgress({
        action: "deposit",
        stage: "broadcasting",
        message: "Broadcasting gasless deposit via Kyrin Relayer...",
      });
      const res = await authFetch("/api/relay/deposit", {
        method: "POST",
        token,
        owner,
        body: {
          mode: "EIP3009",
          chainId: cfg.chainId,
          token: cfg.contracts.tUSD8,
          owner,
          amount: amount.toString(),
          validAfter: validAfter.toString(),
          validBefore: validBefore.toString(),
          salt,
          signature,
        },
      });

      const body = await readJsonSafe<{
        status?: string;
        txHash?: Hex;
        explorerUrl?: string;
        treasury?: TreasurySummary;
        entry?: MoneyFlowEntry;
        error?: string;
      }>(res);

      if (!res.ok) {
        throw new Error(
          extractErrorMessage(body, "Gasless treasury deposit failed."),
        );
      }

      if (body?.status === "PENDING" && body.txHash) {
        const st = await pollRelayTxStatus<{
          status?: string;
          reason?: string;
          error?: string;
          txHash?: string;
          explorerUrl?: string;
          treasury?: TreasurySummary;
          entry?: MoneyFlowEntry;
        }>({
          action: "deposit",
          txHash: body.txHash,
          owner,
          token,
          explorerUrl: body.explorerUrl,
          confirmedMessage: "Treasury deposit confirmed on QDay Aevum!",
          revertFallback: "Treasury deposit reverted on-chain.",
        });
        if (!st.treasury || !st.entry) {
          throw new Error("Confirmed deposit returned incomplete state.");
        }
        return { treasury: st.treasury, entry: st.entry };
      }

      if (!body?.treasury || !body?.entry) {
        throw new Error(
          extractErrorMessage(body, "Gasless treasury deposit failed."),
        );
      }

      return { treasury: body.treasury, entry: body.entry };
    },

    async withdrawTreasury(amountBaseUnits, toAddress) {
      emitProgress({
        action: "withdraw",
        stage: "preparing",
        message: "Preparing withdrawal authorization...",
      });
      const { owner, token, cfg, client } = await requireAuthContext();
      const amount = BigInt(amountBaseUnits);
      if (amount <= 0n) {
        throw new Error("Withdrawal amount must be greater than zero.");
      }
      const to = getAddress(toAddress.trim());

      const [nonce, nowSec] = await Promise.all([
        client.readContract({
          address: cfg.contracts.cardVault,
          abi: cardVaultAbi,
          functionName: "nonces",
          args: [owner],
        }),
        getChainNowSeconds(client),
      ]);

      const deadline = nowSec + 3600n;
      const typedData = buildWithdrawTreasuryTypedData({
        chainId: cfg.chainId,
        cardVault: cfg.contracts.cardVault,
        owner,
        token: cfg.contracts.tUSD8,
        to,
        amount,
        nonce,
        deadline,
      });

      emitProgress({
        action: "withdraw",
        stage: "signing",
        message: "Sign WithdrawTreasuryMeta in your wallet...",
      });
      const signature = await signTypedDataWithActiveWallet(
        typedData,
        cfg.chainId,
      );

      emitProgress({
        action: "withdraw",
        stage: "broadcasting",
        message: "Broadcasting withdrawal via Kyrin Relayer...",
      });
      const res = await authFetch("/api/relay/card", {
        method: "POST",
        token,
        owner,
        body: {
          action: "WITHDRAW_TREASURY",
          chainId: cfg.chainId,
          owner,
          token: cfg.contracts.tUSD8,
          to,
          amount: amount.toString(),
          deadline: deadline.toString(),
          signature,
        },
      });

      const body = await readJsonSafe<{
        status?: string;
        txHash?: Hex;
        explorerUrl?: string;
        treasury?: TreasurySummary;
        entry?: MoneyFlowEntry;
        error?: string;
      }>(res);

      if (!res.ok) {
        throw new Error(
          extractErrorMessage(body, "Treasury withdrawal failed."),
        );
      }

      if (body?.status === "PENDING" && body.txHash) {
        const st = await pollRelayTxStatus<{
          status?: string;
          reason?: string;
          error?: string;
          txHash?: string;
          explorerUrl?: string;
          treasury?: TreasurySummary;
          entry?: MoneyFlowEntry;
        }>({
          action: "withdraw",
          txHash: body.txHash,
          owner,
          token,
          explorerUrl: body.explorerUrl,
          confirmedMessage: "Treasury withdrawal confirmed on QDay Aevum!",
          revertFallback: "Treasury withdrawal reverted on-chain.",
        });
        if (!st.treasury || !st.entry) {
          throw new Error("Confirmed withdrawal returned incomplete state.");
        }
        return { treasury: st.treasury, entry: st.entry };
      }

      if (!body?.treasury || !body?.entry) {
        throw new Error(
          extractErrorMessage(body, "Treasury withdrawal failed."),
        );
      }

      return { treasury: body.treasury, entry: body.entry };
    },

    async issueCard(input: IssueCardRequest) {
      emitProgress({
        action: "issueCard",
        stage: "preparing",
        message: "Preparing card issuance meta-transaction...",
      });
      const { owner, token, cfg, client } = await requireAuthContext();
      const signer = getAddress(input.signerAddress.trim());

      const allowlistHandles = input.allowlistEnabled
        ? input.merchantAllowlist
            .map((h) => h.trim())
            .filter(Boolean)
            .map((h) => normalizeHandle(h))
        : [];
      const initialAllowlist = allowlistHandles.map((h) => computeHandleHash(h));

      const expiresAtSec = input.expiresAt
        ? BigInt(Math.floor(Date.parse(input.expiresAt) / 1000))
        : 0n;

      const [nonce, nowSec] = await Promise.all([
        client.readContract({
          address: cfg.contracts.cardVault,
          abi: cardVaultAbi,
          functionName: "nonces",
          args: [owner],
        }),
        getChainNowSeconds(client),
      ]);

      const deadline = nowSec + 3600n;
      const typedData = buildIssueCardTypedData({
        chainId: cfg.chainId,
        cardVault: cfg.contracts.cardVault,
        owner,
        signer,
        token: cfg.contracts.tUSD8,
        cardType: input.cardType,
        maxPerTx: BigInt(input.maxPerTxBaseUnits),
        dailyLimit: BigInt(input.dailyLimitBaseUnits),
        totalLimit: BigInt(input.totalLimitBaseUnits),
        expiresAt: expiresAtSec,
        allowlistEnabled: input.allowlistEnabled,
        initialAllowlist,
        nonce,
        deadline,
      });

      emitProgress({
        action: "issueCard",
        stage: "signing",
        message: "Sign IssueCardMeta (EIP-712) in your wallet...",
      });
      const signature = await signTypedDataWithActiveWallet(
        typedData,
        cfg.chainId,
      );

      emitProgress({
        action: "issueCard",
        stage: "broadcasting",
        message: "Broadcasting IssueCard tx via Kyrin Relayer...",
      });
      const res = await authFetch("/api/relay/card", {
        method: "POST",
        token,
        owner,
        body: {
          action: "ISSUE_CARD",
          chainId: cfg.chainId,
          owner,
          deadline: deadline.toString(),
          signature,
          params: {
            signer,
            token: cfg.contracts.tUSD8,
            cardType: input.cardType,
            maxPerTx: input.maxPerTxBaseUnits,
            dailyLimit: input.dailyLimitBaseUnits,
            totalLimit: input.totalLimitBaseUnits,
            expiresAt: expiresAtSec.toString(),
            allowlistEnabled: input.allowlistEnabled,
            initialAllowlist,
            label: input.label.trim(),
            allowlistHandles,
          },
        },
      });

      const body = await readJsonSafe<{
        status?: string;
        txHash?: Hex;
        explorerUrl?: string;
        card?: VirtualCard;
        error?: string;
      }>(res);

      if (!res.ok) {
        throw new Error(extractErrorMessage(body, "Failed to issue card."));
      }

      if (body?.status === "PENDING" && body.txHash) {
        const st = await pollRelayTxStatus<{
          status?: string;
          reason?: string;
          error?: string;
          txHash?: string;
          explorerUrl?: string;
          card?: VirtualCard;
        }>({
          action: "issueCard",
          txHash: body.txHash,
          owner,
          token,
          explorerUrl: body.explorerUrl,
          confirmedMessage: "Virtual card issued on QDay Aevum!",
          revertFallback: "Card issuance reverted on-chain.",
        });
        if (!st.card) {
          throw new Error("Confirmed card issuance returned no card record.");
        }
        return { card: st.card };
      }

      if (!body?.card) {
        throw new Error(extractErrorMessage(body, "Failed to issue card."));
      }

      emitProgress({
        action: "issueCard",
        stage: "confirmed",
        message: "Virtual card issued on QDay Aevum!",
        txHash: body.txHash,
        explorerUrl: body.explorerUrl,
      });

      return { card: body.card };
    },

    async setCardFrozen(cardId, frozen) {
      const actionKey = `freeze:${cardId}`;
      emitProgress({
        action: actionKey,
        stage: "preparing",
        message: frozen ? "Preparing card freeze..." : "Preparing card unfreeze...",
      });
      const { owner, token, cfg, client } = await requireAuthContext();
      const cardIdHex = cardId.trim().toLowerCase() as Hex;

      const [nonce, nowSec] = await Promise.all([
        client.readContract({
          address: cfg.contracts.cardVault,
          abi: cardVaultAbi,
          functionName: "nonces",
          args: [owner],
        }),
        getChainNowSeconds(client),
      ]);

      const deadline = nowSec + 3600n;
      const typedData = buildSetCardFrozenTypedData({
        chainId: cfg.chainId,
        cardVault: cfg.contracts.cardVault,
        owner,
        cardId: cardIdHex,
        frozen,
        nonce,
        deadline,
      });

      emitProgress({
        action: actionKey,
        stage: "signing",
        message: "Sign SetCardFrozenMeta in your wallet...",
      });
      const signature = await signTypedDataWithActiveWallet(
        typedData,
        cfg.chainId,
      );

      emitProgress({
        action: actionKey,
        stage: "broadcasting",
        message: "Broadcasting card state update...",
      });
      const res = await authFetch("/api/relay/card", {
        method: "POST",
        token,
        owner,
        body: {
          action: "SET_FROZEN",
          chainId: cfg.chainId,
          owner,
          cardId: cardIdHex,
          frozen,
          deadline: deadline.toString(),
          signature,
        },
      });

      const body = await readJsonSafe<{
        status?: string;
        txHash?: Hex;
        explorerUrl?: string;
        card?: VirtualCard;
        error?: string;
      }>(res);

      if (!res.ok) {
        throw new Error(
          extractErrorMessage(body, "Failed to update card freeze state."),
        );
      }

      if (body?.status === "PENDING" && body.txHash) {
        const st = await pollRelayTxStatus<{
          status?: string;
          reason?: string;
          error?: string;
          txHash?: string;
          explorerUrl?: string;
          card?: VirtualCard;
        }>({
          action: actionKey,
          txHash: body.txHash,
          owner,
          token,
          explorerUrl: body.explorerUrl,
          confirmedMessage: frozen ? "Card frozen on-chain!" : "Card unfrozen on-chain!",
        });
        if (!st.card) {
          throw new Error("Card status update confirmed without card payload.");
        }
        return { card: st.card };
      }

      if (!body?.card) {
        throw new Error(
          extractErrorMessage(body, "Failed to update card freeze state."),
        );
      }

      return { card: body.card };
    },

    async revokeCard(cardId) {
      const actionKey = `revoke:${cardId}`;
      emitProgress({
        action: actionKey,
        stage: "preparing",
        message: "Preparing permanent card revocation...",
      });
      const { owner, token, cfg, client } = await requireAuthContext();
      const cardIdHex = cardId.trim().toLowerCase() as Hex;

      const [nonce, nowSec] = await Promise.all([
        client.readContract({
          address: cfg.contracts.cardVault,
          abi: cardVaultAbi,
          functionName: "nonces",
          args: [owner],
        }),
        getChainNowSeconds(client),
      ]);

      const deadline = nowSec + 3600n;
      const typedData = buildRevokeCardTypedData({
        chainId: cfg.chainId,
        cardVault: cfg.contracts.cardVault,
        owner,
        cardId: cardIdHex,
        nonce,
        deadline,
      });

      emitProgress({
        action: actionKey,
        stage: "signing",
        message: "Sign RevokeCardMeta in your wallet...",
      });
      const signature = await signTypedDataWithActiveWallet(
        typedData,
        cfg.chainId,
      );

      emitProgress({
        action: actionKey,
        stage: "broadcasting",
        message: "Broadcasting card revocation...",
      });
      const res = await authFetch("/api/relay/card", {
        method: "POST",
        token,
        owner,
        body: {
          action: "REVOKE_CARD",
          chainId: cfg.chainId,
          owner,
          cardId: cardIdHex,
          deadline: deadline.toString(),
          signature,
        },
      });

      const body = await readJsonSafe<{
        status?: string;
        txHash?: Hex;
        explorerUrl?: string;
        card?: VirtualCard;
        error?: string;
      }>(res);

      if (!res.ok) {
        throw new Error(extractErrorMessage(body, "Failed to revoke card."));
      }

      if (body?.status === "PENDING" && body.txHash) {
        const st = await pollRelayTxStatus<{
          status?: string;
          reason?: string;
          error?: string;
          txHash?: string;
          explorerUrl?: string;
          card?: VirtualCard;
        }>({
          action: actionKey,
          txHash: body.txHash,
          owner,
          token,
          explorerUrl: body.explorerUrl,
          confirmedMessage: "Card permanently revoked on-chain!",
        });
        if (!st.card) {
          throw new Error("Card revocation confirmed without card payload.");
        }
        return { card: st.card };
      }

      if (!body?.card) {
        throw new Error(extractErrorMessage(body, "Failed to revoke card."));
      }

      return { card: body.card };
    },

    async registerMerchant(input: RegisterMerchantRequest) {
      emitProgress({
        action: "registerMerchant",
        stage: "preparing",
        message: "Preparing merchant registration...",
      });

      const { owner, token, cfg, client } = await requireAuthContext();
      const normalized = normalizeHandle(input.handle);
      const payoutAddress = getAddress(input.payoutAddress.trim());

      const prepRes = await authFetch("/api/merchant/prepare", {
        method: "POST",
        token,
        owner,
        body: {
          chainId: cfg.chainId,
          ownerAddress: owner,
          handle: normalized,
        },
      });

      const prepBody = await readJsonSafe<{
        quoteSignerAddress?: Address;
        handleHash?: Hex;
        normalizedHandle?: string;
        nonce?: string;
        sealedQuoteKey?: string;
        error?: string;
      }>(prepRes);

      if (
        !prepRes.ok ||
        !prepBody?.quoteSignerAddress ||
        !prepBody?.handleHash ||
        !prepBody?.sealedQuoteKey
      ) {
        emitProgress({
          action: "registerMerchant",
          stage: "error",
          message: "Failed to prepare merchant registration.",
        });
        throw new Error(
          extractErrorMessage(prepBody, "Failed to prepare merchant registration."),
        );
      }

      const nowSec = await getChainNowSeconds(client);
      const deadline = nowSec + 3600n;
      const quoteSigner = getAddress(prepBody.quoteSignerAddress);

      const typedData = buildRegisterMerchantTypedData({
        chainId: cfg.chainId,
        merchantRegistry: cfg.contracts.merchantRegistry,
        owner,
        handleHash: prepBody.handleHash,
        payoutAddress,
        quoteSigner,
        preferredToken: cfg.contracts.tUSD8,
        nonce: BigInt(prepBody.nonce ?? "0"),
        deadline,
      });

      emitProgress({
        action: "registerMerchant",
        stage: "signing",
        message: "Sign RegisterMerchantMeta (EIP-712) in your wallet...",
      });

      const signature = await signTypedDataWithActiveWallet(
        typedData,
        cfg.chainId,
      );

      emitProgress({
        action: "registerMerchant",
        stage: "broadcasting",
        message: "Broadcasting gasless meta-tx via Kyrin Relayer...",
      });

      const relayRes = await authFetch("/api/relay/merchant", {
        method: "POST",
        token,
        owner,
        body: {
          action: "REGISTER",
          chainId: cfg.chainId,
          owner,
          handle: prepBody.normalizedHandle ?? normalized,
          payoutAddress,
          quoteSigner,
          preferredToken: cfg.contracts.tUSD8,
          deadline: deadline.toString(),
          signature,
          sealedQuoteKey: prepBody.sealedQuoteKey,
          webhookUrl: input.webhookUrl.trim(),
        },
      });

      const relayBody = await readJsonSafe<{
        merchant?: MerchantProfile;
        status?: string;
        txHash?: Hex;
        explorerUrl?: string;
        handleHash?: Hex;
        error?: string;
      }>(relayRes);

      if (!relayRes.ok || !relayBody?.merchant) {
        emitProgress({
          action: "registerMerchant",
          stage: "error",
          message: "Merchant registration failed.",
        });
        throw new Error(
          extractErrorMessage(relayBody, "Merchant registration failed."),
        );
      }

      if (relayBody.status !== "PENDING" || !relayBody.txHash) {
        emitProgress({
          action: "registerMerchant",
          stage: "confirmed",
          message: "Merchant registered on-chain!",
          txHash: relayBody.txHash,
          explorerUrl: relayBody.explorerUrl,
        });
        return { merchant: relayBody.merchant };
      }

      const st = await pollRelayTxStatus<{
        status?: string;
        merchant?: MerchantProfile | null;
        reason?: string;
        error?: string;
        explorerUrl?: string;
      }>({
        action: "registerMerchant",
        txHash: relayBody.txHash,
        owner,
        token,
        explorerUrl: relayBody.explorerUrl,
        extraQuery: {
          handleHash: relayBody.handleHash ?? prepBody.handleHash,
        },
        confirmedMessage: "Confirmed on QDay Aevum!",
        revertFallback: "Merchant registration reverted on-chain.",
      });
      return { merchant: st.merchant ?? relayBody.merchant };
    },

    async updateWebhook(webhookUrl) {
      const { owner, token } = await requireAuthContext();
      const res = await authFetch("/api/merchant/profile", {
        method: "PATCH",
        token,
        owner,
        body: { webhookUrl: webhookUrl.trim() },
      });

      const body = await readJsonSafe<{
        merchant?: MerchantProfile;
        error?: string;
      }>(res);

      if (!res.ok || !body?.merchant) {
        throw new Error(
          extractErrorMessage(body, "Failed to update webhook URL."),
        );
      }

      return { merchant: body.merchant };
    },

    async createApiKey(label) {
      const { owner, token } = await requireAuthContext();
      const res = await authFetch("/api/merchant/keys", {
        method: "POST",
        token,
        owner,
        body: { label: label.trim() },
      });

      const body = await readJsonSafe<{
        record?: ApiKeyRecord;
        rawSecretOnce?: string;
        error?: string;
      }>(res);

      if (!res.ok || !body?.record || !body?.rawSecretOnce) {
        throw new Error(extractErrorMessage(body, "Failed to create API key."));
      }

      return { record: body.record, rawSecretOnce: body.rawSecretOnce };
    },

    async revokeApiKey(keyId) {
      const { owner, token } = await requireAuthContext();
      const res = await authFetch(
        `/api/merchant/keys/${encodeURIComponent(keyId)}`,
        {
          method: "DELETE",
          token,
          owner,
        },
      );

      const body = await readJsonSafe<{
        record?: ApiKeyRecord;
        error?: string;
      }>(res);

      if (!res.ok || !body?.record) {
        throw new Error(extractErrorMessage(body, "Failed to revoke API key."));
      }

      return { record: body.record };
    },

    async createCharge(input: CreateChargeRequest) {
      const { owner, token, cfg } = await requireAuthContext();
      const res = await authFetch("/api/v1/charges", {
        method: "POST",
        token,
        owner,
        body: {
          chainId: cfg.chainId,
          amountBaseUnits: input.amountBaseUnits,
          description: input.description.trim(),
          expiresInMinutes: input.expiresInMinutes,
        },
      });

      const body = await readJsonSafe<{ charge?: Charge; error?: string }>(res);
      if (!res.ok || !body?.charge) {
        throw new Error(extractErrorMessage(body, "Failed to create charge."));
      }

      return { charge: body.charge };
    },

    async getCharge(chargeId) {
      const trimmed = chargeId.trim();
      if (!/^0x[a-fA-F0-9]{64}$/.test(trimmed)) {
        return null;
      }

      const res = await fetch(
        `/api/v1/charges/${encodeURIComponent(trimmed)}`,
        {
          method: "GET",
          headers: { Accept: "application/json" },
          cache: "no-store",
        },
      );

      if (res.status === 404 || res.status === 400) {
        return null;
      }

      const body = await readJsonSafe<{ charge?: Charge; error?: string }>(res);
      if (!res.ok) {
        throw new Error(extractErrorMessage(body, "Failed to load charge."));
      }

      return body?.charge ?? null;
    },

    async settleCharge(input: SettleChargeRequest) {
      return settleChargeInternal(input);
    },

    async simulateAgentX402Attempt(input: SimulateAgentAttemptRequest) {
      const { owner, token, cfg, client } = await requireAuthContext();
      const handle = normalizeHandle(input.merchantHandle);
      const cardIdHex = input.cardId.trim().toLowerCase() as Hex;

      const [onChainCard, nowSec] = await Promise.all([
        client.readContract({
          address: cfg.contracts.cardVault,
          abi: cardVaultAbi,
          functionName: "getCard",
          args: [cardIdHex],
        }),
        getChainNowSeconds(client),
      ]);

      // 1. Live HTTP 402 demo endpoint path for @datafeed
      if (handle === "datafeed") {
        const insightUrl = `/api/demo-merchant/insight?amount=${encodeURIComponent(
          input.amountBaseUnits,
        )}&description=${encodeURIComponent(input.description)}`;

        const initialRes = await fetch(insightUrl, {
          method: "GET",
          headers: { Accept: "application/json" },
          cache: "no-store",
        });

        if (initialRes.status === 402) {
          const requiredHeader = initialRes.headers.get(
            X402_HEADERS.PAYMENT_REQUIRED,
          );
          const initialBody = await readJsonSafe<{
            paymentRequired?: PaymentRequiredPayload;
            error?: string;
          }>(initialRes);

          const paymentRequired = requiredHeader
            ? decodePaymentRequired(requiredHeader)
            : initialBody?.paymentRequired;

          if (!paymentRequired) {
            throw new Error(
              "Demo endpoint returned HTTP 402 without PAYMENT-REQUIRED payload.",
            );
          }

          const deadline = nowSec + 3600n;
          const intentTyped = buildCardSpendIntentTypedData({
            chainId: cfg.chainId,
            cardVault: paymentRequired.cardVault
              ? getAddress(paymentRequired.cardVault)
              : cfg.contracts.cardVault,
            cardId: cardIdHex,
            chargeId: paymentRequired.chargeId as Hex,
            amount: BigInt(paymentRequired.quote.amount),
            maxFee: BigInt(paymentRequired.platformFee),
            deadline,
            nonce: onChainCard.spendNonce,
          });

          const cardSignature = await signCardSpendIntent({
            cardId: cardIdHex,
            owner,
            onChainSigner: onChainCard.signer,
            typedData: intentTyped,
            chainId: cfg.chainId,
            agentPrivateKey: input.agentPrivateKey,
          });

          const paymentSigHeader = encodePaymentSignature({
            version: X402_VERSION,
            scheme: X402_SCHEME,
            network: paymentRequired.network,
            chargeId: paymentRequired.chargeId,
            intent: {
              cardId: cardIdHex,
              chargeId: paymentRequired.chargeId,
              amount: paymentRequired.quote.amount,
              maxFee: paymentRequired.platformFee,
              deadline: deadline.toString(),
              nonce: onChainCard.spendNonce.toString(),
            },
            cardSignature,
          });

          const settleRes = await fetch(insightUrl, {
            method: "GET",
            headers: {
              Accept: "application/json",
              [X402_HEADERS.PAYMENT_SIGNATURE]: paymentSigHeader,
            },
            cache: "no-store",
          });

          const settleBody = await readJsonSafe<{
            ok?: boolean;
            charge?: Charge;
            webhook?: WebhookDelivery;
            errorCode?: GuardrailErrorCode;
            reasonHuman?: string;
            declinedEntry?: MoneyFlowEntry;
            error?: string;
          }>(settleRes);

          const openCharge = chargeFromPaymentRequired(
            paymentRequired,
            input.description,
          );

          if (
            (settleRes.status === 402 || settleRes.status === 403) &&
            settleBody?.ok === false &&
            settleBody.declinedEntry
          ) {
            return {
              ok: false,
              errorCode: (settleBody.errorCode ??
                "TransactionFailed") as GuardrailErrorCode,
              reasonHuman:
                settleBody.reasonHuman ??
                "HTTP 402 intent declined by CardVault guardrails.",
              declinedEntry: settleBody.declinedEntry,
              charge: openCharge,
            };
          }

          if (!settleRes.ok || !settleBody?.ok || !settleBody.charge) {
            throw new Error(
              extractErrorMessage(settleBody, "HTTP 402 payment failed."),
            );
          }

          const snap = await fetchLiveSnapshot(false);
          const settledCharge = settleBody.charge;
          const updatedCard =
            snap.cards.find((c) => c.id.toLowerCase() === cardIdHex) ?? {
              id: cardIdHex,
              label: settledCharge.cardLabel ?? `Card ${cardIdHex.slice(-4).toUpperCase()}`,
              cardType: settledCharge.cardType ?? "AGENT",
              signerAddress: onChainCard.signer,
              last4: cardIdHex.slice(-4).toUpperCase(),
              maxPerTxBaseUnits: onChainCard.maxPerTx.toString(),
              dailyLimitBaseUnits: onChainCard.dailyLimit.toString(),
              totalLimitBaseUnits: onChainCard.totalLimit.toString(),
              spentTodayBaseUnits: onChainCard.spentToday.toString(),
              totalSpentBaseUnits: onChainCard.totalSpent.toString(),
              expiresAt:
                onChainCard.expiresAt > 0n
                  ? new Date(Number(onChainCard.expiresAt) * 1000).toISOString()
                  : null,
              allowlistEnabled: onChainCard.allowlistEnabled,
              merchantAllowlist: [],
              frozen: onChainCard.frozen,
              revoked: onChainCard.revoked,
              spendNonce: Number(onChainCard.spendNonce) + 1,
              createdAt: settledCharge.createdAt,
            };

          const entry = snap.moneyFlow.find(
            (m) =>
              m.chargeId?.toLowerCase() ===
                settledCharge.chargeId.toLowerCase() &&
              m.kind === "CHARGE_SETTLED",
          ) ?? {
            id: settledCharge.chargeId,
            kind: "CHARGE_SETTLED" as const,
            status: "SETTLED" as const,
            timestamp: settledCharge.settledAt ?? new Date().toISOString(),
            cardId: cardIdHex,
            cardLabel: updatedCard.label,
            cardType: updatedCard.cardType,
            merchantHandle: settledCharge.merchantHandle,
            chargeId: settledCharge.chargeId,
            subtotalBaseUnits: settledCharge.subtotalBaseUnits,
            platformFeeBaseUnits: settledCharge.platformFeeBaseUnits,
            totalBaseUnits: settledCharge.totalBaseUnits,
            txHash: settledCharge.txHash ?? undefined,
          };

          return {
            ok: true,
            charge: settledCharge,
            card: updatedCard,
            treasury: snap.treasury,
            entry,
            ...(settleBody.webhook ? { webhook: settleBody.webhook } : {}),
          };
        }

        // If 503 on 44005 (no @datafeed yet), check if user registered @datafeed themselves below
        if (initialRes.status !== 503) {
          const body = await readJsonSafe(initialRes);
          throw new Error(
            extractErrorMessage(body, "Unexpected response from @datafeed x402 endpoint."),
          );
        }
      }

      // 2. Check if handle belongs to user's own registered merchant -> create real signed charge & settle
      const profileRes = await authFetch("/api/merchant/profile", {
        method: "GET",
        token,
        owner,
      });
      if (profileRes.ok) {
        const profileBody = await readJsonSafe<{
          merchant?: MerchantProfile | null;
        }>(profileRes);
        if (
          profileBody?.merchant &&
          normalizeHandle(profileBody.merchant.handle) === handle
        ) {
          const chargeRes = await authFetch("/api/v1/charges", {
            method: "POST",
            token,
            owner,
            body: {
              chainId: cfg.chainId,
              amountBaseUnits: input.amountBaseUnits,
              description: input.description,
              expiresInMinutes: 15,
            },
          });
          const chargeBody = await readJsonSafe<{
            charge?: Charge;
            error?: string;
          }>(chargeRes);
          if (!chargeRes.ok || !chargeBody?.charge) {
            throw new Error(
              extractErrorMessage(chargeBody, "Failed to create merchant charge."),
            );
          }
          const createdCharge = chargeBody.charge;
          const settled = await settleChargeInternal({
            chargeId: createdCharge.chargeId,
            cardId: cardIdHex,
            maxFeeBaseUnits: createdCharge.platformFeeBaseUnits,
            agentPrivateKey: input.agentPrivateKey,
            progressAction: `x402:${cardIdHex}`,
          });
          return {
            ...settled,
            charge: settled.ok ? settled.charge : createdCharge,
          };
        }
      }

      if (handle === "datafeed") {
        throw new Error(
          "Demo merchant @datafeed is not registered on this network yet — register a merchant @handle in /merchant and test against it here.",
        );
      }

      // 3. Unknown / unlisted merchant test -> simulate via /api/relay/settle (0 gas, logs BLOCKED guardrail)
      const chargeId = randomBytes32Hex();
      const merchantHandleHash = computeHandleHash(handle).toLowerCase() as Hex;
      const amount = BigInt(input.amountBaseUnits);
      const maxFee = quotePlatformFee(amount, cfg.feeBps);
      const quoteExpiresAt = nowSec + 900n;
      const deadline = nowSec + 3600n;

      const syntheticQuote: ChargeQuoteJson = {
        chargeId,
        merchantHandleHash,
        token: cfg.contracts.tUSD8,
        payoutAddress: owner,
        amount: amount.toString(),
        expiresAt: quoteExpiresAt.toString(),
      };

      const intentTyped = buildCardSpendIntentTypedData({
        chainId: cfg.chainId,
        cardVault: cfg.contracts.cardVault,
        cardId: cardIdHex,
        chargeId,
        amount,
        maxFee,
        deadline,
        nonce: onChainCard.spendNonce,
      });

      const cardSignature = await signCardSpendIntent({
        cardId: cardIdHex,
        owner,
        onChainSigner: onChainCard.signer,
        typedData: intentTyped,
        chainId: cfg.chainId,
        agentPrivateKey: input.agentPrivateKey,
      });

      const settleRes = await authFetch("/api/relay/settle", {
        method: "POST",
        token,
        owner,
        body: {
          chainId: cfg.chainId,
          chargeId,
          intent: {
            cardId: cardIdHex,
            chargeId,
            amount: amount.toString(),
            maxFee: maxFee.toString(),
            deadline: deadline.toString(),
            nonce: onChainCard.spendNonce.toString(),
          },
          cardSignature,
          quote: syntheticQuote,
          merchantSignature: ZERO_ADDRESS_32_SIG,
        },
      });

      const settleBody = await readJsonSafe<{
        ok?: boolean;
        status?: string;
        txHash?: Hex;
        explorerUrl?: string;
        charge?: Charge;
        card?: VirtualCard;
        treasury?: TreasurySummary;
        entry?: MoneyFlowEntry;
        webhook?: WebhookDelivery;
        errorCode?: GuardrailErrorCode;
        reasonHuman?: string;
        declinedEntry?: MoneyFlowEntry;
        error?: string;
      }>(settleRes);

      if (
        (settleRes.status === 402 || settleRes.status === 403) &&
        settleBody?.ok === false &&
        settleBody.declinedEntry
      ) {
        return {
          ok: false,
          errorCode: (settleBody.errorCode ??
            "MerchantNotAllowed") as GuardrailErrorCode,
          reasonHuman:
            settleBody.reasonHuman ??
            "Merchant is outside this card's approved @handle allowlist.",
          declinedEntry: settleBody.declinedEntry,
        };
      }

      if (settleBody?.ok && settleBody.status === "PENDING" && settleBody.txHash) {
        const st = await pollRelayTxStatus<{
          status?: string;
          reason?: string;
          error?: string;
          txHash?: string;
          explorerUrl?: string;
          charge?: Charge;
          card?: VirtualCard;
          treasury?: TreasurySummary;
          entry?: MoneyFlowEntry;
          webhook?: WebhookDelivery;
        }>({
          action: `x402:${cardIdHex}`,
          txHash: settleBody.txHash,
          owner,
          token,
          explorerUrl: settleBody.explorerUrl,
          confirmedMessage: "HTTP 402 charge settled on QDay Aevum!",
        });
        if (st.charge && st.card && st.treasury && st.entry) {
          return {
            ok: true,
            charge: st.charge,
            card: st.card,
            treasury: st.treasury,
            entry: st.entry,
            ...(st.webhook ? { webhook: st.webhook } : {}),
          };
        }
      }

      throw new Error(
        extractErrorMessage(
          settleBody,
          "Unexpected response while testing unlisted merchant guardrail.",
        ),
      );
    },

    async resetDemoState() {
      return fetchLiveSnapshot(true);
    },
  };
}
