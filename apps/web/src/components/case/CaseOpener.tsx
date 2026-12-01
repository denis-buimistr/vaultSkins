'use client';

import clsx from 'clsx';
import { RotateCcw, Volume2, VolumeX, Zap } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useRef, useState, useSyncExternalStore } from 'react';
import { useDeposit } from '@/components/DepositModal';
import { SteamButton } from '@/components/Header';
import { useToast } from '@/components/Toast';
import { Button } from '@/components/ui';
import { api } from '@/lib/api';
import { useErrorMessage } from '@/lib/errors';
import { money } from '@/lib/format';
import { useSession } from '@/lib/session';
import { setSoundEnabled, sfx, soundEnabled } from '@/lib/sound';
import type { CaseDetail, OpeningResult, OpenResponse } from '@/lib/types';
import { buildReel, Roulette, type Reel } from './Roulette';

type Phase = 'idle' | 'spinning' | 'result';

const RARE = new Set(['rarity_ancient_weapon', 'rare_special', 'rarity_legendary_weapon']);

function subscribeSound(cb: () => void) {
  window.addEventListener('storage', cb);
  window.addEventListener('vault-sound', cb);
  return () => {
    window.removeEventListener('storage', cb);
    window.removeEventListener('vault-sound', cb);
  };
}

function useSoundSetting(): [boolean, (v: boolean) => void] {
  const on = useSyncExternalStore(subscribeSound, soundEnabled, () => false);
  return [
    on,
    (v: boolean) => {
      setSoundEnabled(v);
      window.dispatchEvent(new Event('vault-sound'));
    },
  ];
}

function WinCard({ r, sold, onSell, locale, sellLabel, soldLabel, big }: { r: OpeningResult; sold: boolean; onSell: () => void; locale: string; sellLabel: string; soldLabel: string; big: boolean }) {
  const color = r.item.rarityColor;
  return (
    <div className={clsx('animate-pop relative flex flex-col items-center', big ? 'w-full max-w-xs' : 'w-full')}>
      <div className={clsx('relative flex w-full items-center justify-center', big ? 'h-56 sm:h-64' : 'h-32')}>
        <div
          className="animate-rays absolute aspect-square w-[140%] max-w-[520px] opacity-40"
          style={{ background: `repeating-conic-gradient(from 0deg, ${color}55 0deg 6deg, transparent 6deg 20deg)`, maskImage: 'radial-gradient(circle, black 15%, transparent 65%)' }}
        />
        <div className="absolute size-2/3 rounded-full blur-3xl" style={{ background: color, opacity: 0.35 }} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={r.item.imageUrl} alt={r.item.name} className={clsx('relative object-contain drop-shadow-[0_20px_30px_rgba(0,0,0,0.7)]', big ? 'h-40 sm:h-48' : 'h-20', sold && 'opacity-40 grayscale')} />
      </div>
      <div className="relative w-full text-center">
        <div className="text-[11px] tracking-wider text-ink-400 uppercase">{r.item.weapon ?? r.item.name.split(' | ')[0]}</div>
        <div className={clsx('font-display font-bold', big ? 'text-xl sm:text-2xl' : 'truncate text-sm')} style={{ color: big ? undefined : color }}>
          {r.item.skin ?? '★'} {r.item.wear && <span className="font-mono text-xs text-ink-400">{r.item.wear}</span>}
        </div>
        <div className={clsx('font-mono font-bold text-lime tabular', big ? 'mt-1 text-2xl' : 'text-sm')}>{money(r.item.priceCents, locale)}</div>
      </div>
      <div className="relative mt-3 w-full">
        {sold ? (
          <div className="py-2 text-center text-xs text-ink-400">{soldLabel}</div>
        ) : (
          <Button size={big ? 'md' : 'sm'} variant="secondary" className="w-full" onClick={onSell}>
            {sellLabel}
          </Button>
        )}
      </div>
      <div className="mt-2 text-center font-mono text-[9px] text-ink-500">
        roll {r.roll.toFixed(6)} · nonce {r.nonce}
      </div>
    </div>
  );
}

function IconToggle({ on, onClick, label, children }: { on: boolean; onClick: () => void; label: string; children: React.ReactNode }) {
  return (
    <button
      onClick={onClick}
      title={label}
      aria-pressed={on}
      className={clsx('flex h-11 items-center gap-1.5 rounded-2xl border px-3 text-sm transition', on ? 'border-lime/50 bg-lime/10 text-lime' : 'hairline bg-white/[0.03] text-ink-400 hover:text-ink-100')}
    >
      {children}
      <span className="hidden lg:inline">{label}</span>
    </button>
  );
}

export function CaseOpener({ detail }: { detail: CaseDetail }) {
  const t = useTranslations('case');
  const locale = useLocale();
  const { me, setBalance } = useSession();
  const openDeposit = useDeposit();
  const toast = useToast();
  const errorMessage = useErrorMessage();
  const [sound, setSound] = useSoundSetting();

  const [count, setCount] = useState(1);
  const [fast, setFast] = useState(false);
  const [phase, setPhase] = useState<Phase>('idle');
  const [result, setResult] = useState<OpenResponse | null>(null);
  const [reels, setReels] = useState<Reel[]>([]);
  const [sold, setSold] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState(false);
  const done = useRef(0);

  const total = detail.priceCents * count;
  const canAfford = (me?.balanceCents ?? 0) >= total;

  async function open() {
    setBusy(true);
    sfx.click();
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

  function finish(res: OpenResponse) {
    done.current += 1;
    if (done.current >= res.results.length) {
      setPhase('result');
      sfx.win(res.results.some((r) => RARE.has(r.item.rarity)));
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
  const many = (result?.results.length ?? 0) > 1;

  const toggles = (
    <>
      <IconToggle on={fast} onClick={() => setFast((f) => !f)} label={t('fast')}>
        <Zap className="size-4" />
      </IconToggle>
      <IconToggle on={sound} onClick={() => setSound(!sound)} label={t('sound')}>
        {sound ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
      </IconToggle>
    </>
  );

  return (
    <div className="space-y-4">
      {phase === 'idle' && (
        <div className="relative flex h-40 items-center justify-center overflow-hidden rounded-3xl border border-dashed border-white/10 bg-ink-950/50 sm:h-48">
          <div className="grid-lines absolute inset-0 opacity-60" />
          <div className="relative flex gap-2 overflow-hidden px-4 opacity-50 [mask-image:linear-gradient(90deg,transparent,black_20%,black_80%,transparent)]">
            {detail.items.slice(0, 10).map((ci) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={ci.item.id} src={ci.item.imageUrl} alt="" className="h-16 w-24 shrink-0 object-contain sm:h-20 sm:w-32" />
            ))}
          </div>
          <div className="absolute inset-y-3 left-1/2 w-[3px] -translate-x-1/2 rounded-full bg-lime/40" />
        </div>
      )}

      {phase === 'spinning' && result && (
        <div className="space-y-2">
          {result.results.map((r, i) => (
            <Roulette key={r.openingId} reel={reels[i]} compact={many} durationMs={fast ? 1800 : 6500} onDone={() => finish(result)} />
          ))}
        </div>
      )}

      {phase === 'result' && result && (
        <div className="relative overflow-hidden rounded-3xl border hairline bg-ink-950/60 px-4 py-6 sm:px-8">
          <div className="grid-lines pointer-events-none absolute inset-0 opacity-60" />
          <div className="relative mb-2 text-center font-mono text-[11px] tracking-[0.3em] text-ink-400 uppercase">{t('won')}</div>
          <div className={clsx('relative mx-auto', many ? 'grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5' : 'flex justify-center')}>
            {result.results.map((r) => (
              <WinCard
                key={r.openingId}
                r={r}
                big={!many}
                sold={sold.has(r.inventoryItemId)}
                onSell={() => sell([r.inventoryItemId])}
                locale={locale}
                sellLabel={t('sell', { price: money(r.item.priceCents, locale) })}
                soldLabel={t('sold')}
              />
            ))}
          </div>
          {many && remaining.length > 1 && (
            <div className="relative mt-5 flex justify-center">
              <Button variant="secondary" onClick={() => sell(remaining.map((r) => r.inventoryItemId))}>
                {t('sellAll', { price: money(remainingValue, locale) })}
              </Button>
            </div>
          )}
        </div>
      )}

      <div className="flex flex-col items-stretch gap-3 sm:flex-row sm:items-center sm:justify-center">
        <div className="flex items-center justify-between gap-2 sm:justify-center">
          <div className="flex rounded-2xl border hairline bg-white/[0.03] p-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                disabled={phase === 'spinning'}
                onClick={() => setCount(n)}
                className={clsx('h-9 w-10 rounded-xl font-mono text-sm transition', count === n ? 'bg-white/10 text-lime shadow-[inset_0_0_0_1px_rgb(255_255_255/0.08)]' : 'text-ink-400 hover:text-ink-100')}
              >
                ×{n}
              </button>
            ))}
          </div>
          <div className="flex gap-1 sm:hidden">{toggles}</div>
        </div>

        {!me ? (
          <SteamButton className="h-13 justify-center sm:min-w-72" />
        ) : canAfford ? (
          <Button size="lg" className="sm:min-w-72" onClick={open} loading={busy} disabled={phase === 'spinning'}>
            {phase === 'spinning' ? (
              t('opening')
            ) : phase === 'result' ? (
              <>
                <RotateCcw className="size-4" /> {t('again')} · {money(total, locale)}
              </>
            ) : count === 1 ? (
              t('open', { price: money(total, locale) })
            ) : (
              t('openMany', { count, price: money(total, locale) })
            )}
          </Button>
        ) : (
          <Button size="lg" className="sm:min-w-72" variant="secondary" onClick={openDeposit}>
            {t('depositToOpen')} · {money(total, locale)}
          </Button>
        )}

        <div className="hidden gap-1 sm:flex">{toggles}</div>
      </div>
    </div>
  );
}
