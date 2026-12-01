import { ArrowLeft, ShieldCheck } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { RARITIES } from '@vault/shared';
import { CaseOpener } from '@/components/case/CaseOpener';
import { ItemCard } from '@/components/ItemCard';
import { money, oddsLabel, percent } from '@/lib/format';
import { serverGet } from '@/lib/server-api';
import type { CaseDetail, CaseItem } from '@/lib/types';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const c = await serverGet<CaseDetail>(`/cases/${slug}`, 60);
  return c ? { title: c.name, description: `${c.name}: ${c.items.length} skins, RTP ${(c.rtp * 100).toFixed(1)}%, provably fair.` } : {};
}

function groupByRarity(items: CaseItem[]) {
  const groups = new Map<string, CaseItem[]>();
  for (const ci of items) groups.set(ci.item.rarity, [...(groups.get(ci.item.rarity) ?? []), ci]);
  return [...groups.entries()]
    .map(([rarity, list]) => ({ rarity, list, odds: list.reduce((s, x) => s + x.oddsPercent, 0), info: RARITIES[rarity] }))
    .sort((a, b) => (b.info?.order ?? 0) - (a.info?.order ?? 0));
}

export default async function CasePage({ params }: Props) {
  const { slug } = await params;
  const [c, locale, t] = await Promise.all([serverGet<CaseDetail>(`/cases/${slug}`, 15), getLocale(), getTranslations('case')]);
  if (!c) notFound();
  const groups = groupByRarity(c.items);
  const top = [...c.items].sort((a, b) => b.item.priceCents - a.item.priceCents).slice(0, 3);

  return (
    <div className="space-y-8 sm:space-y-12">
      <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-ink-400 transition hover:text-ink-100">
        <ArrowLeft className="size-4" /> {t('back')}
      </Link>

      <section className="relative overflow-hidden rounded-[28px] border hairline bg-gradient-to-b from-ink-850/90 to-ink-950/90 sm:rounded-[36px]">
        <div className="grid-lines pointer-events-none absolute inset-0" />
        <div className="pointer-events-none absolute top-0 left-1/2 h-72 w-[42rem] -translate-x-1/2 rounded-full bg-violet/25 blur-[110px]" />

        <div className="relative grid items-center gap-6 px-5 pt-6 pb-2 sm:px-10 sm:pt-10 lg:grid-cols-[1fr_auto_1fr]">
          <div className="order-2 space-y-3 text-center lg:order-1 lg:text-left">
            <div className="flex flex-wrap items-center justify-center gap-2 lg:justify-start">
              {c.badge && <span className={`rounded-lg px-2 py-0.5 font-mono text-[10px] font-bold ${c.badge === 'HOT' ? 'bg-brass text-ink-950' : 'bg-lime text-ink-950'}`}>{c.badge}</span>}
              <span className="rounded-lg border hairline bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] text-ink-300">{t('version', { version: c.version })}</span>
              <span className="rounded-lg border hairline bg-white/[0.04] px-2 py-0.5 font-mono text-[10px] text-ink-300">{t('contentsCount', { count: c.items.length })}</span>
            </div>
            <h1 className="font-display text-3xl font-bold tracking-tight sm:text-5xl">{c.name}</h1>
          </div>

          <div className="relative order-1 mx-auto flex size-56 items-center justify-center sm:size-72 lg:order-2">
            <div className="animate-spin-slow absolute inset-0 rounded-full border border-dashed border-white/15" />
            <div className="animate-spin-slower absolute inset-6 rounded-full border border-lime/25" />
            <div className="absolute inset-12 rounded-full bg-gradient-to-b from-violet/30 to-lime/10 blur-2xl" />
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={c.imageUrl} alt={c.name} className="animate-float relative max-h-[62%] max-w-[78%] object-contain drop-shadow-[0_28px_36px_rgba(0,0,0,0.75)]" />
          </div>

          <dl className="order-3 grid grid-cols-3 gap-2 lg:grid-cols-1 lg:justify-items-end lg:gap-3">
            {[
              { k: t('price'), v: money(c.priceCents, locale), accent: true },
              { k: 'RTP', v: percent(c.rtp, 1), hint: t('rtpHint') },
              { k: t('ev'), v: money(Math.round(c.expectedValueCents), locale) },
            ].map((s) => (
              <div key={s.k} title={s.hint} className="rounded-2xl border hairline bg-white/[0.03] px-3 py-2.5 text-center lg:min-w-44 lg:text-right">
                <dt className="text-[10px] tracking-widest text-ink-400 uppercase">{s.k}</dt>
                <dd className={`font-mono text-lg font-bold tabular sm:text-xl ${s.accent ? 'text-lime' : ''}`}>{s.v}</dd>
              </div>
            ))}
          </dl>
        </div>

        <div className="relative px-3 pb-4 sm:px-8 sm:pb-8">
          <CaseOpener detail={c} />
        </div>

        <div className="relative flex flex-wrap items-center justify-center gap-x-6 gap-y-2 border-t hairline px-5 py-3 text-[11px] text-ink-400">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="size-3.5 text-lime" /> {t('rtpHint')}
          </span>
          <Link href="/fairness" className="text-lime/80 hover:text-lime">
            {t('verify')} →
          </Link>
        </div>
      </section>

      {top.length > 0 && (
        <section className="grid grid-cols-3 gap-3">
          {top.map((ci) => (
            <div key={ci.item.id} className="relative overflow-hidden rounded-3xl border hairline bg-ink-900/70 p-3 sm:p-4">
              <div className="absolute inset-0 opacity-40" style={{ background: `radial-gradient(70% 60% at 50% 30%, ${ci.item.rarityColor}, transparent 70%)` }} />
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={ci.item.imageUrl} alt={ci.item.name} className="relative mx-auto h-16 object-contain drop-shadow-[0_10px_16px_rgba(0,0,0,0.6)] sm:h-24" />
              <div className="relative mt-2 truncate text-center text-[11px] text-ink-200 sm:text-sm">{ci.item.skin ?? ci.item.name}</div>
              <div className="relative text-center font-mono text-xs font-bold text-lime sm:text-sm">{money(ci.item.priceCents, locale)}</div>
              <div className="relative text-center font-mono text-[10px] text-ink-400">{oddsLabel(ci.oddsPercent)}</div>
            </div>
          ))}
        </section>
      )}

      <section className="space-y-6">
        <div className="flex items-center gap-3">
          <h2 className="font-display text-lg font-semibold tracking-wide sm:text-xl">{t('contents')}</h2>
          <span className="h-px flex-1 bg-gradient-to-r from-white/10 to-transparent" />
        </div>
        {groups.map((g) => (
          <div key={g.rarity} className="space-y-3">
            <div className="flex items-center gap-3">
              <span className="h-4 w-1 rounded-full" style={{ background: g.info?.color ?? '#999', boxShadow: `0 0 12px ${g.info?.color}` }} />
              <span className="text-sm font-semibold">{locale === 'ru' ? g.info?.label.ru : g.info?.label.en}</span>
              <span className="font-mono text-xs text-ink-400">{t('chanceOfTier', { pct: oddsLabel(g.odds) })}</span>
              <div className="hidden h-1.5 flex-1 overflow-hidden rounded-full bg-white/[0.05] sm:block">
                <div className="h-full rounded-full" style={{ width: `${Math.max(1, Math.min(100, g.odds))}%`, background: g.info?.color }} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
              {g.list.map((ci) => (
                <ItemCard
                  key={ci.item.id}
                  item={ci.item}
                  locale={locale}
                  topRight={<span className="rounded-md bg-black/40 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-ink-100">{oddsLabel(ci.oddsPercent)}</span>}
                  footer={
                    <div className="font-mono text-[9px] text-ink-500 tabular" title={t('tickets')}>
                      #{ci.ticketFrom.toLocaleString()}–{ci.ticketTo.toLocaleString()}
                    </div>
                  }
                />
              ))}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
