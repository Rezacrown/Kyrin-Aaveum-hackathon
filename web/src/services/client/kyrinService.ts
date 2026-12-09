import type { KyrinGatewayAdapter } from "../kyrinAdapter";
import { createMockKyrinAdapter } from "./mockKyrinAdapter";

/**
 * Single swap point for Kyrin Gateway operations.
 * Phase 1 resolves via localStorage-backed mock adapter; Phase 2 replaces with live Privy + Relayer + Aevum RPC adapter.
 */
export const kyrinService: KyrinGatewayAdapter = createMockKyrinAdapter();
