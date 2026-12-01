'use client';

import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Suspense, useState } from 'react';
import useSWR from 'swr';
import { AdminTable, PageTitle, Td } from '@/components/admin/AdminTable';
import { useToast } from '@/components/Toast';
import { Badge, Button, Spinner } from '@/components/ui';
import { api, fetcher } from '@/lib/api';
import { useErrorMessage } from '@/lib/errors';
import { dateTime, money } from '@/lib/format';
import type { Withdrawal } from '@/lib/types';

const STATUSES = ['', 'manual_review', 'requested', 'purchasing', 'sent', 'protection_window', 'settled', 'failed', 'cancelled'];

export default function Page() {
  return (
    <Suspense fallback={<Spinner />}>
      <AdminWithdrawals />
    </Suspense>
  );
}

function AdminWithdrawals() {
  const locale = useLocale();
  const t = useTranslations('withdrawal');
  const toast = useToast();
  const errorMessage = useErrorMessage();
  const params = useSearchParams();
  const [status, setStatus] = useState(params.get('status') ?? '');
  const { data, mutate } = useSWR<Withdrawal[]>(`/admin/withdrawals?status=${status}`, fetcher, { refreshInterval: 5000 });

  async function act(id: string, action: 'approve' | 'reject') {
    try {
      const reason = action === 'reject' ? prompt('Reject reason') ?? 'Rejected' : undefined;
      await api(`/admin/withdrawals/${id}/${action}`, { method: 'POST', body: reason ? { reason } : {} });
      await mutate();
    } catch (e) {
      toast(errorMessage(e), 'error');
    }
  }

  return (
    <div>
      <PageTitle
        actions={
          <select className="h-9 rounded-2xl border border-white/10 bg-ink-900 px-3 text-sm" value={status} onChange={(e) => setStatus(e.target.value)}>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s ? t(s) : 'All'}
              </option>
            ))}
          </select>
        }
      >
        Withdrawals
      </PageTitle>
      {!data ? (
        <Spinner />
      ) : (
        <AdminTable head={['Item', 'User', 'Price', 'Status', 'Order', 'Created', '']}>
          {data.map((w) => (
            <tr key={w.id}>
              <Td>
                <div className="flex items-center gap-2">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={w.item.imageUrl} alt="" className="h-7 w-10 object-contain" />
                  <span className="max-w-56 truncate">{w.item.marketHashName}</span>
                </div>
              </Td>
              <Td>
                <Link href={`/admin/users/${w.userId}`} className="font-mono text-xs hover:text-lime">
                  {w.userId.slice(0, 8)}
                </Link>
              </Td>
              <Td className="font-mono tabular">{money(w.priceCents, locale)}</Td>
              <Td>
                <Badge tone={w.status === 'settled' ? 'ok' : w.status === 'manual_review' ? 'brass' : w.status === 'failed' || w.status === 'cancelled' ? 'danger' : 'lime'}>
                  {t(w.status)}
                </Badge>
                {w.failureReason && <div className="text-[10px] text-danger">{w.failureReason}</div>}
              </Td>
              <Td className="font-mono text-[10px] text-ink-400">{w.externalId ?? '—'}</Td>
              <Td className="text-xs text-ink-300">{dateTime(w.createdAt, locale)}</Td>
              <Td>
                {(w.status === 'manual_review' || w.status === 'requested') && (
                  <div className="flex gap-1">
                    {w.status === 'manual_review' && (
                      <Button size="sm" onClick={() => act(w.id, 'approve')}>
                        Approve
                      </Button>
                    )}
                    <Button size="sm" variant="danger" onClick={() => act(w.id, 'reject')}>
                      Reject
                    </Button>
                  </div>
                )}
              </Td>
            </tr>
          ))}
        </AdminTable>
      )}
    </div>
  );
}
