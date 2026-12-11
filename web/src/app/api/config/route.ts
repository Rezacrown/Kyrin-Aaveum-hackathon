import { NextResponse } from "next/server";
import { cardVaultAbi, getChainMeta } from "@kyrin/core";
import { ensureServerReady, errorToResponse } from "@/server/config";
import { getSupportedAssetsList } from "@/server/queries";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { config, db, publicClient } = await ensureServerReady();
    const [feeBps, maxFeeBps, assets] = await Promise.all([
      publicClient.readContract({
        address: config.cardVaultAddress,
        abi: cardVaultAbi,
        functionName: "feeBps",
      }),
      publicClient.readContract({
        address: config.cardVaultAddress,
        abi: cardVaultAbi,
        functionName: "MAX_FEE_BPS",
      }),
      getSupportedAssetsList(db),
    ]);

    const chainMeta = getChainMeta(config.chainId);

    return NextResponse.json({
      chainId: config.chainId,
      networkName: chainMeta?.chain.name ?? `Chain ${config.chainId}`,
      rpcUrl: config.rpcUrl,
      explorerUrl: config.explorerUrl,
      explorerApiUrl: config.explorerApiUrl,
      deployBlock: config.deployBlock.toString(),
      contracts: {
        tUSD8: config.tusd8Address,
        cardVault: config.cardVaultAddress,
        merchantRegistry: config.merchantRegistryAddress,
        ecdsaVerifier: config.ecdsaVerifierAddress,
      },
      feeBps: Number(feeBps),
      maxFeeBps: Number(maxFeeBps),
      supportedAssets: assets.map((a) => ({
        chainId: a.chainId,
        tokenAddress: a.tokenAddress,
        symbol: a.symbol,
        name: a.name,
        networkName: a.networkName,
        decimals: a.decimals,
        supportsEip3009: a.supportsEip3009,
        supportsEip2612: a.supportsEip2612,
        status: a.status,
      })),
    });
  } catch (err) {
    return errorToResponse(err);
  }
}
