'use client';

import clsx from 'clsx';
import { Search } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useMemo, useState } from 'react';
import { CaseCard } from '@/components/CaseCard';
import type { CaseSummary } from '@/lib/types';

const CATEGORIES = ['all', 'budget', 'featured', 'premium', 'elite', 'official'] as const;
type Category = (typeof CATEGORIES)[number];
type Sort = 'popular' | 'priceAsc' | 'priceDesc';

/** Sticky category chips + search + sort over the full case list. */
export function CaseBrowser({ cases }: { cases: CaseSummary[] }) {
  const t = useTranslations('home');
  const locale = useLocale();
  const [cat, setCat] = useState<Category>('all');
  const [sort, setSort] = useState<Sort>('popular');
  const [q, setQ] = useState('');

  const filtered = useMemo(() => {
    const query = q.trim().toLowerCase();
    const list = cases.filter((c) => (cat === 'all' || c.category === cat) && (!query || c.name.toLowerCase().includes(query)));
    if (sort === 'priceAsc') return [...list].sort((a, b) => a.priceCents - b.priceCents);
    if (sort === 'priceDesc') return [...list].sort((a, b) => b.priceCents - a.priceCents);
    return [...list].sort((a, b) => a.priceCents - b.priceCents);
  }, [cases, cat, sort, q]);

  const grouped = cat === 'all' && sort === 'popular' && !q;
  const groups = grouped
    ? (['budget', 'featured', 'premium', 'elite', 'official'] as const).map((g) => ({ g, list: filtered.filter((c) => c.category === g) })).filter((x) => x.list.length)
    : [{ g: null, list: filtered }];

  return (
    <div id="cases" className="scroll-mt-24 space-y-8">
      <div className="sticky top-16 z-30 -mx-4 bg-ink-950/75 px-4 py-3 backdrop-blur-xl">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                onClick={() => setCat(c)}
                className={clsx(
                  'shrink-0 rounded-2xl px-4 py-2 text-sm font-medium transition',
                  cat === c ? 'bg-lime text-ink-950 shadow-[0_8px_20px_-8px_rgb(200_255_61/0.7)]' : 'border hairline bg-white/[0.03] text-ink-300 hover:text-ink-100',
                )}
              >
                {c === 'all' ? t('all') : t(`categories.${c}`)}
              </button>
            ))}
          </div>
          <div className="flex gap-2 lg:ml-auto">
            <div className="relative flex-1 lg:w-64 lg:flex-none">
              <Search className="absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-ink-400" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={t('search')}
                className="h-10 w-full rounded-2xl border hairline bg-white/[0.03] pr-3 pl-10 text-sm placeholder:text-ink-400 focus:border-lime/50 focus:outline-none"
              />
            </div>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as Sort)}
              className="h-10 rounded-2xl border hairline bg-ink-900 px-3 text-sm text-ink-200 focus:outline-none"
            >
              {(['popular', 'priceAsc', 'priceDesc'] as const).map((s) => (
                <option key={s} value={s}>
                  {t(`sort.${s}`)}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {groups.map(({ g, list }) => (
        <section key={g ?? 'all'} className="space-y-4">
          {g && (
            <div className="flex items-center gap-4">
              <span className="h-px flex-1 bg-gradient-to-r from-transparent to-white/15" />
              <div className="text-center">
                <h2 className="font-display text-lg font-semibold tracking-wide sm:text-xl">{t(`categories.${g}`)}</h2>
                <div className="mx-auto mt-1.5 h-0.5 w-16 rounded-full bg-lime shadow-[0_0_10px_var(--color-lime)]" />
              </div>
              <span className="h-px flex-1 bg-gradient-to-l from-transparent to-white/15" />
            </div>
          )}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
            {list.map((c) => (
              <CaseCard key={c.id} c={c} locale={locale} />
            ))}
          </div>
        </section>
      ))}
      {filtered.length === 0 && <p className="py-12 text-center text-ink-400">{t('empty')}</p>}
    </div>
  );
}
