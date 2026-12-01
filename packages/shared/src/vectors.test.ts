import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { computeRoll, hashServerSeed, pickWeighted } from './fairness';

// Vectors generated with node:crypto (independent implementation) and also verified by the Java API tests.
const data = JSON.parse(readFileSync(join(__dirname, '../test-vectors/fairness.json'), 'utf8')) as {
  weights: number[];
  vectors: { serverSeed: string; serverSeedHash: string; clientSeed: string; nonce: number; roll: number; index: number }[];
};

describe('shared fairness vectors', () => {
  it.each(data.vectors)('matches vector nonce=$nonce seed=$serverSeed', (v) => {
    expect(hashServerSeed(v.serverSeed)).toBe(v.serverSeedHash);
    const roll = computeRoll(v.serverSeed, v.clientSeed, v.nonce);
    expect(roll).toBe(v.roll);
    expect(pickWeighted(data.weights, roll)).toBe(v.index);
  });
});
