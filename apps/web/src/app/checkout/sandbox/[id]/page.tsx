'use client';

import { CheckCircle2, FlaskConical, Lock, XCircle } from 'lucide-react';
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

  const ok = data?.status === 'succeeded';

  return (
    <div className="mx-auto max-w-md py-6 sm:py-12">
      <div className="panel overflow-hidden">
        <div className="flex items-center justify-between border-b hairline bg-brass/10 px-5 py-3">
          <span className="flex items-center gap-2 text-sm font-semibold text-brass">
            <FlaskConical className="size-4" /> {t('title')}
          </span>
          <span className="flex items-center gap-1 font-mono text-[10px] text-ink-400">
            <Lock className="size-3" /> TLS
          </span>
        </div>
        <div className="space-y-6 p-6">
          {isLoading || !data ? (
            <Spinner />
          ) : data.status === 'pending' ? (
            <>
              <div className="relative overflow-hidden rounded-3xl border hairline bg-gradient-to-br from-ink-800 to-ink-950 p-5">
                <div className="grid-lines pointer-events-none absolute inset-0 opacity-60" />
                <div className="relative flex items-start justify-between">
                  <div className="font-mono text-[10px] tracking-[0.25em] text-ink-400 uppercase">{data.method}</div>
                  <div className="font-display text-xs font-bold tracking-[0.2em] text-ink-300">VAULT</div>
                </div>
                <div className="relative mt-6 font-mono text-4xl font-bold tabular">{money(data.amountCents, locale)}</div>
                {data.bonusCents > 0 && <div className="relative mt-1 font-mono text-sm text-lime">+ {money(data.bonusCents, locale)} bonus</div>}
                <div className="relative mt-4 font-mono text-[10px] text-ink-500">#{data.id.slice(0, 8)} · {data.provider}</div>
              </div>
              <p className="text-sm leading-relaxed text-ink-300">{t('notice')}</p>
              <div className="flex gap-2">
                <Button className="flex-1" size="lg" loading={busy === 'pay'} disabled={!!busy} onClick={() => complete(true)}>
                  {t('pay')}
                </Button>
                <Button variant="secondary" size="lg" loading={busy === 'decline'} disabled={!!busy} onClick={() => complete(false)}>
                  {t('decline')}
                </Button>
              </div>
            </>
          ) : (
            <div className="animate-pop flex flex-col items-center py-4 text-center">
              <div className={`grid size-20 place-items-center rounded-full ${ok ? 'bg-ok/15 text-ok shadow-[0_0_40px_-6px_var(--color-ok)]' : 'bg-danger/15 text-danger'}`}>
                {ok ? <CheckCircle2 className="size-10" /> : <XCircle className="size-10" />}
              </div>
              <div className="mt-4 font-display text-xl font-bold">{t('done', { status: data.status })}</div>
              <div className="mt-1 font-mono text-2xl text-lime tabular">{money(data.amountCents + (ok ? data.bonusCents : 0), locale)}</div>
              <Link href="/" className="mt-6 inline-flex h-11 items-center rounded-2xl border border-white/10 bg-white/[0.05] px-5 text-sm font-medium hover:bg-white/[0.09]">
                {t('back')}
              </Link>
            </div>
          )}
          {error && <p className="text-sm text-danger">{error}</p>}
        </div>
      </div>
    </div>
  );
}
