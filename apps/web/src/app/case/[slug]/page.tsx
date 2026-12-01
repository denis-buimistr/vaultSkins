import { ArrowLeft } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getLocale, getTranslations } from 'next-intl/server';
import { CaseOpener } from '@/components/case/CaseOpener';
import { ItemCard } from '@/components/ItemCard';
import { Badge } from '@/components/ui';
import { money, oddsLabel, percent } from '@/lib/format';
import { serverGet } from '@/lib/server-api';
import type { CaseDetail } from '@/lib/types';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const c = await serverGet<CaseDetail>(`/cases/${slug}`, 60);
  return c ? { title: c.name, description: `${c.name}: ${c.items.length} skins, RTP ${(c.rtp * 100).toFixed(1)}%, provably fair.` } : {};
}

export default async function CasePage({ params }: Props) {
  const { slug } = await params;
  const [c, locale, t] = await Promise.all([serverGet<CaseDetail>(`/cases/${slug}`, 15), getLocale(), getTranslations('case')]);
  if (!c) notFound();

  return (
    <div className="space-y-10">
      <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-ink-400 hover:text-ink-100">
        <ArrowLeft className="size-4" /> {t('back')}
      </Link>

      <section className="grid items-center gap-6 lg:grid-cols-[280px_1fr]">
        <div className="relative mx-auto flex size-64 items-center justify-center">
          <div className="absolute inset-0 rounded-full border border-ink-700" />
          <div className="absolute inset-6 rounded-full border-2 border-dashed border-ink-700" />
          <div className="absolute inset-12 rounded-full bg-lime/5 blur-xl" />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={c.imageUrl} alt={c.name} className="relative max-h-44 max-w-[80%] object-contain drop-shadow-[0_20px_30px_rgba(0,0,0,0.7)]" />
        </div>
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {c.badge && <Badge tone={c.badge === 'HOT' ? 'brass' : 'lime'}>{c.badge}</Badge>}
            <Badge>{t('version', { version: c.version })}</Badge>
          </div>
          <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{c.name}</h1>
          <dl className="flex flex-wrap gap-x-8 gap-y-3">
            <div>
              <dt className="text-[11px] tracking-widest text-ink-400 uppercase">{t('price')}</dt>
              <dd className="font-mono text-2xl font-bold text-lime tabular">{money(c.priceCents, locale)}</dd>
            </div>
            <div title={t('rtpHint')}>
              <dt className="text-[11px] tracking-widest text-ink-400 uppercase">{t('rtp')}</dt>
              <dd className="font-mono text-2xl font-bold tabular">{percent(c.rtp, 1)}</dd>
            </div>
            <div>
              <dt className="text-[11px] tracking-widest text-ink-400 uppercase">{t('ev')}</dt>
              <dd className="font-mono text-2xl font-bold tabular">{money(Math.round(c.expectedValueCents), locale)}</dd>
            </div>
          </dl>
          <p className="max-w-xl text-xs text-ink-400">{t('rtpHint')}</p>
        </div>
      </section>

      <CaseOpener detail={c} />

      <section>
        <h2 className="mb-4 font-display text-lg font-semibold tracking-wide">{t('contents')}</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {c.items.map((ci) => (
            <ItemCard
              key={ci.item.id}
              item={ci.item}
              locale={locale}
              topRight={<span className="font-mono text-[10px] font-semibold text-ink-200">{oddsLabel(ci.oddsPercent)}</span>}
              footer={
                <div className="font-mono text-[9px] text-ink-500 tabular" title={t('tickets')}>
                  #{ci.ticketFrom.toLocaleString()}–{ci.ticketTo.toLocaleString()}
                </div>
              }
            />
          ))}
        </div>
      </section>
    </div>
  );
}
