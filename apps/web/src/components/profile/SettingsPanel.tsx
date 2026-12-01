'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { useToast } from '@/components/Toast';
import { Button, Field, Input } from '@/components/ui';
import { api } from '@/lib/api';
import { useErrorMessage } from '@/lib/errors';
import { dateTime } from '@/lib/format';
import { useSession } from '@/lib/session';
import type { Me } from '@/lib/types';

export function SettingsPanel() {
  const t = useTranslations('settings');
  const locale = useLocale();
  const toast = useToast();
  const errorMessage = useErrorMessage();
  const { me, refresh, setBalance } = useSession();
  const [tradeUrl, setTradeUrl] = useState(me?.tradeUrl ?? '');
  const [limit, setLimit] = useState(me?.dailyDepositLimitCents ? String(me.dailyDepositLimitCents / 100) : '0');
  const [promo, setPromo] = useState('');
  const [busy, setBusy] = useState<string | null>(null);

  async function save(body: Record<string, unknown>, key: string) {
    setBusy(key);
    try {
      await api<Me>('/me/settings', { method: 'PATCH', body });
      await refresh();
      toast(t('saved'), 'success');
    } catch (e) {
      toast(errorMessage(e), 'error');
    } finally {
      setBusy(null);
    }
  }

  if (!me) return null;
  const excluded = me.selfExcludedUntil && new Date(me.selfExcludedUntil) > new Date();

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="panel space-y-4 p-5">
        <Field label={t('tradeUrl')} hint={t('tradeUrlHint')}>
          <Input value={tradeUrl} onChange={(e) => setTradeUrl(e.target.value)} placeholder="https://steamcommunity.com/tradeoffer/new/?partner=…&token=…" />
        </Field>
        <Button loading={busy === 'trade'} onClick={() => save({ tradeUrl }, 'trade')}>
          {t('save')}
        </Button>
        <div className="border-t hairline pt-4">
          <Field label={t('promo')}>
            <div className="flex gap-2">
              <Input value={promo} onChange={(e) => setPromo(e.target.value.toUpperCase())} />
              <Button
                variant="secondary"
                loading={busy === 'promo'}
                onClick={async () => {
                  setBusy('promo');
                  try {
                    const r = await api<{ balanceCents: number }>('/payments/promo/redeem', { method: 'POST', body: { code: promo } });
                    setBalance(r.balanceCents);
                    setPromo('');
                    toast('✓', 'success');
                  } catch (e) {
                    toast(errorMessage(e), 'error');
                  } finally {
                    setBusy(null);
                  }
                }}
              >
                {t('redeem')}
              </Button>
            </div>
          </Field>
        </div>
      </section>

      <section className="panel space-y-4 p-5">
        <h3 className="font-display text-sm font-semibold tracking-wide">{t('responsible')}</h3>
        <Field label={t('dailyLimit')}>
          <div className="flex gap-2">
            <Input inputMode="decimal" value={limit} onChange={(e) => setLimit(e.target.value)} />
            <Button variant="secondary" loading={busy === 'limit'} onClick={() => save({ dailyDepositLimitCents: Math.round(parseFloat(limit || '0') * 100) }, 'limit')}>
              {t('save')}
            </Button>
          </div>
        </Field>
        <div className="space-y-2">
          <div className="text-xs font-medium text-ink-300">{t('selfExclude')}</div>
          {excluded ? (
            <div className="text-sm text-brass">{t('excludedUntil', { date: dateTime(me.selfExcludedUntil!, locale) })}</div>
          ) : (
            <>
              <div className="flex flex-wrap gap-2">
                {[1, 7, 30, 180].map((d) => (
                  <Button key={d} size="sm" variant="danger" loading={busy === `ex${d}`} onClick={() => confirm(t('selfExcludeHint')) && save({ selfExcludeDays: d }, `ex${d}`)}>
                    {t('days', { count: d })}
                  </Button>
                ))}
              </div>
              <p className="text-[11px] text-ink-400">{t('selfExcludeHint')}</p>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
