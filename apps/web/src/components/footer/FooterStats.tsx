'use client';

import { Boxes, Users, Wifi } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import useSWR from 'swr';
import { fetcher } from '@/lib/api';
import type { PublicStats } from '@/lib/types';

/** Live counters in the footer — refreshed every 15 s. */
export function FooterStats() {
  const t = useTranslations('footer');
  const locale = useLocale();
  const { data } = useSWR<PublicStats>('/stats', fetcher, { refreshInterval: 15000 });
  const fmt = (n: number | undefined) => (n === undefined ? '—' : new Intl.NumberFormat(locale === 'ru' ? 'ru-RU' : 'en-US').format(n));
  const items = [
    { icon: Wifi, label: t('online'), value: fmt(data?.online), live: true },
    { icon: Boxes, label: t('opened'), value: fmt(data?.openings) },
    { icon: Users, label: t('players'), value: fmt(data?.users) },
  ];
  return (
    <div className="grid grid-cols-3 gap-2 sm:gap-3">
      {items.map((s) => (
        <div key={s.label} className="relative overflow-hidden rounded-2xl border hairline bg-white/[0.04] px-3 py-3 sm:px-5 sm:py-4">
          <div className="flex items-center gap-2 text-ink-300">
            <s.icon className="size-4" />
            {s.live && (
              <span className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-lime opacity-60" />
                <span className="relative inline-flex size-2 rounded-full bg-lime" />
              </span>
            )}
          </div>
          <div className="mt-2 font-mono text-lg font-bold text-ink-100 tabular sm:text-2xl">{s.value}</div>
          <div className="text-[10px] tracking-wider text-ink-400 uppercase sm:text-[11px]">{s.label}</div>
        </div>
      ))}
    </div>
  );
}
