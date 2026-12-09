import type {
  Charge,
  GuardrailErrorCode,
  KyrinAppSnapshot,
  MoneyFlowEntry,
  SettleChargeRequest,
  SettleChargeResult,
  VirtualCard,
  WebhookDelivery,
} from "../../types/kyrin";
import {
  formatTusd8,
  normalizeHandle,
  quotePlatformFee,
} from "../../utils/currency";

export function randomHex(bytes: number): string {
  const chars = "0123456789abcdef";
  let out = "0x";
  for (let i = 0; i < bytes * 2; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

export function shortId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function recordDeclinedAttempt(
  state: KyrinAppSnapshot,
  writeState: (next: KyrinAppSnapshot) => void,
  params: {
    charge: Charge;
    card?: VirtualCard;
    errorCode: GuardrailErrorCode;
    reasonHuman: string;
  }
): SettleChargeResult {
  const declinedEntry: MoneyFlowEntry = {
    id: shortId("flow"),
    kind: "CHARGE_DECLINED",
    status: "DECLINED",
    timestamp: new Date().toISOString(),
    cardId: params.card?.id,
    cardLabel: params.card?.label,
    cardType: params.card?.cardType,
    merchantHandle: params.charge.merchantHandle,
    chargeId: params.charge.chargeId,
    subtotalBaseUnits: params.charge.subtotalBaseUnits,
    platformFeeBaseUnits: params.charge.platformFeeBaseUnits,
    totalBaseUnits: params.charge.totalBaseUnits,
    errorCode: params.errorCode,
    reasonHuman: params.reasonHuman,
  };
  state.moneyFlow.unshift(declinedEntry);
  writeState(state);
  return {
    ok: false,
    errorCode: params.errorCode,
    reasonHuman: params.reasonHuman,
    declinedEntry,
  };
}

/**
 * Mirrors Solidity CardVault.settleCharge verification order deterministically.
 */
export function executeMockSettlement(
  state: KyrinAppSnapshot,
  input: SettleChargeRequest,
  writeState: (next: KyrinAppSnapshot) => void
): SettleChargeResult {
  const charge = state.charges.find((c) => c.chargeId === input.chargeId);
  if (!charge) throw new Error("Charge not found.");

  const card = state.cards.find((c) => c.id === input.cardId);

  if (charge.status === "SETTLED") {
    return recordDeclinedAttempt(state, writeState, {
      charge,
      card,
      errorCode: "ChargeAlreadySettled",
      reasonHuman: `Charge ${charge.chargeId} already settled on-chain; replay blocked.`,
    });
  }

  if (Date.parse(charge.expiresAt) <= Date.now()) {
    charge.status = "EXPIRED";
    return recordDeclinedAttempt(state, writeState, {
      charge,
      card,
      errorCode: "QuoteExpired",
      reasonHuman: "Merchant ChargeQuote has expired. Request a new Charge.",
    });
  }

  if (!card) throw new Error("Virtual Card not found.");

  if (card.revoked) {
    return recordDeclinedAttempt(state, writeState, {
      charge,
      card,
      errorCode: "CardRevoked",
      reasonHuman: `${card.label} is permanently REVOKED. Zero funds left Treasury.`,
    });
  }

  if (card.frozen) {
    return recordDeclinedAttempt(state, writeState, {
      charge,
      card,
      errorCode: "CardFrozen",
      reasonHuman: `${card.label} is currently FROZEN. Unfreeze it in Wallet to approve.`,
    });
  }

  if (card.expiresAt && Date.parse(card.expiresAt) <= Date.now()) {
    return recordDeclinedAttempt(state, writeState, {
      charge,
      card,
      errorCode: "CardExpired",
      reasonHuman: `${card.label} is EXPIRED. Issue a fresh Virtual Card.`,
    });
  }

  const handleLower = normalizeHandle(charge.merchantHandle);
  if (card.allowlistEnabled && !card.merchantAllowlist.includes(handleLower)) {
    return recordDeclinedAttempt(state, writeState, {
      charge,
      card,
      errorCode: "MerchantNotAllowed",
      reasonHuman: `Merchant @${handleLower} is outside this card's allowlist (${card.merchantAllowlist.map((h) => `@${h}`).join(", ")}).`,
    });
  }

  const subtotal = BigInt(charge.subtotalBaseUnits);
  const fee = quotePlatformFee(subtotal, state.treasury.feeBps);
  const maxFee = BigInt(input.maxFeeBaseUnits);
  if (fee > maxFee) {
    return recordDeclinedAttempt(state, writeState, {
      charge,
      card,
      errorCode: "FeeExceedsMax",
      reasonHuman: `Platform fee ${formatTusd8(fee)} tUSD8 exceeds intent.maxFee bound.`,
    });
  }

  const total = subtotal + fee;
  const maxPerTx = BigInt(card.maxPerTxBaseUnits);
  if (maxPerTx > 0n && total > maxPerTx) {
    return recordDeclinedAttempt(state, writeState, {
      charge,
      card,
      errorCode: "MaxPerTxExceeded",
      reasonHuman: `Max per-tx cap reached: payment needs ${formatTusd8(total)} tUSD8, card limit is ${formatTusd8(maxPerTx)} tUSD8.`,
    });
  }

  const dailyLimit = BigInt(card.dailyLimitBaseUnits);
  const spentToday = BigInt(card.spentTodayBaseUnits);
  if (dailyLimit > 0n && spentToday + total > dailyLimit) {
    const remaining = dailyLimit > spentToday ? dailyLimit - spentToday : 0n;
    return recordDeclinedAttempt(state, writeState, {
      charge,
      card,
      errorCode: "DailyLimitExceeded",
      reasonHuman: `Daily limit reached: payment needs ${formatTusd8(total)} tUSD8, only ${formatTusd8(remaining)} tUSD8 remains today.`,
    });
  }

  const totalLimit = BigInt(card.totalLimitBaseUnits);
  const totalSpent = BigInt(card.totalSpentBaseUnits);
  if (totalLimit > 0n && totalSpent + total > totalLimit) {
    const remaining = totalLimit > totalSpent ? totalLimit - totalSpent : 0n;
    return recordDeclinedAttempt(state, writeState, {
      charge,
      card,
      errorCode: "TotalLimitExceeded",
      reasonHuman: `Lifetime card cap reached: only ${formatTusd8(remaining)} tUSD8 remains on ${card.label}.`,
    });
  }

  const treasuryBal = BigInt(state.treasury.vaultBalanceBaseUnits);
  if (treasuryBal < total) {
    return recordDeclinedAttempt(state, writeState, {
      charge,
      card,
      errorCode: "InsufficientTreasuryBalance",
      reasonHuman: `Insufficient Treasury balance: payment requires ${formatTusd8(total)} tUSD8, Treasury holds ${formatTusd8(treasuryBal)} tUSD8.`,
    });
  }

  const nowIso = new Date().toISOString();
  const txHash = randomHex(32);

  state.treasury.vaultBalanceBaseUnits = (treasuryBal - total).toString();
  card.spentTodayBaseUnits = (spentToday + total).toString();
  card.totalSpentBaseUnits = (totalSpent + total).toString();
  card.spendNonce += 1;

  charge.status = "SETTLED";
  charge.settledAt = nowIso;
  charge.txHash = txHash;
  charge.cardId = card.id;
  charge.cardType = card.cardType;
  charge.cardLabel = card.label;

  const entry: MoneyFlowEntry = {
    id: shortId("flow"),
    kind: "CHARGE_SETTLED",
    status: "SETTLED",
    timestamp: nowIso,
    cardId: card.id,
    cardLabel: card.label,
    cardType: card.cardType,
    merchantHandle: charge.merchantHandle,
    chargeId: charge.chargeId,
    subtotalBaseUnits: subtotal.toString(),
    platformFeeBaseUnits: fee.toString(),
    totalBaseUnits: total.toString(),
    txHash,
  };
  state.moneyFlow.unshift(entry);

  let webhook: WebhookDelivery | undefined;
  if (
    state.merchant &&
    state.merchant.webhookUrl &&
    handleLower === state.merchant.handle
  ) {
    webhook = {
      id: shortId("wh"),
      chargeId: charge.chargeId,
      event: "charge.settled",
      url: state.merchant.webhookUrl,
      httpStatus: 200,
      signatureHeader: `sha256=${randomHex(16).slice(2)}`,
      deliveredAt: nowIso,
    };
    state.webhooks.unshift(webhook);
  }

  writeState(state);
  return { ok: true, charge, card, treasury: state.treasury, entry, webhook };
}
