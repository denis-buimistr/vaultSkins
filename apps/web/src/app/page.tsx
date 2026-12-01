import { ArrowRight, Boxes, CreditCard, Gauge, Library, Users, Zap } from 'lucide-react';
import Link from 'next/link';
import { getLocale, getTranslations } from 'next-intl/server';
import { CaseArt } from '@/components/CaseArt';
import { parseTheme } from '@/lib/theme';
import { CaseBrowser } from '@/components/home/CaseBrowser';
import { compact, money } from '@/lib/format';
import { serverGet } from '@/lib/server-api';
import type { CaseSummary, PublicStats } from '@/lib/types';

export default async function Home() {
  const [cases, stats, locale, t] = await Promise.all([
    serverGet<CaseSummary[]>('/cases', 30),
    serverGet<PublicStats>('/stats', 15),
    getLocale(),
    getTranslations('home'),
  ]);
  const list = cases ?? [];
  const spotlight = list.find((c) => c.slug === 'dragon-hoard') ?? list.find((c) => c.category === 'premium') ?? list[0];

  const statItems = stats
    ? [
        { label: t('openings'), value: stats.openings, icon: Boxes },
        { label: t('upgrades'), value: stats.upgrades, icon: Zap },
        { label: t('players'), value: stats.users, icon: Users },
        { label: t('online'), value: stats.online, icon: Gauge, live: true },
      ]
    : [];

  return (
    <div className="space-y-10 sm:space-y-14">
      <section className="relative overflow-hidden rounded-[28px] border hairline bg-gradient-to-br from-ink-850/90 via-ink-900/80 to-ink-950/90 sm:rounded-[36px]">
        <div className="grid-lines pointer-events-none absolute inset-0" />
        <div className="pointer-events-none absolute -top-40 -right-40 size-[36rem] rounded-full bg-violet/20 blur-[120px]" />
        <div className="pointer-events-none absolute -bottom-40 -left-20 size-[28rem] rounded-full bg-lime/10 blur-[120px]" />

        <div className="relative grid items-center gap-8 px-5 py-8 sm:px-10 sm:py-12 lg:grid-cols-[1.15fr_1fr] lg:py-16">
          <div className="space-y-6">
            <div className="inline-flex items-center gap-2 rounded-full border border-lime/30 bg-lime/10 px-3 py-1 font-mono text-[11px] text-lime">
              <Boxes className="size-3.5" /> {t('badgeCases', { count: list.length })}
            </div>
            <h1 className="font-display text-[34px] leading-[1.05] font-bold tracking-tight sm:text-6xl">
              {t('titleA')}
              <br />
              <span className="text-gradient">{t('titleB')}</span>
            </h1>
            <p className="max-w-lg text-[15px] leading-relaxed text-ink-300 sm:text-lg">{t('subtitle')}</p>
            <div className="flex flex-wrap gap-3">
              <a
                href="#cases"
                className="inline-flex h-12 items-center gap-2 rounded-2xl bg-gradient-to-b from-[#d9ff6e] to-lime px-6 font-semibold text-ink-950 shadow-[0_0_0_1px_rgb(200_255_61/0.5),0_14px_36px_-10px_rgb(200_255_61/0.7)] transition hover:brightness-105"
              >
                {t('cta')} <ArrowRight className="size-4" />
              </a>
              <Link href="/upgrade" className="inline-flex h-12 items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.04] px-5 text-sm font-medium text-ink-200 transition hover:bg-white/[0.08]">
                {t('how')}
              </Link>
            </div>
          </div>

          {spotlight && (
            <Link href={`/case/${spotlight.slug}`} className="group relative mx-auto flex aspect-square w-full max-w-[420px] items-center justify-center">
              <div className="animate-spin-slow absolute inset-0 rounded-full border border-dashed border-white/10" />
              <div className="animate-spin-slower absolute inset-[9%] rounded-full border border-lime/20" />
              <div className="absolute inset-[18%] rounded-full bg-gradient-to-b from-violet/25 to-lime/10 blur-2xl transition duration-700 group-hover:scale-110" />
              <div className="absolute inset-[22%] rounded-full border border-white/10 bg-ink-950/40 backdrop-blur-sm" />
              {[0, 60, 120, 180, 240, 300].map((r) => (
                <span key={r} className="absolute top-1/2 left-1/2 h-1 w-3 rounded-full bg-lime/60" style={{ transform: `rotate(${r}deg) translateX(min(46vw, 200px))` }} />
              ))}
              {parseTheme(spotlight.theme) ? (
                <CaseArt theme={parseTheme(spotlight.theme)!} itemImage={spotlight.imageUrl} className="animate-float relative w-[78%]" />
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={spotlight.imageUrl} alt={spotlight.name} className="animate-float relative w-[58%] object-contain drop-shadow-[0_30px_40px_rgba(0,0,0,0.7)]" />
              )}
              <div className="glass absolute bottom-[6%] left-1/2 flex -translate-x-1/2 items-center gap-3 rounded-2xl px-4 py-2.5 whitespace-nowrap shadow-2xl">
                <div>
                  <div className="font-mono text-[10px] tracking-widest text-ink-400 uppercase">{t('spotlight')}</div>
                  <div className="font-display text-sm font-semibold">{spotlight.name}</div>
                </div>
                <div className="rounded-xl bg-lime px-2.5 py-1 font-mono text-sm font-bold text-ink-950">{money(spotlight.priceCents, locale)}</div>
              </div>
            </Link>
          )}
        </div>

        {statItems.length > 0 && (
          <div className="relative grid grid-cols-2 border-t hairline sm:grid-cols-4">
            {statItems.map((s, i) => (
              <div key={s.label} className={`flex items-center gap-3 px-5 py-4 sm:px-8 sm:py-5 ${i % 2 === 1 ? 'border-l hairline' : ''} ${i >= 2 ? 'border-t hairline sm:border-t-0 sm:border-l' : ''}`}>
                <span className="grid size-9 place-items-center rounded-xl bg-white/[0.05] text-ink-300">
                  <s.icon className="size-4" />
                </span>
                <div>
                  <div className="flex items-center gap-1.5 font-mono text-lg font-bold tabular sm:text-xl">
                    {compact(s.value, locale)}
                    {s.live && <span className="animate-pulse-glow size-1.5 rounded-full bg-lime" />}
                  </div>
                  <div className="text-[10px] tracking-widest text-ink-400 uppercase">{s.label}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {list.length > 0 ? <CaseBrowser cases={list} /> : <p className="text-ink-400">API is not reachable.</p>}

      <section className="grid gap-3 sm:grid-cols-3">
        {[
          { icon: Library, title: t('features.oddsT'), text: t('features.oddsD') },
          { icon: Zap, title: t('features.sellT'), text: t('features.sellD') },
          { icon: CreditCard, title: t('features.fastT'), text: t('features.fastD') },
        ].map((f) => (
          <div key={f.title} className="panel relative overflow-hidden p-6">
            <div className="pointer-events-none absolute -top-10 -right-10 size-32 rounded-full bg-lime/10 blur-2xl" />
            <span className="grid size-11 place-items-center rounded-2xl border border-lime/30 bg-lime/10 text-lime">
              <f.icon className="size-5" />
            </span>
            <h3 className="mt-4 font-display text-[15px] font-semibold">{f.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-400">{f.text}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
