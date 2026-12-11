import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { PrivyClient, type LinkedAccount, type User } from "@privy-io/node";
import { getAddress, isAddress, type Address } from "viem";
import { LOCAL_HARDHAT_CHAIN_ID } from "@kyrin/core";
import {
  GatewayHttpError,
  readServerConfig,
  requireMasterKey,
  type KyrinServerConfig,
} from "./config";

export interface AuthenticatedPrivyOwner {
  userId: string;
  ownerAddresses: Address[];
  primaryOwner: Address;
  authMethod: "privy-email" | "privy-wallet";
  identifier: string;
}

declare global {
  // eslint-disable-next-line no-var
  var __kyrinPrivyClientCache: Map<string, PrivyClient> | undefined;
}

function getPrivyClient(config: KyrinServerConfig): PrivyClient {
  if (!config.privyAppId || !config.privyAppSecret) {
    throw new GatewayHttpError(
      503,
      "Privy server credentials are not configured — populate NEXT_PUBLIC_PRIVY_APP_ID and PRIVY_APP_SECRET.",
    );
  }
  const cacheKey = `${config.privyAppId}:${config.privyAppSecret}`;
  if (!globalThis.__kyrinPrivyClientCache) {
    globalThis.__kyrinPrivyClientCache = new Map();
  }
  const existing = globalThis.__kyrinPrivyClientCache.get(cacheKey);
  if (existing) return existing;

  const client = new PrivyClient({
    appId: config.privyAppId,
    appSecret: config.privyAppSecret,
  });
  globalThis.__kyrinPrivyClientCache.set(cacheKey, client);
  return client;
}

export function extractBearerToken(req: Request): string | null {
  const authHeader = req.headers.get("authorization");
  if (authHeader) {
    const match = authHeader.match(/^Bearer\s+(.+)$/i);
    if (match?.[1]?.trim()) {
      return match[1].trim();
    }
  }
  return null;
}

function extractCookieValue(req: Request, cookieName: string): string | null {
  const rawCookie = req.headers.get("cookie");
  if (!rawCookie) return null;
  for (const part of rawCookie.split(";")) {
    const eqIdx = part.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = part.slice(0, eqIdx).trim();
    if (key === cookieName) {
      const val = part.slice(eqIdx + 1).trim();
      try {
        return decodeURIComponent(val);
      } catch {
        return val;
      }
    }
  }
  return null;
}

function extractPrivyToken(req: Request): string | null {
  const bearer = extractBearerToken(req);
  if (bearer) return bearer;
  return extractCookieValue(req, "privy-token");
}

function verifyLocalTestAuthToken(
  token: string,
  config: KyrinServerConfig,
): AuthenticatedPrivyOwner {
  // Double-lock strict guard: ONLY enabled on chainId 31337, non-production, with KYRIN_LOCAL_TEST_AUTH === "1"
  const allowed =
    process.env.KYRIN_LOCAL_TEST_AUTH === "1" &&
    config.localTestAuthEnabled &&
    config.chainId === LOCAL_HARDHAT_CHAIN_ID &&
    process.env.NODE_ENV !== "production";

  if (!allowed) {
    throw new GatewayHttpError(
      401,
      "Local E2E test tokens are strictly disabled outside local Chain 31337 development.",
    );
  }

  const parts = token.split(":");
  if (parts.length !== 3 || parts[0] !== "kyrin_local_test") {
    throw new GatewayHttpError(401, "Malformed local test auth token.");
  }

  const [, rawAddress, providedHex] = parts;
  if (!isAddress(rawAddress) || !/^[a-fA-F0-9]{64}$/.test(providedHex)) {
    throw new GatewayHttpError(401, "Invalid local test auth token payload.");
  }

  const masterKey = requireMasterKey(config);
  const expectedMac = createHmac("sha256", masterKey)
    .update(`kyrin_local_test:${rawAddress}`)
    .digest();
  const providedMac = Buffer.from(providedHex, "hex");

  if (
    expectedMac.length !== providedMac.length ||
    !timingSafeEqual(expectedMac, providedMac)
  ) {
    throw new GatewayHttpError(401, "Invalid local test auth token signature.");
  }

  const checksummed = getAddress(rawAddress);
  return {
    userId: `did:privy:local_${checksummed.toLowerCase()}`,
    ownerAddresses: [checksummed],
    primaryOwner: checksummed,
    authMethod: "privy-wallet",
    identifier: checksummed,
  };
}

function extractEthereumWallets(accounts: readonly LinkedAccount[]): {
  ownerAddresses: Address[];
  hasEmbeddedWallet: boolean;
} {
  const embedded: Address[] = [];
  const external: Address[] = [];
  const seen = new Set<string>();

  for (const account of accounts) {
    if (account.type === "wallet" && account.chain_type === "ethereum") {
      if (!isAddress(account.address)) continue;
      const addr = getAddress(account.address);
      if (seen.has(addr)) continue;
      seen.add(addr);
      if ("connector_type" in account && account.connector_type === "embedded") {
        embedded.push(addr);
      } else {
        external.push(addr);
      }
    } else if (account.type === "smart_wallet" && isAddress(account.address)) {
      const addr = getAddress(account.address);
      if (!seen.has(addr)) {
        seen.add(addr);
        external.push(addr);
      }
    }
  }

  return {
    ownerAddresses: [...embedded, ...external],
    hasEmbeddedWallet: embedded.length > 0,
  };
}

function resolveUserIdentifier(
  user: User,
  primaryOwner: Address,
  hasEmbeddedWallet: boolean,
): { authMethod: "privy-email" | "privy-wallet"; identifier: string } {
  for (const account of user.linked_accounts) {
    if (account.type === "email" && account.address) {
      return { authMethod: "privy-email", identifier: account.address };
    }
    if (account.type === "google_oauth" && account.email) {
      return { authMethod: "privy-email", identifier: account.email };
    }
    if (account.type === "github_oauth" && (account.email || account.username)) {
      return {
        authMethod: "privy-email",
        identifier: account.email ?? `@${account.username}`,
      };
    }
    if (account.type === "apple_oauth" && account.email) {
      return { authMethod: "privy-email", identifier: account.email };
    }
  }
  return {
    authMethod: hasEmbeddedWallet ? "privy-email" : "privy-wallet",
    identifier: primaryOwner,
  };
}

/**
 * Verifies the caller's Privy access token (or strict local test token on chain 31337)
 * and confirms ownership of `claimedOwnerAddress` when supplied.
 */
export async function requirePrivyOwner(
  req: Request,
  claimedOwnerAddress?: string | null,
  providedConfig?: KyrinServerConfig,
): Promise<AuthenticatedPrivyOwner> {
  const config = providedConfig ?? readServerConfig();
  const token = extractPrivyToken(req);

  if (!token) {
    throw new GatewayHttpError(401, "Authentication required — missing Privy token.");
  }

  if (token.startsWith("kyrin_sk_")) {
    throw new GatewayHttpError(
      401,
      "Privy user session required (merchant API key cannot access user endpoints).",
    );
  }

  let auth: AuthenticatedPrivyOwner;

  if (token.startsWith("kyrin_local_test:")) {
    auth = verifyLocalTestAuthToken(token, config);
  } else {
    const privy = getPrivyClient(config);
    let userId: string;
    try {
      const claims = await privy.utils().auth().verifyAccessToken(token);
      userId = claims.user_id;
    } catch {
      throw new GatewayHttpError(401, "Invalid or expired Privy access token.");
    }

    let user: User;
    try {
      user = await privy.users()._get(userId);
    } catch {
      throw new GatewayHttpError(
        401,
        "Unable to resolve Privy user profile for verified session.",
      );
    }

    const { ownerAddresses, hasEmbeddedWallet } = extractEthereumWallets(
      user.linked_accounts,
    );
    if (ownerAddresses.length === 0) {
      throw new GatewayHttpError(
        403,
        "Privy user has no linked Ethereum wallet address.",
      );
    }

    const primaryOwner = ownerAddresses[0];
    const { authMethod, identifier } = resolveUserIdentifier(
      user,
      primaryOwner,
      hasEmbeddedWallet,
    );

    auth = {
      userId: user.id,
      ownerAddresses,
      primaryOwner,
      authMethod,
      identifier,
    };
  }

  if (claimedOwnerAddress && claimedOwnerAddress.trim().length > 0) {
    if (!isAddress(claimedOwnerAddress.trim())) {
      throw new GatewayHttpError(400, "Invalid owner address.");
    }
    const normalizedClaim = getAddress(claimedOwnerAddress.trim());
    if (!auth.ownerAddresses.includes(normalizedClaim)) {
      throw new GatewayHttpError(
        403,
        "Authenticated Privy wallet does not match the claimed owner address.",
      );
    }
    return {
      ...auth,
      primaryOwner: normalizedClaim,
    };
  }

  return auth;
}
