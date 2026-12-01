'use client';

import { useLocale } from 'next-intl';
import { useState } from 'react';
import useSWR from 'swr';
import { AdminTable, PageTitle, Td } from '@/components/admin/AdminTable';
import { Badge, Spinner } from '@/components/ui';
import { fetcher } from '@/lib/api';
import { dateTime, money } from '@/lib/format';
import type { Deposit } from '@/lib/types';

export default function AdminDeposits() {
  const locale = useLocale();
  const [status, setStatus] = useState('');
  const { data } = useSWR<Deposit[]>(`/admin/deposits?status=${status}`, fetcher, { refreshInterval: 10000 });
  return (
    <div>
      <PageTitle
        actions={
          <select className="h-9 rounded-2xl border border-white/10 bg-ink-900 px-3 text-sm" value={status} onChange={(e) => setStatus(e.target.value)}>
            {['', 'pending', 'succeeded', 'failed'].map((s) => (
              <option key={s} value={s}>
                {s || 'All'}
              </option>
            ))}
          </select>
        }
      >
        Deposits
      </PageTitle>
      {!data ? (
        <Spinner />
      ) : (
        <AdminTable head={['Status', 'Provider', 'Method', 'Amount', 'Bonus', 'Created', 'Completed', 'ID']}>
          {data.map((d) => (
            <tr key={d.id}>
              <Td>
                <Badge tone={d.status === 'succeeded' ? 'ok' : d.status === 'pending' ? 'brass' : 'danger'}>{d.status}</Badge>
              </Td>
              <Td>{d.provider}</Td>
              <Td>{d.method}</Td>
              <Td className="font-mono tabular">{money(d.amountCents, locale)}</Td>
              <Td className="font-mono text-lime tabular">{d.bonusCents ? money(d.bonusCents, locale) : ''}</Td>
              <Td className="text-xs text-ink-300">{dateTime(d.createdAt, locale)}</Td>
              <Td className="text-xs text-ink-300">{d.completedAt ? dateTime(d.completedAt, locale) : '—'}</Td>
              <Td className="font-mono text-[10px] text-ink-500">{d.id}</Td>
            </tr>
          ))}
        </AdminTable>
      )}
    </div>
  );
}
