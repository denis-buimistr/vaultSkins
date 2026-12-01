'use client';

import { useParams } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import useSWR from 'swr';
import { AdminTable, PageTitle, Td } from '@/components/admin/AdminTable';
import { useToast } from '@/components/Toast';
import { Badge, Button, Field, Input, Spinner, Stat } from '@/components/ui';
import { api, fetcher } from '@/lib/api';
import { useErrorMessage } from '@/lib/errors';
import { dateTime, money } from '@/lib/format';
import { useSession } from '@/lib/session';
import type { StatementLine } from '@/lib/types';
import type { AdminUserRow } from '../page';

interface UserDetail {
  user: AdminUserRow;
  tradeUrl: string | null;
  banReason: string | null;
  lastIp: string | null;
  selfExcludedUntil: string | null;
  stats: { openings: number; wagered: number; won: number; deposited: number; withdrawn: number };
  transactions: StatementLine[];
}

export default function AdminUser() {
  const { id } = useParams<{ id: string }>();
  const locale = useLocale();
  const tt = useTranslations('tx');
  const toast = useToast();
  const errorMessage = useErrorMessage();
  const { me } = useSession();
  const { data, mutate } = useSWR<UserDetail>(`/admin/users/${id}`, fetcher);
  const [reason, setReason] = useState('');
  const [amount, setAmount] = useState('');

  async function act(path: string, body: unknown) {
    try {
      await api(`/admin/users/${id}/${path}`, { method: 'POST', body });
      await mutate();
      toast('Done', 'success');
    } catch (e) {
      toast(errorMessage(e), 'error');
    }
  }

  if (!data) return <Spinner />;
  const u = data.user;
  const isAdmin = me?.role === 'admin';

  return (
    <div className="space-y-6">
      <PageTitle actions={u.banned ? <Badge tone="danger">banned: {data.banReason}</Badge> : null}>
        {u.nickname} <span className="font-mono text-sm text-ink-400">{u.steamId}</span>
      </PageTitle>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-6">
        {[
          ['Balance', money(u.balanceCents, locale)],
          ['Deposited', money(data.stats.deposited, locale)],
          ['Withdrawn', money(data.stats.withdrawn, locale)],
          ['Wagered', money(data.stats.wagered, locale)],
          ['Won (items)', money(data.stats.won, locale)],
          ['Openings', data.stats.openings],
        ].map(([l, v]) => (
          <div key={String(l)} className="panel p-3">
            <Stat label={l} value={v} />
          </div>
        ))}
      </div>
      <div className="text-xs text-ink-400">
        Role: {u.role} · last IP: {data.lastIp ?? '—'} · trade URL: {data.tradeUrl ?? '—'} {data.selfExcludedUntil && `· self-excluded until ${dateTime(data.selfExcludedUntil, locale)}`}
      </div>

      <section className="panel grid gap-4 p-5 md:grid-cols-2">
        <div className="space-y-2">
          <Field label="Reason (ban / adjustment)">
            <Input value={reason} onChange={(e) => setReason(e.target.value)} />
          </Field>
          <div className="flex gap-2">
            {u.banned ? (
              <Button variant="secondary" onClick={() => act('unban', {})}>
                Unban
              </Button>
            ) : (
              <Button variant="danger" onClick={() => act('ban', { reason })}>
                Ban & revoke sessions
              </Button>
            )}
          </div>
        </div>
        {isAdmin && (
          <div className="space-y-2">
            <Field label="Balance adjustment (USD, negative to debit)">
              <Input inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </Field>
            <div className="flex flex-wrap gap-2">
              <Button variant="secondary" disabled={!amount || !reason} onClick={() => act('balance', { amountCents: Math.round(parseFloat(amount) * 100), reason })}>
                Post adjustment
              </Button>
              {(['user', 'support', 'admin'] as const).map((r) => (
                <Button key={r} size="sm" variant="ghost" disabled={u.role === r} onClick={() => act('role', { role: r })}>
                  Make {r}
                </Button>
              ))}
            </div>
          </div>
        )}
      </section>

      <AdminTable head={['Kind', 'Time', 'Amount', 'Balance after']}>
        {data.transactions.map((l, i) => (
          <tr key={`${l.id}-${i}`}>
            <Td>{tt.has(l.kind) ? tt(l.kind) : l.kind}</Td>
            <Td className="text-xs text-ink-300">{dateTime(l.createdAt, locale)}</Td>
            <Td className={`font-mono tabular ${l.amountCents >= 0 ? 'text-ok' : ''}`}>{money(l.amountCents, locale)}</Td>
            <Td className="font-mono text-ink-300 tabular">{money(l.balanceAfterCents, locale)}</Td>
          </tr>
        ))}
      </AdminTable>
    </div>
  );
}
