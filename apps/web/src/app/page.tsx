import { getLocale, getTranslations } from 'next-intl/server';
import { CaseCard } from '@/components/CaseCard';
import { compact } from '@/lib/format';
import { serverGet } from '@/lib/server-api';
import type { CaseSummary, PublicStats } from '@/lib/types';

const ORDER = ['featured', 'budget', 'premium', 'official'] as const;

export default async function Home() {
  const [cases, stats, locale, t] = await Promise.all([
    serverGet<CaseSummary[]>('/cases', 30),
    serverGet<PublicStats>('/stats', 15),
    getLocale(),
    getTranslations('home'),
  ]);
  const groups = ORDER.map((cat) => ({ cat, list: (cases ?? []).filter((c) => c.category === cat) })).filter((g) => g.list.length > 0);

  return (
    <div className="space-y-12">
      <section className="relative overflow-hidden rounded-3xl border hairline bg-gradient-to-br from-ink-850 via-ink-900 to-ink-950 px-6 py-10 sm:px-10 sm:py-14">
        <div className="pointer-events-none absolute -top-40 -right-24 size-[28rem] rounded-full border border-lime/15" />
        <div className="pointer-events-none absolute -top-24 -right-8 size-80 rounded-full border border-lime/10" />
        <div className="pointer-events-none absolute -top-6 right-12 size-44 rounded-full border-2 border-dashed border-lime/20" />
        <div className="relative max-w-2xl">
          <h1 className="font-display text-3xl leading-tight font-bold tracking-tight sm:text-5xl">{t('title')}</h1>
          <p className="mt-4 max-w-xl text-base text-ink-300 sm:text-lg">{t('subtitle')}</p>
        </div>
        {stats && (
          <dl className="relative mt-10 grid max-w-2xl grid-cols-2 gap-6 sm:grid-cols-4">
            {[
              [t('openings'), stats.openings],
              [t('upgrades'), stats.upgrades],
              [t('players'), stats.users],
              [t('online'), stats.online],
            ].map(([label, value]) => (
              <div key={String(label)}>
                <dt className="text-[11px] tracking-widest text-ink-400 uppercase">{label}</dt>
                <dd className="mt-1 font-mono text-2xl font-bold text-ink-100 tabular">{compact(Number(value), locale)}</dd>
              </div>
            ))}
          </dl>
        )}
      </section>

      {groups.map(({ cat, list }) => (
        <section key={cat}>
          <div className="mb-4 flex items-end justify-between">
            <h2 className="font-display text-lg font-semibold tracking-wide">{t(`categories.${cat}`)}</h2>
            <span className="font-mono text-xs text-ink-400">{list.length}</span>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {list.map((c) => (
              <CaseCard key={c.id} c={c} locale={locale} rtpLabel={t('rtp')} itemsLabel={t('items', { count: c.itemCount })} />
            ))}
          </div>
        </section>
      ))}
      {groups.length === 0 && <p className="text-ink-400">API is not reachable.</p>}
    </div>
  );
}
