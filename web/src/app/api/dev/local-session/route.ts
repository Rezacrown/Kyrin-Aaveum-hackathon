import { createHmac } from "node:crypto";
import { NextResponse } from "next/server";
import { getAddress, isAddress } from "viem";
import { LOCAL_HARDHAT_CHAIN_ID } from "@kyrin/core";
import {
  ensureServerReady,
  errorToResponse,
  requireMasterKey,
} from "@/server/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Public Hardhat deterministic Account #1 — LOCAL CHAIN 31337 DEV/E2E ONLY
const DEFAULT_LOCAL_OWNER = "0x70997970C51812dc3A010C7d01b50e0d17dc79C8";

export async function GET(req: Request) {
  // Triple-lock guard: strictly disabled in production or on any chain other than 31337
  if (
    process.env.NODE_ENV === "production" ||
    process.env.KYRIN_LOCAL_TEST_AUTH !== "1" ||
    Number(process.env.CHAIN_ID) !== LOCAL_HARDHAT_CHAIN_ID
  ) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  try {
    const { config } = await ensureServerReady();
    if (
      !config.localTestAuthEnabled ||
      config.chainId !== LOCAL_HARDHAT_CHAIN_ID
    ) {
      return NextResponse.json({ error: "Not found." }, { status: 404 });
    }

    const url = new URL(req.url);
    const requested = url.searchParams.get("address")?.trim() || DEFAULT_LOCAL_OWNER;
    if (!isAddress(requested)) {
      return NextResponse.json({ error: "Invalid address." }, { status: 400 });
    }

    const ownerAddress = getAddress(requested);
    const masterKey = requireMasterKey(config);
    const mac = createHmac("sha256", masterKey)
      .update(`kyrin_local_test:${ownerAddress}`)
      .digest("hex");

    return NextResponse.json(
      {
        chainId: config.chainId,
        ownerAddress,
        token: `kyrin_local_test:${ownerAddress}:${mac}`,
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    return errorToResponse(err);
  }
}
