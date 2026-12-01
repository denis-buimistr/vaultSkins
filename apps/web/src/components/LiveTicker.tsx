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
    <div className="border-b hairline bg-ink-900/60">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4">
        <div className="flex shrink-0 items-center gap-2 py-2 font-mono text-[10px] tracking-widest text-ink-400 uppercase">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full animate-ping rounded-full bg-lime opacity-60" />
            <span className="relative inline-flex size-2 rounded-full bg-lime" />
          </span>
          {t('title')}
        </div>
        <div className="flex min-w-0 flex-1 gap-1.5 overflow-hidden py-1.5 [mask-image:linear-gradient(90deg,black_85%,transparent)]">
          {drops.map((d) => (
            <Link
              key={d.id}
              href={d.caseSlug ? `/case/${d.caseSlug}` : '/upgrade'}
              title={`${d.user.nickname} · ${d.item.name}`}
              className="animate-ticker relative flex h-14 w-24 shrink-0 flex-col items-center justify-center overflow-hidden rounded-lg border border-ink-700 bg-ink-850 hover:border-ink-500"
            >
              <div className="absolute inset-x-0 bottom-0 h-0.5" style={{ background: d.item.rarityColor }} />
              <div className="absolute inset-0 opacity-30" style={{ background: `radial-gradient(60% 80% at 50% 100%, ${d.item.rarityColor}, transparent)` }} />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={d.item.imageUrl} alt="" className="relative h-8 object-contain" />
              <span className="relative font-mono text-[10px] text-ink-200 tabular">{money(d.item.priceCents, locale)}</span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
