'use client';

import { FlaskConical } from 'lucide-react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import useSWR from 'swr';
import { Button, Spinner } from '@/components/ui';
import { api, fetcher } from '@/lib/api';
import { useErrorMessage } from '@/lib/errors';
import { money } from '@/lib/format';
import { useSession } from '@/lib/session';
import type { Deposit } from '@/lib/types';

/**
 * Stand-in for a payment provider's hosted checkout page. A real provider would render its own page;
 * here the user's choice produces an HMAC-signed webhook that goes through the normal webhook path.
 */
export default function SandboxCheckout() {
  const { id } = useParams<{ id: string }>();
  const t = useTranslations('checkout');
  const locale = useLocale();
  const errorMessage = useErrorMessage();
  const { refresh } = useSession();
  const { data, mutate, isLoading } = useSWR<Deposit>(`/payments/deposits/${id}`, fetcher);
  const [busy, setBusy] = useState<'pay' | 'decline' | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function complete(success: boolean) {
    setBusy(success ? 'pay' : 'decline');
    setError(null);
    try {
      const d = await api<Deposit>(`/payments/sandbox/${id}/complete`, { method: 'POST', body: { success } });
      await mutate(d, { revalidate: false });
      await refresh();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mx-auto max-w-md py-10">
      <div className="panel overflow-hidden">
        <div className="flex items-center gap-2 border-b hairline bg-brass/10 px-5 py-3 text-sm font-semibold text-brass">
          <FlaskConical className="size-4" /> {t('title')}
        </div>
        <div className="space-y-5 p-6">
          {isLoading || !data ? (
            <Spinner />
          ) : (
            <>
              <div>
                <div className="text-xs text-ink-400">{data.method.toUpperCase()} · {data.provider}</div>
                <div className="mt-1 font-mono text-4xl font-bold tabular">{money(data.amountCents, locale)}</div>
                {data.bonusCents > 0 && <div className="mt-1 font-mono text-sm text-lime">+ {money(data.bonusCents, locale)} bonus</div>}
              </div>
              <p className="text-sm text-ink-300">{t('notice')}</p>
              {data.status === 'pending' ? (
                <div className="flex gap-2">
                  <Button className="flex-1" size="lg" loading={busy === 'pay'} disabled={!!busy} onClick={() => complete(true)}>
                    {t('pay')}
                  </Button>
                  <Button variant="secondary" size="lg" loading={busy === 'decline'} disabled={!!busy} onClick={() => complete(false)}>
                    {t('decline')}
                  </Button>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className={data.status === 'succeeded' ? 'text-ok' : 'text-danger'}>{t('done', { status: data.status })}</div>
                  <Link href="/" className="inline-block text-sm text-lime underline-offset-2 hover:underline">
                    {t('back')}
                  </Link>
                </div>
              )}
              {error && <p className="text-sm text-danger">{error}</p>}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
