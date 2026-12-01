import { describe, expect, it } from 'vitest';
import { computeRoll, hashServerSeed, pickWeighted, rollToTicket, verifyCaseOpening } from './fairness';

describe('fairness', () => {
  it('hashes server seed with sha256 (known vector)', () => {
    expect(hashServerSeed('abc')).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
  });

  it('roll is deterministic and in [0,1)', () => {
    const a = computeRoll('server', 'client', 1);
    const b = computeRoll('server', 'client', 1);
    expect(a).toBe(b);
    expect(a).toBeGreaterThanOrEqual(0);
    expect(a).toBeLessThan(1);
    expect(computeRoll('server', 'client', 2)).not.toBe(a);
    expect(computeRoll('server', 'client', 1, 1)).not.toBe(a);
  });

  it('rejects invalid nonce', () => {
    expect(() => computeRoll('s', 'c', -1)).toThrow();
    expect(() => computeRoll('s', 'c', 1.5)).toThrow();
  });

  it('pickWeighted maps tickets to cumulative ranges', () => {
    const w = [10, 20, 70];
    expect(pickWeighted(w, 0)).toBe(0);
    expect(pickWeighted(w, 0.0999)).toBe(0);
    expect(pickWeighted(w, 0.1)).toBe(1);
    expect(pickWeighted(w, 0.2999)).toBe(1);
    expect(pickWeighted(w, 0.3)).toBe(2);
    expect(pickWeighted(w, 0.999999)).toBe(2);
    expect(() => pickWeighted(w, 1)).toThrow();
    expect(() => pickWeighted([0, 0], 0.5)).toThrow();
    expect(() => pickWeighted([1.5], 0.5)).toThrow();
  });

  it('rollToTicket is 1-based', () => {
    expect(rollToTicket(0, 100)).toBe(1);
    expect(rollToTicket(0.999, 100)).toBe(100);
  });

  it('verifyCaseOpening detects a tampered seed', () => {
    const serverSeed = 'my-secret-seed';
    const ok = verifyCaseOpening({ serverSeed, serverSeedHash: hashServerSeed(serverSeed), clientSeed: 'x', nonce: 5, weights: [1, 1] });
    expect(ok.valid).toBe(true);
    const bad = verifyCaseOpening({ serverSeed: 'other', serverSeedHash: hashServerSeed(serverSeed), clientSeed: 'x', nonce: 5, weights: [1, 1] });
    expect(bad.valid).toBe(false);
  });

  it('distribution matches weights (chi-square, 200k rolls)', () => {
    const weights = [799200, 159800, 32000, 6400, 2600];
    const total = weights.reduce((a, b) => a + b, 0);
    const counts = new Array(weights.length).fill(0);
    const n = 200_000;
    for (let i = 0; i < n; i++) counts[pickWeighted(weights, computeRoll('seed-for-stats', 'client', i))]++;
    let chi2 = 0;
    for (let i = 0; i < weights.length; i++) {
      const expected = (weights[i] / total) * n;
      chi2 += (counts[i] - expected) ** 2 / expected;
    }
    // df = 4, p = 0.001 critical value ≈ 18.47
    expect(chi2).toBeLessThan(18.47);
  });
});
