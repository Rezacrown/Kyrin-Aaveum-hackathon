import { getAddress, type Address, type Hex } from "viem";
import { privateKeyToAccount } from "viem/accounts";
import { LOCAL_HARDHAT_CHAIN_ID } from "@kyrin/core";
import type { TypedDataInput } from "./privyBridge";

/**
 * Local Hardhat browser signer strictly gated for LOCAL HARDHAT CHAIN 31337 E2E
 * testing when NODE_ENV !== "production" && NEXT_PUBLIC_KYRIN_LOCAL_E2E === "1".
 * Reads the test account key exclusively from NEXT_PUBLIC_KYRIN_LOCAL_SIGNER_KEY
 * (never hardcoded in source or bundled in production builds).
 */
export function isLocalHardhatE2EMode(): boolean {
  if (process.env.NODE_ENV === "production") return false;
  return (
    process.env.NEXT_PUBLIC_KYRIN_LOCAL_E2E === "1" &&
    Number(process.env.NEXT_PUBLIC_CHAIN_ID) === LOCAL_HARDHAT_CHAIN_ID &&
    /^0x[a-fA-F0-9]{64}$/.test(
      process.env.NEXT_PUBLIC_KYRIN_LOCAL_SIGNER_KEY?.trim() ?? "",
    )
  );
}

export function getLocalHardhatAccount() {
  if (!isLocalHardhatE2EMode()) {
    throw new Error("Local Hardhat E2E signer is disabled in this environment.");
  }
  const key = process.env.NEXT_PUBLIC_KYRIN_LOCAL_SIGNER_KEY!.trim() as Hex;
  return privateKeyToAccount(key);
}

export async function fetchLocalDevnetSession(
  ownerAddress: Address,
): Promise<{ ownerAddress: Address; token: string }> {
  const res = await fetch(
    `/api/dev/local-session?address=${encodeURIComponent(getAddress(ownerAddress))}`,
    {
      method: "GET",
      headers: { Accept: "application/json" },
      cache: "no-store",
    },
  );
  if (!res.ok) {
    throw new Error("Local Hardhat devnet session endpoint is unavailable.");
  }
  const data = (await res.json()) as { ownerAddress: Address; token: string };
  return {
    ownerAddress: getAddress(data.ownerAddress),
    token: data.token,
  };
}

export async function signTypedDataWithLocalHardhatAccount(
  typedData: TypedDataInput,
): Promise<Hex> {
  const account = getLocalHardhatAccount();
  return account.signTypedData(
    typedData as Parameters<typeof account.signTypedData>[0],
  );
}
