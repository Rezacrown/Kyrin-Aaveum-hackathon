import { isLocalHardhatE2EMode } from "@/integrations/privy/localHardhatBridge";
import type { KyrinGatewayAdapter } from "../kyrinAdapter";
import { createLiveKyrinAdapter } from "./liveKyrinAdapter";
import { createMockKyrinAdapter } from "./mockKyrinAdapter";

export function isLiveModeEnabled(): boolean {
  const mode = process.env.NEXT_PUBLIC_KYRIN_MODE?.trim().toLowerCase();
  if (mode === "demo" || mode === "mock") return false;
  if (isLocalHardhatE2EMode()) return true;
  const hasPrivy = Boolean(process.env.NEXT_PUBLIC_PRIVY_APP_ID?.trim());
  if (mode === "live") return hasPrivy;
  return hasPrivy;
}

/**
 * Single swap point for Kyrin Gateway operations.
 * Uses LiveKyrinAdapter when live mode is active, or MockKyrinAdapter in demo/mock mode.
 */
export const kyrinService: KyrinGatewayAdapter = isLiveModeEnabled()
  ? createLiveKyrinAdapter()
  : createMockKyrinAdapter();
