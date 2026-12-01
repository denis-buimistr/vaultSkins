'use client';

import { useLocale } from 'next-intl';
import { useState } from 'react';
import useSWR from 'swr';
import { AdminTable, PageTitle, Td } from '@/components/admin/AdminTable';
import { useToast } from '@/components/Toast';
import { Badge, Button, Field, Input, Spinner } from '@/components/ui';
import { api, fetcher } from '@/lib/api';
import { useErrorMessage } from '@/lib/errors';
import { money } from '@/lib/format';

interface Promo {
  id: string;
  code: string;
  kind: 'deposit_bonus' | 'balance';
  percent: number;
  amountCents: number;
  maxUses: number | null;
  uses: number;
  expiresAt: string | null;
  active: boolean;
}

export default function AdminPromos() {
  const locale = useLocale();
  const toast = useToast();
  const errorMessage = useErrorMessage();
  const { data, mutate } = useSWR<Promo[]>('/admin/promos', fetcher);
  const [form, setForm] = useState({ code: '', kind: 'deposit_bonus', percent: '10', amount: '1', maxUses: '' });

  async function create() {
    try {
      await api('/admin/promos', {
        method: 'POST',
        body: {
          code: form.code,
          kind: form.kind,
          percent: parseInt(form.percent || '0', 10),
          amountCents: Math.round(parseFloat(form.amount || '0') * 100),
          maxUses: form.maxUses ? parseInt(form.maxUses, 10) : null,
          expiresAt: null,
        },
      });
      setForm({ ...form, code: '' });
      await mutate();
    } catch (e) {
      toast(errorMessage(e), 'error');
    }
  }

  return (
    <div className="space-y-6">
      <PageTitle>Promo codes</PageTitle>
      <section className="panel grid items-end gap-3 p-5 md:grid-cols-6">
        <Field label="Code">
          <Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} />
        </Field>
        <Field label="Kind">
          <select className="h-10 w-full rounded-2xl border border-white/10 bg-ink-900 px-3 text-sm" value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
            <option value="deposit_bonus">Deposit bonus %</option>
            <option value="balance">Free balance</option>
          </select>
        </Field>
        {form.kind === 'deposit_bonus' ? (
          <Field label="Percent">
            <Input value={form.percent} onChange={(e) => setForm({ ...form, percent: e.target.value })} />
          </Field>
        ) : (
          <Field label="Amount (USD)">
            <Input value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} />
          </Field>
        )}
        <Field label="Max uses">
          <Input value={form.maxUses} placeholder="∞" onChange={(e) => setForm({ ...form, maxUses: e.target.value })} />
        </Field>
        <Button onClick={create} disabled={form.code.length < 3}>
          Create
        </Button>
      </section>
      {!data ? (
        <Spinner />
      ) : (
        <AdminTable head={['Code', 'Kind', 'Value', 'Uses', 'Status', '']}>
          {data.map((p) => (
            <tr key={p.id}>
              <Td className="font-mono font-semibold">{p.code}</Td>
              <Td>{p.kind}</Td>
              <Td className="font-mono">{p.kind === 'deposit_bonus' ? `+${p.percent}%` : money(p.amountCents, locale)}</Td>
              <Td className="font-mono">
                {p.uses}
                {p.maxUses ? ` / ${p.maxUses}` : ''}
              </Td>
              <Td>
                <Badge tone={p.active ? 'ok' : 'neutral'}>{p.active ? 'active' : 'disabled'}</Badge>
              </Td>
              <Td>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    await api(`/admin/promos/${p.id}/active`, { method: 'POST', body: { active: !p.active } });
                    await mutate();
                  }}
                >
                  {p.active ? 'Disable' : 'Enable'}
                </Button>
              </Td>
            </tr>
          ))}
        </AdminTable>
      )}
    </div>
  );
}
