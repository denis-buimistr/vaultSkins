'use client';

import clsx from 'clsx';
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
      <div className="space-y-4">
        <div className="grid grid-cols-3 gap-2">
          {PRESETS.map((p) => (
            <button
              key={p}
              onClick={() => setAmount(String(p / 100))}
              className={clsx(
                'rounded-xl border py-2 font-mono text-sm tabular transition',
                cents === p ? 'border-lime bg-lime/10 text-lime' : 'border-ink-600 bg-ink-900 text-ink-200 hover:border-ink-400',
              )}
            >
              {money(p, locale)}
            </button>
          ))}
        </div>
        <Field label={t('amount')} hint={limits ? t('limits', { min: money(limits.minCents, locale), max: money(limits.maxCents, locale) }) : undefined}>
          <Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <Field label={t('method')}>
          <div className="grid grid-cols-2 gap-2">
            {(['card', 'crypto'] as const).map((m) => (
              <button
                key={m}
                onClick={() => setMethod(m)}
                className={clsx('rounded-xl border py-2 text-sm', method === m ? 'border-lime bg-lime/10 text-lime' : 'border-ink-600 bg-ink-900 text-ink-200')}
              >
                {t(m)}
              </button>
            ))}
          </div>
        </Field>
        <Field label={t('promo')}>
          <Input value={promo} onChange={(e) => setPromo(e.target.value.toUpperCase())} placeholder="WELCOME10" />
        </Field>
        {data?.sandbox && <p className="rounded-lg bg-brass/10 px-3 py-2 text-xs text-brass">{t('sandbox')}</p>}
        {error && <p className="text-sm text-danger">{error}</p>}
        <Button className="w-full" size="lg" disabled={!cents} loading={busy} onClick={submit}>
          {t('continue')} {cents ? `· ${money(cents, locale)}` : ''}
        </Button>
      </div>
    </Modal>
  );
}
