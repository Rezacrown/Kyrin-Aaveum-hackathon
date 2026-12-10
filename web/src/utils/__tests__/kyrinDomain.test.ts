import assert from "node:assert/strict";
import test from "node:test";
import { createMockKyrinAdapter } from "../../services/client/mockKyrinAdapter";
import {
  calculateChargeBreakdown,
  formatTusd8,
  parseTusd8,
  quotePlatformFee,
} from "../currency";
import {
  createChargeSchema,
  depositSchema,
  issueCardSchema,
  registerMerchantSchema,
} from "../validation";

test("parseTusd8, formatTusd8, and quotePlatformFee match Solidity CardVault ceiling math", () => {
  assert.equal(parseTusd8("10"), 10_000_000n);
  assert.equal(parseTusd8("10.05"), 10_050_000n);
  assert.equal(parseTusd8("0.000001"), 1n);
  assert.throws(() => parseTusd8("-5"));
  assert.throws(() => parseTusd8("1.1234567"));

  assert.equal(formatTusd8(10_050_000n), "10.05");
  assert.equal(formatTusd8(502_500n), "0.5025");

  // Ceiling division: 1 base unit at 50 bps rounds up to 1 base unit
  assert.equal(quotePlatformFee(1n, 50), 1n);
  assert.equal(quotePlatformFee(10_000_000n, 50), 50_000n);
  assert.equal(quotePlatformFee(10_000_000n, 0), 0n);

  const breakdown = calculateChargeBreakdown(10_000_000n, 50);
  assert.equal(breakdown.subtotalBaseUnits, "10000000");
  assert.equal(breakdown.platformFeeBaseUnits, "50000");
  assert.equal(breakdown.totalBaseUnits, "10050000");
  assert.equal(breakdown.gasTqd, "0");
});

test("Zod v4 validation schemas enforce domain bounds and hierarchy", () => {
  assert.equal(depositSchema.safeParse({ amount: "25.5" }).success, true);
  assert.equal(depositSchema.safeParse({ amount: "0" }).success, false);

  assert.equal(
    registerMerchantSchema.safeParse({
      handle: "@Acme-SaaS",
      payoutAddress: "0x94B2F0118C773A4901E2845C6F1280AA991131F8",
      webhookUrl: "https://api.acmesaas.dev/webhooks/kyrin",
    }).success,
    true
  );

  assert.equal(
    registerMerchantSchema.safeParse({
      handle: "a",
      payoutAddress: "bad",
      webhookUrl: "",
    }).success,
    false
  );

  assert.equal(
    createChargeSchema.safeParse({
      amount: "15.00",
      description: "Pro API Plan",
      expiresInMinutes: 60,
    }).success,
    true
  );

  // Invalid when dailyLimit < maxPerTx
  const invalidCard = issueCardSchema.safeParse({
    label: "Ops Card",
    cardType: "HUMAN",
    signerMode: "OWNER",
    maxPerTx: "50",
    dailyLimit: "25",
    totalLimit: "100",
    expiryDays: "30",
    allowlistEnabled: false,
  });
  assert.equal(invalidCard.success, false);
});

test("mockKyrinAdapter settles valid charges and blocks guardrails without mutating Treasury", async () => {
  const adapter = createMockKyrinAdapter({ latencyMs: 0, persist: false });
  const snap = await adapter.loadSnapshot();
  assert.equal(snap.treasury.vaultBalanceBaseUnits, "485000000");

  // Deposit + Withdraw roundtrip
  const dep = await adapter.depositTreasury("25000000");
  assert.equal(dep.treasury.vaultBalanceBaseUnits, "510000000");
  const wdr = await adapter.withdrawTreasury(
    "25000000",
    snap.session.ownerAddress
  );
  assert.equal(wdr.treasury.vaultBalanceBaseUnits, "485000000");

  // Create & settle a happy-path charge with Human Card
  const { charge } = await adapter.createCharge({
    amountBaseUnits: "10000000", // 10.00 -> total 10.05
    description: "Test Pro Plan",
    expiresInMinutes: 30,
  });

  const settled = await adapter.settleCharge({
    chargeId: charge.chargeId,
    cardId: "card_human_ops",
    maxFeeBaseUnits: charge.platformFeeBaseUnits,
  });
  assert.equal(settled.ok, true);
  if (settled.ok) {
    assert.equal(settled.treasury.vaultBalanceBaseUnits, "474950000");
    assert.equal(settled.charge.status, "SETTLED");
    assert.ok(settled.webhook);
  }

  // Replay guard: ChargeAlreadySettled
  const replay = await adapter.settleCharge({
    chargeId: charge.chargeId,
    cardId: "card_human_ops",
    maxFeeBaseUnits: charge.platformFeeBaseUnits,
  });
  assert.equal(replay.ok, false);
  if (!replay.ok) {
    assert.equal(replay.errorCode, "ChargeAlreadySettled");
  }

  // Guardrail 1: FROZEN card
  const frozenAttempt = await adapter.settleCharge({
    chargeId: "chg_demo_pro_api",
    cardId: "card_human_travel",
    maxFeeBaseUnits: "50000",
  });
  assert.equal(frozenAttempt.ok, false);
  if (!frozenAttempt.ok) assert.equal(frozenAttempt.errorCode, "CardFrozen");

  // Guardrail 2: REVOKED card
  const revokedAttempt = await adapter.settleCharge({
    chargeId: "chg_demo_pro_api",
    cardId: "card_agent_legacy",
    maxFeeBaseUnits: "50000",
  });
  assert.equal(revokedAttempt.ok, false);
  if (!revokedAttempt.ok) assert.equal(revokedAttempt.errorCode, "CardRevoked");

  // Guardrail 3: MaxPerTxExceeded (40.20 > 25.00 limit on card_human_ops)
  const overPerTx = await adapter.settleCharge({
    chargeId: "chg_demo_enterprise",
    cardId: "card_human_ops",
    maxFeeBaseUnits: "200000",
  });
  assert.equal(overPerTx.ok, false);
  if (!overPerTx.ok) assert.equal(overPerTx.errorCode, "MaxPerTxExceeded");

  // Guardrail 4: DailyLimitExceeded via Agent Card (4.02 spent of 5.00 daily limit, try 1.50)
  const overDaily = await adapter.simulateAgentX402Attempt({
    cardId: "card_agent_research",
    merchantHandle: "acmesaas",
    amountBaseUnits: "1500000",
    description: "Large Agent Batch",
  });
  assert.equal(overDaily.ok, false);
  if (!overDaily.ok) assert.equal(overDaily.errorCode, "DailyLimitExceeded");

  // Guardrail 5: MerchantNotAllowed
  const unlistedMerchant = await adapter.simulateAgentX402Attempt({
    cardId: "card_agent_research",
    merchantHandle: "evil-merchant",
    amountBaseUnits: "500000",
    description: "Unlisted Endpoint",
  });
  assert.equal(unlistedMerchant.ok, false);
  if (!unlistedMerchant.ok) {
    assert.equal(unlistedMerchant.errorCode, "MerchantNotAllowed");
  }

  // Guardrail 6: InsufficientTreasuryBalance on unlimited newly issued card
  const { card: uncapped } = await adapter.issueCard({
    label: "Uncapped Card",
    cardType: "HUMAN",
    signerAddress: snap.session.ownerAddress,
    maxPerTxBaseUnits: "0",
    dailyLimitBaseUnits: "0",
    totalLimitBaseUnits: "0",
    expiresAt: null,
    allowlistEnabled: false,
    merchantAllowlist: [],
  });
  const bigCharge = await adapter.createCharge({
    amountBaseUnits: "500000000", // 500.00 > 474.95 remaining
    description: "Huge Invoice",
    expiresInMinutes: 30,
  });
  const insufficient = await adapter.settleCharge({
    chargeId: bigCharge.charge.chargeId,
    cardId: uncapped.id,
    maxFeeBaseUnits: bigCharge.charge.platformFeeBaseUnits,
  });
  assert.equal(insufficient.ok, false);
  if (!insufficient.ok) {
    assert.equal(insufficient.errorCode, "InsufficientTreasuryBalance");
  }

  // Confirm Treasury remained 474.95 across every single declined guardrail
  const finalSnap = await adapter.loadSnapshot();
  assert.equal(finalSnap.treasury.vaultBalanceBaseUnits, "474950000");
});
