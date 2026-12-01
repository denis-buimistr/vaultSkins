/**
 * Case & upgrade economics. All money values are integer cents, all odds are integer weights.
 */

export interface WeightedPricedItem {
  weight: number;
  priceCents: number;
}

export function totalWeight(items: readonly { weight: number }[]): number {
  return items.reduce((s, i) => s + i.weight, 0);
}

/** Expected value of one opening in cents (float). */
export function expectedValueCents(items: readonly WeightedPricedItem[]): number {
  const total = totalWeight(items);
  if (total <= 0) return 0;
  return items.reduce((s, i) => s + (i.weight / total) * i.priceCents, 0);
}

/** Return-to-player ratio (EV / price). */
export function rtp(items: readonly WeightedPricedItem[], casePriceCents: number): number {
  if (casePriceCents <= 0) return 0;
  return expectedValueCents(items) / casePriceCents;
}

/** Probability in percent with fixed precision, derived from weights. */
export function oddsPercent(weight: number, total: number, digits = 4): number {
  if (total <= 0) return 0;
  return Number(((weight / total) * 100).toFixed(digits));
}

/**
 * Valve's officially disclosed (2017, China) drop rates per rarity tier for weapon cases.
 * Used as the default *shape* for imported official cases.
 */
export const VALVE_TIER_ODDS: Record<string, number> = {
  rarity_rare_weapon: 0.7992, // Mil-Spec
  rarity_mythical_weapon: 0.1598, // Restricted
  rarity_legendary_weapon: 0.032, // Classified
  rarity_ancient_weapon: 0.0064, // Covert
  rare_special: 0.0026, // Knives / gloves
};

export const WEIGHT_SCALE = 1_000_000;

/**
 * Builds integer weights that sum to exactly WEIGHT_SCALE from float probabilities.
 * Uses largest-remainder rounding; every item gets at least 1.
 */
export function probabilitiesToWeights(probs: readonly number[], scale = WEIGHT_SCALE): number[] {
  const sum = probs.reduce((a, b) => a + b, 0);
  if (sum <= 0) throw new Error('probabilities must sum to > 0');
  const raw = probs.map((p) => (p / sum) * scale);
  const weights = raw.map((r) => Math.max(1, Math.floor(r)));
  let diff = scale - weights.reduce((a, b) => a + b, 0);
  const order = raw
    .map((r, i) => ({ i, rem: r - Math.floor(r) }))
    .sort((a, b) => b.rem - a.rem);
  let k = 0;
  while (diff !== 0 && order.length > 0) {
    const idx = order[k % order.length].i;
    if (diff > 0) {
      weights[idx] += 1;
      diff -= 1;
    } else if (weights[idx] > 1) {
      weights[idx] -= 1;
      diff += 1;
    }
    k++;
    if (k > scale * 2) break;
  }
  return weights;
}

/** Case price (cents) needed so that RTP equals `targetRtp`. Rounded up to a "nice" cent value. */
export function priceForTargetRtp(items: readonly WeightedPricedItem[], targetRtp: number): number {
  if (targetRtp <= 0 || targetRtp > 1.5) throw new Error('targetRtp out of range');
  const ev = expectedValueCents(items);
  return Math.max(1, Math.ceil(ev / targetRtp));
}

/**
 * Custom-case weights: probability ∝ price^-alpha. Higher alpha = cheap items dominate.
 * Returns weights; the caller derives the price via priceForTargetRtp.
 */
export function inversePriceWeights(prices: readonly number[], alpha = 1.15): number[] {
  return probabilitiesToWeights(prices.map((p) => 1 / Math.pow(Math.max(p, 1), alpha)));
}

export const UPGRADE_MIN_CHANCE = 0.01;
export const UPGRADE_MAX_CHANCE = 0.8;

/** Upgrade win chance: (stake / target) * (1 - houseEdge), clamped. */
export function upgradeChance(stakeCents: number, targetCents: number, houseEdge: number): number {
  if (stakeCents <= 0 || targetCents <= 0) return 0;
  const raw = (stakeCents / targetCents) * (1 - houseEdge);
  return Math.min(UPGRADE_MAX_CHANCE, Math.max(0, raw));
}

export function isUpgradeAllowed(chance: number): boolean {
  return chance >= UPGRADE_MIN_CHANCE && chance <= UPGRADE_MAX_CHANCE;
}
