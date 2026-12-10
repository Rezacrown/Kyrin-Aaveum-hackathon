"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { getAddress, isAddress, type Address } from "viem";
import {
  PrivyProvider,
  useLogin,
  useModalStatus,
  usePrivy,
  useSignTypedData,
  useWallets,
  type ConnectedWallet,
  type User,
} from "@privy-io/react-auth";
import {
  AEVUM_CHAIN_ID,
  LOCAL_HARDHAT_CHAIN_ID,
  aevumTestnet,
  localHardhat,
} from "@kyrin/core";
import { useKyrinStore } from "@/store/useKyrinStore";
import {
  isPrivyEmbeddedWalletClientType,
  notifyPrivyLoginComplete,
  notifyPrivyLoginError,
  syncPrivyBridgeState,
} from "./privyBridge";
import {
  fetchLocalDevnetSession,
  getLocalHardhatAccount,
  isLocalHardhatE2EMode,
  signTypedDataWithLocalHardhatAccount,
} from "./localHardhatBridge";

function resolveLinkedEthereumAddresses(user: User | null): {
  embedded: Address[];
  external: Address[];
  hasEmbeddedWallet: boolean;
} {
  const embedded: Address[] = [];
  const external: Address[] = [];
  const seen = new Set<string>();

  if (!user) {
    return { embedded, external, hasEmbeddedWallet: false };
  }

  for (const account of user.linkedAccounts) {
    if (account.type === "wallet" && account.chainType === "ethereum") {
      if (!isAddress(account.address)) continue;
      const addr = getAddress(account.address);
      if (seen.has(addr)) continue;
      seen.add(addr);
      if (
        account.connectorType === "embedded" ||
        isPrivyEmbeddedWalletClientType(account.walletClientType)
      ) {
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
    embedded,
    external,
    hasEmbeddedWallet: embedded.length > 0,
  };
}

function resolveActiveWalletAddress(
  user: User | null,
  wallets: ConnectedWallet[],
): { activeWalletAddress: Address | null; hasEmbeddedWallet: boolean } {
  const { embedded, external, hasEmbeddedWallet } =
    resolveLinkedEthereumAddresses(user);

  const linkedSet = new Set([...embedded, ...external].map((a) => a.toLowerCase()));
  const evmConnected = wallets.filter(
    (w) => w.type === "ethereum" && isAddress(w.address),
  );

  // Prefer connected linked embedded wallet first (matches server/auth.ts priority),
  // then connected linked external wallet, then user.linkedAccounts fallback.
  const connectedEmbedded = evmConnected.find(
    (w) =>
      isPrivyEmbeddedWalletClientType(w.walletClientType as string) &&
      (w.linked || linkedSet.has(w.address.toLowerCase())),
  );
  if (connectedEmbedded) {
    return {
      activeWalletAddress: getAddress(connectedEmbedded.address),
      hasEmbeddedWallet: true,
    };
  }

  const connectedLinkedExternal = evmConnected.find(
    (w) => w.linked || linkedSet.has(w.address.toLowerCase()),
  );
  if (connectedLinkedExternal) {
    return {
      activeWalletAddress: getAddress(connectedLinkedExternal.address),
      hasEmbeddedWallet,
    };
  }

  if (embedded.length > 0) {
    return { activeWalletAddress: embedded[0], hasEmbeddedWallet: true };
  }
  if (external.length > 0) {
    return { activeWalletAddress: external[0], hasEmbeddedWallet };
  }
  if (user?.wallet?.address && isAddress(user.wallet.address)) {
    return {
      activeWalletAddress: getAddress(user.wallet.address),
      hasEmbeddedWallet,
    };
  }

  return { activeWalletAddress: null, hasEmbeddedWallet };
}

function resolveClientIdentifier(
  user: User | null,
  activeWalletAddress: Address | null,
  hasEmbeddedWallet: boolean,
): { authMethod: "privy-email" | "privy-wallet"; identifier: string } {
  if (user?.email?.address) {
    return { authMethod: "privy-email", identifier: user.email.address };
  }
  if (user?.google?.email) {
    return { authMethod: "privy-email", identifier: user.google.email };
  }
  if (user?.github?.email || user?.github?.username) {
    return {
      authMethod: "privy-email",
      identifier: user.github.email ?? `@${user.github.username}`,
    };
  }
  if (user?.apple?.email) {
    return { authMethod: "privy-email", identifier: user.apple.email };
  }
  return {
    authMethod: hasEmbeddedWallet ? "privy-email" : "privy-wallet",
    identifier: activeWalletAddress ?? "",
  };
}

function PrivySessionSync() {
  const { ready, authenticated, user, getAccessToken, logout } = usePrivy();
  const { wallets } = useWallets();
  const { isOpen: modalOpen } = useModalStatus();
  const { signTypedData } = useSignTypedData();
  const { login } = useLogin({
    onComplete: () => {
      notifyPrivyLoginComplete();
    },
    onError: (error) => {
      notifyPrivyLoginError(String(error));
    },
  });

  const prevAuthKeyRef = useRef<string | null>(null);

  const { activeWalletAddress, hasEmbeddedWallet } = resolveActiveWalletAddress(
    user,
    wallets,
  );
  const { authMethod, identifier } = resolveClientIdentifier(
    user,
    activeWalletAddress,
    hasEmbeddedWallet,
  );

  useEffect(() => {
    syncPrivyBridgeState({
      ready,
      authenticated,
      user,
      wallets,
      activeWalletAddress,
      authMethod,
      identifier,
      modalOpen,
      getAccessToken,
      login,
      logout,
      signTypedData,
    });

    if (!ready) return;

    const authKey = `${authenticated}:${activeWalletAddress ?? ""}`;
    if (prevAuthKeyRef.current === null) {
      prevAuthKeyRef.current = authKey;
      const storeState = useKyrinStore.getState();
      if (storeState.hydrated || !storeState.loading) {
        void storeState.hydrate(true);
      }
      return;
    }

    if (prevAuthKeyRef.current !== authKey) {
      prevAuthKeyRef.current = authKey;
      void useKyrinStore.getState().hydrate(true);
    }
  }, [
    ready,
    authenticated,
    user,
    wallets,
    activeWalletAddress,
    authMethod,
    identifier,
    modalOpen,
    getAccessToken,
    login,
    logout,
    signTypedData,
  ]);

  return null;
}

function LocalHardhatSessionSync() {
  useEffect(() => {
    let active = true;
    const account = getLocalHardhatAccount();
    let cachedToken: string | null = null;

    const connectLocal = async () => {
      try {
        const session = await fetchLocalDevnetSession(account.address);
        if (!active) return;
        cachedToken = session.token;
        syncPrivyBridgeState({
          ready: true,
          authenticated: true,
          user: null,
          wallets: [],
          activeWalletAddress: session.ownerAddress,
          authMethod: "privy-wallet",
          identifier: `hardhat-acct-1 (${session.ownerAddress.slice(0, 6)}...${session.ownerAddress.slice(-4)})`,
          modalOpen: false,
          getAccessToken: async () => cachedToken,
          login: () => {
            void connectLocal();
          },
          logout: async () => {
            cachedToken = null;
            syncPrivyBridgeState({
              ready: true,
              authenticated: false,
              user: null,
              wallets: [],
              activeWalletAddress: null,
              authMethod: "privy-wallet",
              identifier: "",
              modalOpen: false,
              getAccessToken: async () => null,
              login: () => {
                void connectLocal();
              },
              logout: async () => undefined,
              signTypedData: null,
              rawSignTypedData: null,
            });
            void useKyrinStore.getState().hydrate(true);
          },
          signTypedData: null,
          rawSignTypedData: signTypedDataWithLocalHardhatAccount,
        });
        notifyPrivyLoginComplete();
        void useKyrinStore.getState().hydrate(true);
      } catch {
        // Leave unauthenticated if local dev session endpoint is unavailable
      }
    };

    void connectLocal();

    return () => {
      active = false;
    };
  }, []);

  return null;
}

export function KyrinPrivyProvider({ children }: { children: ReactNode }) {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const appId = process.env.NEXT_PUBLIC_PRIVY_APP_ID?.trim() ?? "";
  const mode = process.env.NEXT_PUBLIC_KYRIN_MODE?.trim().toLowerCase() ?? "";

  if (!mounted || mode === "demo" || mode === "mock") {
    return <>{children}</>;
  }

  if (!appId && isLocalHardhatE2EMode()) {
    return (
      <>
        <LocalHardhatSessionSync />
        {children}
      </>
    );
  }

  if (!appId) {
    return <>{children}</>;
  }

  const targetChainId = Number(
    process.env.NEXT_PUBLIC_CHAIN_ID || AEVUM_CHAIN_ID,
  );
  const defaultChain =
    targetChainId === LOCAL_HARDHAT_CHAIN_ID ? localHardhat : aevumTestnet;
  const supportedChains =
    targetChainId === LOCAL_HARDHAT_CHAIN_ID
      ? [localHardhat, aevumTestnet]
      : [aevumTestnet];

  return (
    <PrivyProvider
      appId={appId}
      config={{
        defaultChain,
        supportedChains,
        embeddedWallets: {
          ethereum: {
            createOnLogin: "users-without-wallets",
          },
        },
        appearance: {
          theme: "light",
          accentColor: "#111318",
        },
      }}
    >
      <PrivySessionSync />
      {children}
    </PrivyProvider>
  );
}
