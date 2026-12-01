import { describe, expect, it } from 'vitest';
import {
  expectedValueCents,
  inversePriceWeights,
  isUpgradeAllowed,
  oddsPercent,
  priceForTargetRtp,
  probabilitiesToWeights,
  rtp,
  upgradeChance,
  WEIGHT_SCALE,
} from './economy';
import { parseAmountToCents } from './money';

describe('economy', () => {
  it('EV and RTP', () => {
    const items = [
      { weight: 90, priceCents: 100 },
      { weight: 10, priceCents: 1000 },
    ];
    expect(expectedValueCents(items)).toBeCloseTo(190);
    expect(rtp(items, 200)).toBeCloseTo(0.95);
  });

  it('probabilitiesToWeights sums exactly to scale and keeps every item', () => {
    const w = probabilitiesToWeights([0.7992, 0.1598, 0.032, 0.0064, 0.0026, 0.0000001]);
    expect(w.reduce((a, b) => a + b, 0)).toBe(WEIGHT_SCALE);
    expect(Math.min(...w)).toBeGreaterThanOrEqual(1);
  });

  it('priceForTargetRtp hits target', () => {
    const prices = [50, 120, 400, 2500, 15000];
    const weights = inversePriceWeights(prices);
    const items = prices.map((p, i) => ({ priceCents: p, weight: weights[i] }));
    const price = priceForTargetRtp(items, 0.9);
    expect(rtp(items, price)).toBeLessThanOrEqual(0.9);
    expect(rtp(items, price)).toBeGreaterThan(0.89);
  });

  it('oddsPercent', () => {
    expect(oddsPercent(1, 4)).toBe(25);
    expect(oddsPercent(0, 0)).toBe(0);
  });

  it('upgrade chance is clamped and applies house edge', () => {
    expect(upgradeChance(100, 200, 0.1)).toBeCloseTo(0.45);
    expect(upgradeChance(1000, 100, 0.1)).toBe(0.8);
    expect(isUpgradeAllowed(upgradeChance(1, 10000, 0.1))).toBe(false);
    expect(isUpgradeAllowed(0.5)).toBe(true);
  });

  it('parseAmountToCents', () => {
    expect(parseAmountToCents('12.5')).toBe(1250);
    expect(parseAmountToCents('12,05')).toBe(1205);
    expect(parseAmountToCents('1.234')).toBeNull();
    expect(parseAmountToCents('-1')).toBeNull();
  });
});
