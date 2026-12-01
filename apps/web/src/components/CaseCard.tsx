import Link from 'next/link';
import type { CaseSummary } from '@/lib/types';
import { money } from '@/lib/format';
import { Badge } from './ui';

export function CaseCard({ c, locale, rtpLabel, itemsLabel }: { c: CaseSummary; locale: string; rtpLabel: string; itemsLabel: string }) {
  return (
    <Link
      href={`/case/${c.slug}`}
      className="group relative flex flex-col overflow-hidden rounded-2xl border border-ink-700 bg-gradient-to-b from-ink-800 to-ink-900 p-3 transition hover:-translate-y-1 hover:border-lime/50 hover:shadow-[0_20px_40px_-20px_rgb(198_244_50/0.35)]"
    >
      {/* vault-door rings */}
      <div className="pointer-events-none absolute -top-16 left-1/2 size-56 -translate-x-1/2 rounded-full border border-ink-700/70 transition group-hover:border-lime/20" />
      <div className="pointer-events-none absolute -top-8 left-1/2 size-40 -translate-x-1/2 rounded-full border border-ink-700/50" />
      <div className="relative flex items-start justify-between">
        {c.badge ? <Badge tone={c.badge === 'HOT' ? 'brass' : 'lime'}>{c.badge}</Badge> : <span />}
        <span className="font-mono text-[10px] text-ink-400" title={rtpLabel}>
          {rtpLabel} {(c.rtp * 100).toFixed(1)}%
        </span>
      </div>
      <div className="relative flex h-32 items-center justify-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={c.imageUrl} alt={c.name} loading="lazy" className="max-h-28 max-w-[85%] object-contain drop-shadow-[0_14px_22px_rgba(0,0,0,0.65)] transition duration-300 group-hover:scale-110 group-hover:-rotate-2" />
      </div>
      <div className="relative mt-1 flex items-end justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-sm font-semibold">{c.name}</div>
          <div className="text-[11px] text-ink-400">{itemsLabel}</div>
        </div>
        <div className="shrink-0 rounded-lg bg-ink-950/80 px-2 py-1 font-mono text-sm font-bold text-lime tabular ring-1 ring-ink-700">{money(c.priceCents, locale)}</div>
      </div>
    </Link>
  );
}
