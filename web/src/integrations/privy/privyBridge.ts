import { getAddress, isAddress, type Address, type Hex } from "viem";
import type {
  ConnectedWallet,
  LoginModalOptions,
  SignMessageModalUIOptions,
  SignTypedDataParams,
  User,
} from "@privy-io/react-auth";
import type { SessionUser } from "@/types/kyrin";
import { isLocalHardhatE2EMode } from "./localHardhatBridge";

export interface TypedDataField {
  readonly name: string;
  readonly type: string;
}

export interface TypedDataDomainInput {
  readonly name?: string;
  readonly version?: string;
  readonly chainId?: number | bigint;
  readonly verifyingContract?: string;
  readonly salt?: Hex;
}

export interface TypedDataInput {
  readonly domain: TypedDataDomainInput;
  readonly types: Record<string, readonly TypedDataField[]>;
  readonly primaryType: string;
  readonly message: Record<string, unknown>;
}

export type PrivySignTypedDataFn = (
  input: SignTypedDataParams,
  options?: {
    uiOptions?: SignMessageModalUIOptions;
    address?: string;
  },
) => Promise<{ signature: string }>;

export interface PrivyBridgeSnapshot {
  ready: boolean;
  authenticated: boolean;
  user: User | null;
  wallets: ConnectedWallet[];
  activeWalletAddress: Address | null;
  authMethod: "privy-email" | "privy-wallet";
  identifier: string;
  modalOpen: boolean;
  getAccessToken: (() => Promise<string | null>) | null;
  login: ((options?: LoginModalOptions) => void) | null;
  logout: (() => Promise<void>) | null;
  signTypedData: PrivySignTypedDataFn | null;
  rawSignTypedData?: ((typedData: TypedDataInput) => Promise<Hex>) | null;
}

interface PendingLoginRequest {
  resolve: (session: SessionUser) => void;
  reject: (err: Error) => void;
  timer: ReturnType<typeof setTimeout>;
  sawModalOpen: boolean;
  cancelCheckTimer: ReturnType<typeof setTimeout> | null;
}

interface PrivyBridgeInternals {
  state: PrivyBridgeSnapshot;
  readyWaiters: Set<() => void>;
  pendingLogin: PendingLoginRequest | null;
  sessionAgentKeys: Map<string, Hex>;
}

const INITIAL_BRIDGE_STATE: PrivyBridgeSnapshot = {
  ready: false,
  authenticated: false,
  user: null,
  wallets: [],
  activeWalletAddress: null,
  authMethod: "privy-email",
  identifier: "",
  modalOpen: false,
  getAccessToken: null,
  login: null,
  logout: null,
  signTypedData: null,
  rawSignTypedData: null,
};

declare global {
  // eslint-disable-next-line no-var
  var __kyrinPrivyBridgeInternals: PrivyBridgeInternals | undefined;
}

function getBridgeInternals(): PrivyBridgeInternals {
  if (!globalThis.__kyrinPrivyBridgeInternals) {
    globalThis.__kyrinPrivyBridgeInternals = {
      state: { ...INITIAL_BRIDGE_STATE },
      readyWaiters: new Set(),
      pendingLogin: null,
      sessionAgentKeys: new Map(),
    };
  }
  return globalThis.__kyrinPrivyBridgeInternals;
}

export function isPrivyEmbeddedWalletClientType(
  walletClientType?: string | null,
): boolean {
  return (
    walletClientType === "privy" ||
    walletClientType === "privy_v2" ||
    walletClientType === "privy-v2"
  );
}

export function isPrivyConfiguredOnClient(): boolean {
  const mode = process.env.NEXT_PUBLIC_KYRIN_MODE?.trim().toLowerCase();
  if (mode === "demo" || mode === "mock") return false;
  if (isLocalHardhatE2EMode()) return true;
  return Boolean(process.env.NEXT_PUBLIC_PRIVY_APP_ID?.trim());
}

/**
 * Ephemeral in-memory cache of newly created Agent Card private keys for same-session
 * HTTP 402 testing in the browser. NEVER written to localStorage or sent to Kyrin backend.
 */
export function cacheSessionAgentKey(cardId: string, privateKey: string): void {
  const normalizedId = cardId.trim().toLowerCase();
  const normalizedKey = (
    privateKey.trim().startsWith("0x")
      ? privateKey.trim()
      : `0x${privateKey.trim()}`
  ) as Hex;
  if (!normalizedId || normalizedKey.length !== 66) return;
  getBridgeInternals().sessionAgentKeys.set(normalizedId, normalizedKey);
}

export function getSessionAgentKey(cardId: string): Hex | undefined {
  return getBridgeInternals().sessionAgentKeys.get(cardId.trim().toLowerCase());
}

export function clearSessionAgentKeys(): void {
  getBridgeInternals().sessionAgentKeys.clear();
}

export function getPrivyBridgeState(): PrivyBridgeSnapshot {
  return getBridgeInternals().state;
}

export function getActiveWalletAddress(): Address | null {
  return getBridgeInternals().state.activeWalletAddress;
}

export function getCurrentPrivySessionUser(): SessionUser {
  const { state } = getBridgeInternals();
  return {
    authenticated: Boolean(state.authenticated && state.activeWalletAddress),
    authMethod: state.authMethod,
    identifier: state.identifier || state.activeWalletAddress || "",
    ownerAddress:
      state.activeWalletAddress ?? "0x0000000000000000000000000000000000000000",
    gasBalanceTqd: "0",
  };
}

function clearPendingLoginTimers(pending: PendingLoginRequest): void {
  clearTimeout(pending.timer);
  if (pending.cancelCheckTimer) {
    clearTimeout(pending.cancelCheckTimer);
    pending.cancelCheckTimer = null;
  }
}

function tryResolvePendingLogin(): void {
  const internals = getBridgeInternals();
  const pending = internals.pendingLogin;
  if (!pending) return;

  const { state } = internals;
  if (state.ready && state.authenticated && state.activeWalletAddress) {
    clearPendingLoginTimers(pending);
    internals.pendingLogin = null;
    pending.resolve(getCurrentPrivySessionUser());
    return;
  }

  if (state.modalOpen) {
    pending.sawModalOpen = true;
    if (pending.cancelCheckTimer) {
      clearTimeout(pending.cancelCheckTimer);
      pending.cancelCheckTimer = null;
    }
  } else if (
    pending.sawModalOpen &&
    !state.authenticated &&
    !pending.cancelCheckTimer
  ) {
    // Allow a brief window for OAuth/wallet callbacks to settle before treating close as cancel
    pending.cancelCheckTimer = setTimeout(() => {
      const current = getBridgeInternals();
      if (
        current.pendingLogin === pending &&
        !current.state.authenticated &&
        !current.state.modalOpen
      ) {
        clearPendingLoginTimers(pending);
        current.pendingLogin = null;
        pending.reject(new Error("Privy sign-in was cancelled."));
      }
    }, 450);
  }
}

export function syncPrivyBridgeState(next: PrivyBridgeSnapshot): void {
  const internals = getBridgeInternals();
  internals.state = next;

  if (next.ready) {
    for (const wake of internals.readyWaiters) {
      wake();
    }
    internals.readyWaiters.clear();
  }

  tryResolvePendingLogin();
}

export function notifyPrivyLoginComplete(): void {
  tryResolvePendingLogin();
}

export function notifyPrivyLoginError(errorCode: string): void {
  const internals = getBridgeInternals();
  const pending = internals.pendingLogin;
  if (!pending) return;

  clearPendingLoginTimers(pending);
  internals.pendingLogin = null;

  if (errorCode === "exited_auth_flow" || errorCode === "oauth_user_denied") {
    pending.reject(new Error("Privy sign-in was cancelled."));
    return;
  }

  pending.reject(new Error(`Privy sign-in failed (${errorCode}).`));
}

export async function waitForPrivyReady(timeoutMs = 3000): Promise<boolean> {
  if (typeof window === "undefined") return false;
  if (!isPrivyConfiguredOnClient()) return false;

  const internals = getBridgeInternals();
  if (internals.state.ready) return true;

  return new Promise<boolean>((resolve) => {
    let settled = false;
    const done = (ready: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      internals.readyWaiters.delete(onWake);
      resolve(ready);
    };
    const onWake = () => {
      if (internals.state.ready) done(true);
    };
    const timer = setTimeout(() => done(internals.state.ready), timeoutMs);
    internals.readyWaiters.add(onWake);
  });
}

export async function getPrivyAccessToken(): Promise<string | null> {
  const { state } = getBridgeInternals();
  if (!state.authenticated || !state.getAccessToken) {
    return null;
  }
  return state.getAccessToken();
}

export async function triggerLoginAndWait(
  timeoutMs = 300_000,
): Promise<SessionUser> {
  if (typeof window === "undefined") {
    throw new Error("Privy sign-in requires a browser environment.");
  }
  if (!isPrivyConfiguredOnClient()) {
    throw new Error(
      "Privy is not configured — populate NEXT_PUBLIC_PRIVY_APP_ID in .env.",
    );
  }

  const ready = await waitForPrivyReady(10_000);
  const internals = getBridgeInternals();
  if (!ready || !internals.state.login) {
    throw new Error(
      "Privy client failed to initialize. Verify NEXT_PUBLIC_PRIVY_APP_ID and allowed domains.",
    );
  }

  if (internals.state.authenticated && internals.state.activeWalletAddress) {
    return getCurrentPrivySessionUser();
  }

  if (internals.pendingLogin) {
    internals.state.login();
    return new Promise<SessionUser>((resolve, reject) => {
      const existing = internals.pendingLogin!;
      const origResolve = existing.resolve;
      const origReject = existing.reject;
      existing.resolve = (user) => {
        origResolve(user);
        resolve(user);
      };
      existing.reject = (err) => {
        origReject(err);
        reject(err);
      };
    });
  }

  return new Promise<SessionUser>((resolve, reject) => {
    const timer = setTimeout(() => {
      const current = getBridgeInternals();
      if (current.pendingLogin === req) {
        clearPendingLoginTimers(req);
        current.pendingLogin = null;
        reject(new Error("Privy sign-in timed out."));
      }
    }, timeoutMs);

    const req: PendingLoginRequest = {
      resolve,
      reject,
      timer,
      sawModalOpen: internals.state.modalOpen,
      cancelCheckTimer: null,
    };

    internals.pendingLogin = req;
    internals.state.login!();
  });
}

export async function triggerLogout(): Promise<void> {
  clearSessionAgentKeys();
  const internals = getBridgeInternals();
  if (internals.pendingLogin) {
    clearPendingLoginTimers(internals.pendingLogin);
    const pending = internals.pendingLogin;
    internals.pendingLogin = null;
    pending.reject(new Error("Signed out."));
  }
  if (internals.state.logout) {
    await internals.state.logout();
  }
}

function serializeJsonSafeValue(value: unknown): unknown {
  if (typeof value === "bigint") {
    return value.toString();
  }
  if (Array.isArray(value)) {
    return value.map(serializeJsonSafeValue);
  }
  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, entry] of Object.entries(value)) {
      if (entry !== undefined) {
        out[key] = serializeJsonSafeValue(entry);
      }
    }
    return out;
  }
  return value;
}

const DOMAIN_FIELD_TYPES: Record<string, string> = {
  name: "string",
  version: "string",
  chainId: "uint256",
  verifyingContract: "address",
  salt: "bytes32",
};

export function toJsonSafeTypedData(
  typedData: TypedDataInput,
  options?: { includeEip712Domain?: boolean },
): SignTypedDataParams {
  const domain: SignTypedDataParams["domain"] = {};
  if (typedData.domain.name !== undefined) {
    domain.name = typedData.domain.name;
  }
  if (typedData.domain.version !== undefined) {
    domain.version = typedData.domain.version;
  }
  if (typedData.domain.chainId !== undefined) {
    domain.chainId = Number(typedData.domain.chainId);
  }
  if (typedData.domain.verifyingContract !== undefined) {
    domain.verifyingContract = isAddress(typedData.domain.verifyingContract)
      ? getAddress(typedData.domain.verifyingContract)
      : typedData.domain.verifyingContract;
  }

  const mutableTypes: Record<string, Array<{ name: string; type: string }>> = {};
  for (const [typeName, fields] of Object.entries(typedData.types)) {
    mutableTypes[typeName] = fields.map((f) => ({
      name: f.name,
      type: f.type,
    }));
  }

  if (options?.includeEip712Domain && !mutableTypes.EIP712Domain) {
    const domainFields: Array<{ name: string; type: string }> = [];
    for (const [k, v] of Object.entries(domain)) {
      if (v !== undefined && k in DOMAIN_FIELD_TYPES) {
        domainFields.push({ name: k, type: DOMAIN_FIELD_TYPES[k] });
      }
    }
    if (typedData.domain.salt !== undefined) {
      domainFields.push({ name: "salt", type: "bytes32" });
    }
    mutableTypes.EIP712Domain = domainFields;
  }

  const message = serializeJsonSafeValue(typedData.message) as Record<
    string,
    unknown
  >;

  return {
    domain,
    types: mutableTypes,
    primaryType: typedData.primaryType,
    message,
  };
}

function parseCaipOrNumericChainId(rawChainId: string): number | null {
  const trimmed = rawChainId.trim();
  if (trimmed.startsWith("eip155:")) {
    const n = Number(trimmed.slice(7));
    return Number.isFinite(n) ? n : null;
  }
  if (trimmed.startsWith("0x")) {
    const n = Number.parseInt(trimmed, 16);
    return Number.isFinite(n) ? n : null;
  }
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

function userHasEmbeddedWallet(user: User | null): boolean {
  if (!user) return false;
  return user.linkedAccounts.some(
    (account) =>
      account.type === "wallet" &&
      account.chainType === "ethereum" &&
      (account.connectorType === "embedded" ||
        isPrivyEmbeddedWalletClientType(account.walletClientType)),
  );
}

/**
 * Signs an EIP-712 / EIP-3009 typed-data payload using the currently active
 * Privy embedded wallet (`useSignTypedData`) or connected external wallet
 * (`switchChain` + `eth_signTypedData_v4`).
 */
export async function signTypedDataWithActiveWallet(
  typedData: TypedDataInput,
  chainId: number,
): Promise<Hex> {
  const { state } = getBridgeInternals();
  if (!state.ready || !state.authenticated || !state.activeWalletAddress) {
    throw new Error("Sign in with Privy before authorizing transactions.");
  }

  if (state.rawSignTypedData) {
    return state.rawSignTypedData(typedData);
  }

  const targetAddr = getAddress(state.activeWalletAddress);
  const evmWallet = state.wallets.find(
    (w) =>
      w.type === "ethereum" &&
      w.address.toLowerCase() === targetAddr.toLowerCase(),
  );

  const isEmbedded = evmWallet
    ? isPrivyEmbeddedWalletClientType(evmWallet.walletClientType as string)
    : userHasEmbeddedWallet(state.user);

  if (isEmbedded) {
    if (!state.signTypedData) {
      throw new Error("Privy embedded wallet signer is not ready yet.");
    }
    const safeTypedData = toJsonSafeTypedData(typedData, {
      includeEip712Domain: false,
    });
    const { signature } = await state.signTypedData(safeTypedData, {
      address: targetAddr,
    });
    return signature as Hex;
  }

  if (!evmWallet) {
    throw new Error(
      `Active wallet ${targetAddr} is not connected in this browser session.`,
    );
  }

  const currentChainId = parseCaipOrNumericChainId(evmWallet.chainId);
  if (currentChainId !== chainId) {
    await evmWallet.switchChain(chainId);
  }

  const provider = await evmWallet.getEthereumProvider();
  const externalTypedData = toJsonSafeTypedData(typedData, {
    includeEip712Domain: true,
  });

  const signature = await provider.request({
    method: "eth_signTypedData_v4",
    params: [evmWallet.address, JSON.stringify(externalTypedData)],
  });

  if (typeof signature !== "string" || !signature.startsWith("0x")) {
    throw new Error("External wallet returned an invalid EIP-712 signature.");
  }

  return signature as Hex;
}
