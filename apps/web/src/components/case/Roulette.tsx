'use client';

import { pickWeighted } from '@vault/shared';
import { useEffect, useRef, useState } from 'react';
import { sfx } from '@/lib/sound';
import type { CaseItem, Item } from '@/lib/types';

const GAP = 8;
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
export function Roulette({ reel, durationMs, onDone, compact }: { reel: Reel; durationMs: number; onDone: () => void; compact?: boolean }) {
  const wrap = useRef<HTMLDivElement>(null);
  const strip = useRef<HTMLDivElement>(null);
  const [card, setCard] = useState(compact ? 96 : 132);
  const [offset, setOffset] = useState(0);
  const [animating, setAnimating] = useState(false);
  const [landed, setLanded] = useState(false);

  useEffect(() => {
    let tickRaf = 0;
    let lastIndex = -1;
    const raf = requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const width = wrap.current?.clientWidth ?? 800;
        const c = compact ? (width < 420 ? 84 : 96) : width < 560 ? 104 : 132;
        const stride = c + GAP;
        setCard(c);
        setAnimating(true);
        setOffset(WIN_INDEX * stride + c / 2 - width / 2 + reel.jitter * c);
        // tick each time a card crosses the marker
        const loop = () => {
          const el = strip.current;
          if (el) {
            const m = new DOMMatrixReadOnly(getComputedStyle(el).transform);
            const idx = Math.floor((-m.m41 + width / 2) / stride);
            if (idx !== lastIndex) {
              if (lastIndex !== -1) sfx.tick();
              lastIndex = idx;
            }
          }
          tickRaf = requestAnimationFrame(loop);
        };
        tickRaf = requestAnimationFrame(loop);
      }),
    );
    const timer = setTimeout(() => {
      cancelAnimationFrame(tickRaf);
      setLanded(true);
      onDone();
    }, durationMs + 200);
    return () => {
      cancelAnimationFrame(raf);
      cancelAnimationFrame(tickRaf);
      clearTimeout(timer);
    };
    // run once per mount — the parent remounts the reel for every spin
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div ref={wrap} className={`relative overflow-hidden rounded-3xl border hairline bg-ink-950/70 ${compact ? 'h-32' : 'h-40 sm:h-48'}`}>
      <div className="grid-lines pointer-events-none absolute inset-0 opacity-60" />
      <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-16 bg-gradient-to-r from-ink-950 to-transparent sm:w-28" />
      <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-16 bg-gradient-to-l from-ink-950 to-transparent sm:w-28" />
      <div className="pointer-events-none absolute inset-y-3 left-1/2 z-20 w-[3px] -translate-x-1/2 rounded-full bg-lime shadow-[0_0_18px_4px_rgb(200_255_61/0.6)]" />
      <div className="pointer-events-none absolute top-0 left-1/2 z-20 size-0 -translate-x-1/2 border-x-[9px] border-t-[11px] border-x-transparent border-t-lime" />
      <div className="pointer-events-none absolute bottom-0 left-1/2 z-20 size-0 -translate-x-1/2 border-x-[9px] border-b-[11px] border-x-transparent border-b-lime" />
      <div
        ref={strip}
        className="flex h-full items-center will-change-transform"
        style={{
          gap: GAP,
          transform: `translate3d(${-offset}px,0,0)`,
          transition: animating ? `transform ${durationMs}ms cubic-bezier(0.08, 0.8, 0.1, 1)` : 'none',
        }}
      >
        {reel.items.map((it, i) => {
          const win = landed && i === WIN_INDEX;
          return (
            <div
              key={i}
              className={`relative flex shrink-0 flex-col items-center justify-center overflow-hidden rounded-2xl border bg-ink-850 transition duration-500 ${compact ? 'h-24' : 'h-32 sm:h-36'} ${
                win ? 'scale-105 border-white/40' : landed ? 'border-white/[0.04] opacity-40' : 'border-white/[0.07]'
              }`}
              style={{ width: card, boxShadow: win ? `0 0 40px -4px ${it.rarityColor}` : undefined }}
            >
              <div className="absolute inset-0 opacity-40" style={{ background: `radial-gradient(75% 75% at 50% 100%, ${it.rarityColor}, transparent 70%)` }} />
              <div className="absolute inset-x-0 bottom-0 h-1" style={{ background: it.rarityColor }} />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={it.imageUrl} alt="" className={`relative object-contain drop-shadow-[0_6px_10px_rgba(0,0,0,0.6)] ${compact ? 'h-12' : 'h-16 sm:h-20'}`} />
              <div className="relative mt-1 w-full truncate px-2 text-center text-[10px] text-ink-300">{it.skin ?? it.name}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
