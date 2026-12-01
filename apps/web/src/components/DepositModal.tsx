'use client';

import clsx from 'clsx';
import { Bitcoin, CreditCard } from 'lucide-react';
import { useTranslations, useLocale } from 'next-intl';
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import useSWR from 'swr';
import { api, fetcher } from '@/lib/api';
import { useErrorMessage } from '@/lib/errors';
import { money } from '@/lib/format';
import { parseAmountToCents } from '@vault/shared';
import type { Deposit } from '@/lib/types';
import { Button, Field, Input, Modal } from './ui';

const Ctx = createContext<() => void>(() => undefined);
export const useDeposit = () => useContext(Ctx);

const PRESETS = [500, 1000, 2500, 5000, 10000, 25000];

interface Methods {
  methods: { id: string; provider: string; minCents: number; maxCents: number }[];
  sandbox: boolean;
}

export function DepositProvider({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const show = useCallback(() => setOpen(true), []);
  return (
    <Ctx.Provider value={show}>
      {children}
      {open && <DepositDialog onClose={() => setOpen(false)} />}
    </Ctx.Provider>
  );
}

function DepositDialog({ onClose }: { onClose: () => void }) {
  const t = useTranslations('deposit');
  const locale = useLocale();
  const errorMessage = useErrorMessage();
  const { data } = useSWR<Methods>('/payments/methods', fetcher);
  const [amount, setAmount] = useState('25');
  const [method, setMethod] = useState('card');
  const [promo, setPromo] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const limits = data?.methods.find((m) => m.id === method);
  const cents = parseAmountToCents(amount);

  async function submit() {
    if (!cents) return;
    setBusy(true);
    setError(null);
    try {
      const d = await api<Deposit>('/payments/deposits', { method: 'POST', body: { amountCents: cents, method, promoCode: promo || null } });
      if (d.checkoutUrl) window.location.assign(d.checkoutUrl);
    } catch (e) {
      setError(errorMessage(e));
      setBusy(false);
    }
  }

  return (
    <Modal open onClose={onClose} title={t('title')}>
      <div className="space-y-5">
        <div className="relative overflow-hidden rounded-3xl border border-lime/20 bg-gradient-to-br from-lime/10 via-ink-900 to-violet/15 p-5 text-center">
          <div className="grid-lines pointer-events-none absolute inset-0 opacity-60" />
          <div className="relative font-mono text-[10px] tracking-[0.3em] text-ink-400 uppercase">{t('amount')}</div>
          <div className="relative mt-1 flex items-baseline justify-center gap-1">
            <span className="font-mono text-2xl text-ink-400">$</span>
            <input
              inputMode="decimal"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-40 bg-transparent text-center font-mono text-5xl font-bold text-ink-100 tabular outline-none"
              aria-label={t('amount')}
            />
          </div>
          {limits && <div className="relative mt-1 text-[11px] text-ink-500">{t('limits', { min: money(limits.minCents, locale), max: money(limits.maxCents, locale) })}</div>}
        </div>
        <div className="grid grid-cols-3 gap-2">
          {PRESETS.map((p) => (
            <button
              key={p}
              onClick={() => setAmount(String(p / 100))}
              className={clsx(
                'rounded-2xl border py-2.5 font-mono text-sm tabular transition',
                cents === p ? 'border-lime bg-lime/10 text-lime shadow-[0_8px_20px_-10px_rgb(200_255_61/0.8)]' : 'hairline bg-white/[0.03] text-ink-200 hover:border-white/20',
              )}
            >
              {money(p, locale)}
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          {(['card', 'crypto'] as const).map((m) => (
            <button
              key={m}
              onClick={() => setMethod(m)}
              className={clsx(
                'flex items-center gap-3 rounded-2xl border p-3 text-left transition',
                method === m ? 'border-lime/60 bg-lime/10' : 'hairline bg-white/[0.03] hover:border-white/20',
              )}
            >
              <span className={clsx('grid size-10 place-items-center rounded-xl', method === m ? 'bg-lime text-ink-950' : 'bg-white/[0.06] text-ink-300')}>
                {m === 'card' ? <CreditCard className="size-5" /> : <Bitcoin className="size-5" />}
              </span>
              <span className="text-sm font-medium">{t(m)}</span>
            </button>
          ))}
        </div>
        <Field label={t('promo')}>
          <Input value={promo} onChange={(e) => setPromo(e.target.value.toUpperCase())} placeholder="WELCOME10" />
        </Field>
        {data?.sandbox && <p className="rounded-2xl border border-brass/30 bg-brass/10 px-3 py-2 text-xs text-brass">{t('sandbox')}</p>}
        {error && <p className="text-sm text-danger">{error}</p>}
        <Button className="w-full" size="lg" disabled={!cents} loading={busy} onClick={submit}>
          {t('continue')} {cents ? `· ${money(cents, locale)}` : ''}
        </Button>
      </div>
    </Modal>
  );
}
