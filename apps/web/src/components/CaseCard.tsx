import clsx from 'clsx';
import Link from 'next/link';
import type { CaseSummary } from '@/lib/types';
import { money } from '@/lib/format';

const CATEGORY_GLOW: Record<string, string> = {
  premium: '242 181 68',
  featured: '139 92 255',
  budget: '61 224 255',
  official: '200 255 61',
};

export function CaseCard({ c, locale, rtpLabel, itemsLabel }: { c: CaseSummary; locale: string; rtpLabel: string; itemsLabel: string }) {
  const glow = CATEGORY_GLOW[c.category] ?? '200 255 61';
  const premium = c.category === 'premium';
  return (
    <Link
      href={`/case/${c.slug}`}
      className={clsx(
        'group relative flex flex-col overflow-hidden rounded-3xl border bg-ink-900/80 p-3 transition duration-300 hover:-translate-y-1.5',
        premium ? 'border-brass/25 hover:border-brass/60' : 'border-white/[0.07] hover:border-white/20',
      )}
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-60 transition duration-500 group-hover:opacity-100"
        style={{ background: `radial-gradient(90% 70% at 50% 15%, rgb(${glow} / 0.22), transparent 70%)` }}
      />
      <div className="grid-lines pointer-events-none absolute inset-0 opacity-50" />
      <div className="pointer-events-none absolute -top-24 left-1/2 size-56 -translate-x-1/2 rounded-full border border-white/[0.05] transition duration-700 group-hover:scale-110" />

      <div className="relative flex items-start justify-between">
        {c.badge ? (
          <span className={clsx('rounded-lg px-2 py-0.5 font-mono text-[10px] font-bold tracking-wider', c.badge === 'HOT' ? 'bg-brass text-ink-950' : 'bg-lime text-ink-950')}>{c.badge}</span>
        ) : (
          <span />
        )}
        <span className="rounded-lg bg-black/40 px-1.5 py-0.5 font-mono text-[10px] text-ink-300 backdrop-blur" title={rtpLabel}>
          {rtpLabel} {(c.rtp * 100).toFixed(1)}%
        </span>
      </div>

      <div className="relative flex h-32 items-center justify-center sm:h-40">
        <div className="absolute bottom-3 h-6 w-2/3 rounded-[50%] bg-black/60 blur-md transition duration-500 group-hover:w-1/2 group-hover:opacity-70" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={c.imageUrl}
          alt={c.name}
          loading="lazy"
          className="relative max-h-28 max-w-[88%] object-contain drop-shadow-[0_18px_24px_rgba(0,0,0,0.6)] transition duration-500 group-hover:-translate-y-2 group-hover:scale-110 group-hover:-rotate-3 sm:max-h-36"
        />
      </div>

      <div className="relative mt-1 space-y-2">
        <div className="min-w-0">
          <div className="truncate font-display text-[13px] font-semibold tracking-wide sm:text-sm">{c.name}</div>
          <div className="text-[11px] text-ink-400">{itemsLabel}</div>
        </div>
        <div
          className={clsx(
            'shine flex h-9 items-center justify-center rounded-2xl font-mono text-sm font-bold tabular transition',
            'bg-white/[0.05] text-ink-100 ring-1 ring-white/10 group-hover:bg-gradient-to-b group-hover:from-[#d9ff6e] group-hover:to-lime group-hover:text-ink-950 group-hover:ring-lime',
          )}
        >
          {money(c.priceCents, locale)}
        </div>
      </div>
    </Link>
  );
}
