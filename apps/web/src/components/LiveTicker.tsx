'use client';

import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { money } from '@/lib/format';
import { useLiveDrops } from '@/lib/live';

/** Horizontal strip of the latest drops, pushed over WebSocket. */
export function LiveTicker() {
  const drops = useLiveDrops(30);
  const locale = useLocale();
  const t = useTranslations('live');
  return (
    <div className="border-b hairline bg-ink-950/40">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4">
        <div className="flex shrink-0 flex-col items-center gap-1 py-2 font-mono text-[9px] tracking-[0.2em] text-ink-400 uppercase sm:flex-row sm:gap-2 sm:text-[10px]">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-lime opacity-60" />
            <span className="relative inline-flex size-2 rounded-full bg-lime" />
          </span>
          <span className="hidden sm:inline">{t('title')}</span>
          <span className="sm:hidden">Live</span>
        </div>
        <div className="no-scrollbar flex min-w-0 flex-1 gap-2 overflow-x-auto py-2 [mask-image:linear-gradient(90deg,black_88%,transparent)]">
          {drops.map((d) => (
            <Link
              key={d.id}
              href={d.caseSlug ? `/case/${d.caseSlug}` : '/upgrade'}
              title={`${d.user.nickname} · ${d.item.name}`}
              className="animate-ticker group relative flex h-[60px] w-[92px] shrink-0 flex-col items-center justify-end overflow-hidden rounded-xl border border-white/[0.06] bg-ink-850 pb-1 transition hover:-translate-y-0.5"
            >
              <div className="absolute inset-0 opacity-50 transition group-hover:opacity-80" style={{ background: `radial-gradient(80% 90% at 50% 110%, ${d.item.rarityColor}, transparent 70%)` }} />
              <div className="absolute inset-x-3 top-0 h-px" style={{ background: `linear-gradient(90deg, transparent, ${d.item.rarityColor}, transparent)` }} />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={d.item.imageUrl} alt="" className="relative h-9 object-contain drop-shadow-[0_4px_8px_rgba(0,0,0,0.6)] transition group-hover:scale-110" />
              <span className="relative font-mono text-[10px] font-semibold text-ink-100 tabular">{money(d.item.priceCents, locale)}</span>
              {d.source === 'upgrade' && <span className="absolute top-1 right-1 rounded bg-lime/20 px-1 font-mono text-[8px] text-lime">UP</span>}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
