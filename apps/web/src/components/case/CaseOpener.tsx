'use client';

import clsx from 'clsx';
import { Zap } from 'lucide-react';
import Link from 'next/link';
import { useLocale, useTranslations } from 'next-intl';
import { useRef, useState } from 'react';
import { ItemCard } from '@/components/ItemCard';
import { useDeposit } from '@/components/DepositModal';
import { SteamButton } from '@/components/Header';
import { useToast } from '@/components/Toast';
import { Button } from '@/components/ui';
import { api } from '@/lib/api';
import { useErrorMessage } from '@/lib/errors';
import { money } from '@/lib/format';
import { useSession } from '@/lib/session';
import type { CaseDetail, OpenResponse } from '@/lib/types';
import { buildReel, Roulette, type Reel } from './Roulette';

type Phase = 'idle' | 'spinning' | 'result';

export function CaseOpener({ detail }: { detail: CaseDetail }) {
  const t = useTranslations('case');
  const locale = useLocale();
  const { me, setBalance } = useSession();
  const openDeposit = useDeposit();
  const toast = useToast();
  const errorMessage = useErrorMessage();

  const [count, setCount] = useState(1);
  const [fast, setFast] = useState(false);
  const [phase, setPhase] = useState<Phase>('idle');
  const [result, setResult] = useState<OpenResponse | null>(null);
  const [sold, setSold] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const [reels, setReels] = useState<Reel[]>([]);
  const done = useRef(0);

  const total = detail.priceCents * count;
  const canAfford = (me?.balanceCents ?? 0) >= total;

  async function open() {
    setBusy(true);
    try {
      const res = await api<OpenResponse>(`/games/cases/${detail.slug}/open`, { method: 'POST', body: { count } });
      setReels(res.results.map((r) => buildReel(detail.items, r.item)));
      setResult(res);
      setSold(new Set());
      done.current = 0;
      setPhase('spinning');
      setBalance(res.balanceCents);
    } catch (e) {
      toast(errorMessage(e), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function sell(ids: string[]) {
    try {
      const res = await api<{ sold: number; creditedCents: number; balanceCents: number }>('/inventory/sell', { method: 'POST', body: { ids } });
      setBalance(res.balanceCents);
      setSold((prev) => new Set([...prev, ...ids]));
      toast(`+${money(res.creditedCents, locale)}`, 'success');
    } catch (e) {
      toast(errorMessage(e), 'error');
    }
  }

  const remaining = result?.results.filter((r) => !sold.has(r.inventoryItemId)) ?? [];
  const remainingValue = remaining.reduce((s, r) => s + r.item.priceCents, 0);

  return (
    <section className="panel space-y-5 p-4 sm:p-6">
      {phase !== 'idle' && result && (
        <div className="space-y-3">
          {phase === 'spinning' &&
            result.results.map((r, i) => (
              <Roulette
                key={r.openingId}
                reel={reels[i]}
                durationMs={fast ? 1600 : 6000}
                onDone={() => {
                  done.current += 1;
                  if (done.current >= result.results.length) setPhase('result');
                }}
              />
            ))}
          {phase === 'result' && (
            <div className="animate-fade-in space-y-4">
              <div className="text-center font-display text-sm tracking-widest text-ink-300 uppercase">{t('youGot')}</div>
              <div className={clsx('mx-auto grid gap-3', result.results.length === 1 ? 'max-w-[200px] grid-cols-1' : 'grid-cols-2 sm:grid-cols-5')}>
                {result.results.map((r) => (
                  <div key={r.openingId} className="animate-pop space-y-2">
                    <ItemCard item={r.item} locale={locale} dim={sold.has(r.inventoryItemId)} />
                    {sold.has(r.inventoryItemId) ? (
                      <div className="text-center text-xs text-ink-400">{t('sold')}</div>
                    ) : (
                      <Button size="sm" variant="secondary" className="w-full" onClick={() => sell([r.inventoryItemId])}>
                        {t('sell', { price: money(r.item.priceCents, locale) })}
                      </Button>
                    )}
                    <div className="text-center font-mono text-[9px] text-ink-500">
                      {t('fairness', { roll: r.roll.toFixed(6), ticket: r.ticket.toLocaleString(), nonce: r.nonce })}
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                {remaining.length > 1 && (
                  <Button variant="secondary" onClick={() => sell(remaining.map((r) => r.inventoryItemId))}>
                    {t('sellAll', { price: money(remainingValue, locale) })}
                  </Button>
                )}
                <Button onClick={open} loading={busy} disabled={!canAfford}>
                  {t('again')}
                </Button>
                <Link href="/fairness" className="self-center text-xs text-ink-400 underline-offset-2 hover:text-ink-200 hover:underline">
                  {t('verify')}
                </Link>
              </div>
            </div>
          )}
        </div>
      )}

      {phase !== 'result' && (
        <div className="flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
          <div className="flex rounded-xl border hairline bg-ink-900 p-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                disabled={phase === 'spinning'}
                onClick={() => setCount(n)}
                className={clsx('h-9 w-10 rounded-lg font-mono text-sm', count === n ? 'bg-ink-700 text-lime' : 'text-ink-300 hover:text-ink-100')}
              >
                ×{n}
              </button>
            ))}
          </div>
          {!me ? (
            <SteamButton />
          ) : canAfford ? (
            <Button size="lg" className="min-w-60" onClick={open} loading={busy} disabled={phase === 'spinning'}>
              {phase === 'spinning' ? t('opening') : count === 1 ? t('open', { price: money(total, locale) }) : t('openMany', { count, price: money(total, locale) })}
            </Button>
          ) : (
            <Button size="lg" className="min-w-60" variant="secondary" onClick={openDeposit}>
              {t('depositToOpen')} · {money(total, locale)}
            </Button>
          )}
          <button
            onClick={() => setFast((f) => !f)}
            className={clsx('flex h-9 items-center gap-1.5 rounded-xl border px-3 text-sm', fast ? 'border-lime/60 text-lime' : 'hairline text-ink-400')}
          >
            <Zap className="size-4" /> {t('fast')}
          </button>
        </div>
      )}
    </section>
  );
}
