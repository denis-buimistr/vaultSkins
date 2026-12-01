import { hmac } from '@noble/hashes/hmac';
import { sha256 } from '@noble/hashes/sha256';
import { bytesToHex, utf8ToBytes } from '@noble/hashes/utils';

/**
 * Provably fair scheme.
 *
 *  1. Server generates a random `serverSeed` and publishes `sha256(serverSeed)` before any game.
 *  2. User sets a `clientSeed` (any string).
 *  3. Every game uses an incrementing `nonce`.
 *  4. roll = HMAC_SHA256(key = serverSeed, msg = `${clientSeed}:${nonce}:${cursor}`)
 *     first 13 hex chars (52 bits) / 2^52  ->  float in [0, 1).
 *  5. When the user rotates seeds the old `serverSeed` is revealed, so every past
 *     game can be recomputed independently.
 */

const TWO_POW_52 = 2 ** 52;

export function sha256Hex(input: string): string {
  return bytesToHex(sha256(utf8ToBytes(input)));
}

export function hashServerSeed(serverSeed: string): string {
  return sha256Hex(serverSeed);
}

export function hmacHex(key: string, message: string): string {
  return bytesToHex(hmac(sha256, utf8ToBytes(key), utf8ToBytes(message)));
}

export function computeRoll(serverSeed: string, clientSeed: string, nonce: number, cursor = 0): number {
  if (!Number.isInteger(nonce) || nonce < 0) throw new Error('nonce must be a non-negative integer');
  const digest = hmacHex(serverSeed, `${clientSeed}:${nonce}:${cursor}`);
  const int = parseInt(digest.slice(0, 13), 16);
  return int / TWO_POW_52;
}

/**
 * Picks an index from integer weights using a roll in [0,1).
 * Deterministic: same weights + roll always yield the same index.
 */
export function pickWeighted(weights: readonly number[], roll: number): number {
  if (roll < 0 || roll >= 1) throw new Error('roll must be in [0,1)');
  let total = 0;
  for (const w of weights) {
    if (!Number.isInteger(w) || w < 0) throw new Error('weights must be non-negative integers');
    total += w;
  }
  if (total <= 0) throw new Error('total weight must be positive');
  const ticket = Math.floor(roll * total);
  let acc = 0;
  for (let i = 0; i < weights.length; i++) {
    acc += weights[i];
    if (ticket < acc) return i;
  }
  return weights.length - 1;
}

/** Ticket number shown to users (1..total) for transparency. */
export function rollToTicket(roll: number, totalWeight: number): number {
  return Math.floor(roll * totalWeight) + 1;
}

export interface VerifyCaseInput {
  serverSeed: string;
  serverSeedHash: string;
  clientSeed: string;
  nonce: number;
  weights: number[];
}

export function verifyCaseOpening(input: VerifyCaseInput): { valid: boolean; roll: number; index: number } {
  const valid = hashServerSeed(input.serverSeed) === input.serverSeedHash.toLowerCase();
  const roll = computeRoll(input.serverSeed, input.clientSeed, input.nonce);
  return { valid, roll, index: pickWeighted(input.weights, roll) };
}
