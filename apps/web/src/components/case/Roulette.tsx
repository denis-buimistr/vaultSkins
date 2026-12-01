'use client';

import { pickWeighted } from '@vault/shared';
import { useEffect, useRef, useState } from 'react';
import type { CaseItem, Item } from '@/lib/types';

const CARD = 128;
const GAP = 8;
const STRIDE = CARD + GAP;
const LENGTH = 64;
const WIN_INDEX = 56;

export interface Reel {
  items: Item[];
  /** Fraction of a card width (-0.35..0.35) the marker lands away from the card centre. */
  jitter: number;
}

/**
 * Builds a reel for an already-decided result. Filler items are sampled with the case's
 * real odds — no artificial near-misses. Call from an event handler (uses Math.random).
 */
export function buildReel(items: CaseItem[], winner: Item): Reel {
  const weights = items.map((i) => i.weight);
  const list: Item[] = [];
  for (let k = 0; k < LENGTH; k++) list.push(items[pickWeighted(weights, Math.random())].item);
  list[WIN_INDEX] = winner;
  return { items: list, jitter: (Math.random() - 0.5) * 0.7 };
}

/** Horizontal reel that reveals a server-decided result. Mount with a new `key` for every spin. */
export function Roulette({ reel, durationMs, onDone }: { reel: Reel; durationMs: number; onDone: () => void }) {
  const wrap = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState(0);
  const [animating, setAnimating] = useState(false);

  useEffect(() => {
    const width = wrap.current?.clientWidth ?? 800;
    const target = WIN_INDEX * STRIDE + CARD / 2 - width / 2 + reel.jitter * CARD;
    const raf = requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        setAnimating(true);
        setOffset(target);
      }),
    );
    const timer = setTimeout(onDone, durationMs + 150);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
    };
    // run once per mount — the parent remounts the reel for every spin
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div ref={wrap} className="relative h-40 overflow-hidden rounded-2xl border hairline bg-ink-900">
      <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-24 bg-gradient-to-r from-ink-900 to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-24 bg-gradient-to-l from-ink-900 to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 left-1/2 z-20 w-0.5 -translate-x-1/2 bg-lime shadow-[0_0_14px_var(--color-lime)]" />
      <div className="pointer-events-none absolute top-0 left-1/2 z-20 size-0 -translate-x-1/2 border-x-8 border-t-8 border-x-transparent border-t-lime" />
      <div className="pointer-events-none absolute bottom-0 left-1/2 z-20 size-0 -translate-x-1/2 border-x-8 border-b-8 border-x-transparent border-b-lime" />
      <div
        className="flex h-full items-center will-change-transform"
        style={{
          gap: GAP,
          transform: `translate3d(${-offset}px,0,0)`,
          transition: animating ? `transform ${durationMs}ms cubic-bezier(0.1, 0.75, 0.12, 1)` : 'none',
        }}
      >
        {reel.items.map((it, i) => (
          <div key={i} className="relative flex h-32 shrink-0 flex-col items-center justify-center overflow-hidden rounded-xl border border-ink-700 bg-ink-850" style={{ width: CARD }}>
            <div className="absolute inset-0 opacity-35" style={{ background: `radial-gradient(70% 70% at 50% 100%, ${it.rarityColor}, transparent)` }} />
            <div className="absolute inset-x-0 bottom-0 h-1" style={{ background: it.rarityColor }} />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={it.imageUrl} alt="" className="relative h-16 object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.6)]" />
            <div className="relative mt-1 w-full truncate px-2 text-center text-[10px] text-ink-300">{it.skin ?? it.name}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
