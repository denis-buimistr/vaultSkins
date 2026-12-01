'use client';

import clsx from 'clsx';
import Link from 'next/link';
import type { CaseSummary } from '@/lib/types';
import { money } from '@/lib/format';
import { parseTheme } from '@/lib/theme';
import { CaseArt } from './CaseArt';

const BADGE_TONE: Record<string, string> = {
  HOT: 'bg-brass text-ink-950',
  ELITE: 'bg-gradient-to-r from-[#f0abfc] to-[#a78bfa] text-ink-950',
  NEW: 'bg-lime text-ink-950',
};

/** Case tile: name on top, cover art in the middle, price tab at the bottom. */
export function CaseCard({ c, locale }: { c: CaseSummary; locale: string }) {
  const theme = parseTheme(c.theme);
  const glow = theme?.primary ?? '#2f8cff';
  return (
    <Link
      href={`/case/${c.slug}`}
      className="group relative flex flex-col items-center overflow-hidden rounded-[22px] border border-white/10 bg-gradient-to-b from-ink-800 to-ink-900 pt-3 transition duration-300 hover:-translate-y-1.5 hover:border-white/25"
      style={{ boxShadow: `inset 0 1px 0 rgb(255 255 255 / 0.06)` }}
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-70 transition duration-500 group-hover:opacity-100"
        style={{ background: `radial-gradient(85% 60% at 50% 45%, ${glow}38, transparent 72%)` }}
      />
      <div className="pointer-events-none absolute inset-x-6 top-0 h-px" style={{ background: `linear-gradient(90deg, transparent, ${glow}, transparent)` }} />

      {c.badge && (
        <span className={clsx('absolute top-2.5 left-2.5 z-10 rounded-md px-1.5 py-0.5 font-mono text-[9px] font-bold tracking-wider', BADGE_TONE[c.badge] ?? 'bg-white/15 text-white')}>
          {c.badge}
        </span>
      )}

      <div className="relative z-[1] w-full truncate px-3 text-center font-display text-[13px] font-semibold tracking-wide sm:text-sm">{c.name}</div>

      <div className="relative flex h-32 w-full items-center justify-center sm:h-40">
        {theme ? (
          <CaseArt theme={theme} itemImage={c.imageUrl} className="h-full w-[92%] transition duration-500 group-hover:-translate-y-1.5 group-hover:scale-[1.06]" />
        ) : (
          <>
            <div className="absolute bottom-4 h-5 w-2/3 rounded-[50%] bg-black/50 blur-md" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={c.imageUrl}
              alt={c.name}
              loading="lazy"
              className="relative max-h-28 max-w-[82%] object-contain drop-shadow-[0_16px_22px_rgba(0,0,0,0.6)] transition duration-500 group-hover:-translate-y-1.5 group-hover:scale-110 sm:max-h-32"
            />
          </>
        )}
      </div>

      {/* price tab */}
      <div className="relative mt-auto w-[64%]">
        <div
          className="flex h-9 items-center justify-center font-mono text-sm font-bold text-ink-100 tabular transition duration-300 group-hover:text-ink-950"
          style={{ clipPath: 'polygon(14% 0, 86% 0, 100% 100%, 0 100%)' }}
        >
          <span className="absolute inset-0 bg-ink-950/70 transition duration-300 group-hover:bg-lime" />
          <span className="relative">{money(c.priceCents, locale)}</span>
        </div>
      </div>
    </Link>
  );
}
