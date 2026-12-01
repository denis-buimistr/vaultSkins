'use client';

import clsx from 'clsx';
import Link from 'next/link';
import { useLocale } from 'next-intl';
import { useState } from 'react';
import useSWR from 'swr';
import { PageTitle } from '@/components/admin/AdminTable';
import { Spinner, Stat, Tabs } from '@/components/ui';
import { fetcher } from '@/lib/api';
import { money } from '@/lib/format';
import { useSession } from '@/lib/session';

interface PeriodStats {
  case_stakes: number;
  case_payouts: number;
  openings: number;
  upgrade_stakes: number;
  upgrade_payouts: number;
  deposits: number;
  withdrawals: number;
  new_users: number;
  active_players: number;
  ggr: number;
}

interface Dashboard {
  today: PeriodStats;
  week: PeriodStats;
  month: PeriodStats;
  pendingReview: number;
  totalUserBalances: number;
  topCases: { slug: string; name: string; openings: number; ggr: number }[];
  dailyGgr: { day: string; ggr: number; deposits: number }[];
}

interface Finance {
  accounts: Record<string, number>;
  walletDrift: unknown[];
  totalUserBalances: number;
}

export default function AdminDashboard() {
  const locale = useLocale();
  const { me } = useSession();
  const [period, setPeriod] = useState<'today' | 'week' | 'month'>('week');
  const { data } = useSWR<Dashboard>('/admin/dashboard', fetcher, { refreshInterval: 15000 });
  const { data: finance } = useSWR<Finance>(me?.role === 'admin' ? '/admin/finance' : null, fetcher);
  if (!data) return <Spinner />;
  const p = data[period];
  const max = Math.max(1, ...data.dailyGgr.map((d) => Math.max(Math.abs(d.ggr), d.deposits)));

  return (
    <div className="space-y-6">
      <PageTitle actions={<Tabs value={period} onChange={setPeriod} items={[{ value: 'today', label: '24h' }, { value: 'week', label: '7d' }, { value: 'month', label: '30d' }]} />}>
        Dashboard
      </PageTitle>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          ['GGR', money(p.ggr, locale), p.ggr >= 0 ? 'text-ok' : 'text-danger'],
          ['Deposits', money(p.deposits, locale)],
          ['Withdrawals', money(p.withdrawals, locale)],
          ['Case stakes', money(p.case_stakes, locale)],
          ['Openings', p.openings.toLocaleString()],
          ['Active players', p.active_players.toLocaleString()],
          ['New users', p.new_users.toLocaleString()],
          ['Effective RTP', p.case_stakes ? `${((p.case_payouts / p.case_stakes) * 100).toFixed(1)}%` : '—'],
        ].map(([label, value, cls]) => (
          <div key={label} className="panel p-4">
            <Stat label={label} value={<span className={cls}>{value}</span>} />
          </div>
        ))}
      </div>

      <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
        <section className="panel p-5">
          <div className="mb-4 flex items-center gap-4 text-xs text-ink-400">
            <span>Last 14 days</span>
            <span className="flex items-center gap-1"><i className="inline-block size-2 rounded-sm bg-lime" /> GGR</span>
            <span className="flex items-center gap-1"><i className="inline-block size-2 rounded-sm bg-ink-500" /> Deposits</span>
          </div>
          <div className="flex h-48 items-end gap-1.5">
            {data.dailyGgr.map((d) => (
              <div key={d.day} className="group relative flex h-full flex-1 items-end gap-0.5" title={`${d.day}: GGR ${money(d.ggr, locale)}, deposits ${money(d.deposits, locale)}`}>
                <div className="w-1/2 rounded-t bg-ink-500" style={{ height: `${(d.deposits / max) * 100}%`, minHeight: 2 }} />
                <div className={clsx('w-1/2 rounded-t', d.ggr >= 0 ? 'bg-lime' : 'bg-danger')} style={{ height: `${(Math.abs(d.ggr) / max) * 100}%`, minHeight: 2 }} />
              </div>
            ))}
          </div>
          <div className="mt-2 flex justify-between font-mono text-[10px] text-ink-500">
            <span>{data.dailyGgr[0]?.day}</span>
            <span>{data.dailyGgr[data.dailyGgr.length - 1]?.day}</span>
          </div>
        </section>
        <section className="panel space-y-4 p-5">
          <Stat label="User balances (liability)" value={money(data.totalUserBalances, locale)} />
          <Link href="/admin/withdrawals?status=manual_review" className="block">
            <Stat label="Withdrawals awaiting review" value={<span className={data.pendingReview ? 'text-brass' : ''}>{data.pendingReview}</span>} />
          </Link>
          <div>
            <div className="mb-2 text-[11px] tracking-wider text-ink-400 uppercase">Top cases (7d)</div>
            <div className="space-y-1.5 text-sm">
              {data.topCases.map((c) => (
                <div key={c.slug} className="flex justify-between gap-2">
                  <span className="truncate">{c.name}</span>
                  <span className="font-mono text-xs text-ink-300 tabular">
                    {c.openings} · {money(c.ggr, locale)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      {finance && (
        <section className="panel p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-display text-sm font-semibold">Ledger accounts</h2>
            <span className={clsx('text-xs', finance.walletDrift.length ? 'text-danger' : 'text-ok')}>
              {finance.walletDrift.length ? `Wallet drift: ${finance.walletDrift.length}` : 'Wallets reconcile with ledger ✓'}
            </span>
          </div>
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
            {Object.entries(finance.accounts).map(([acc, v]) => (
              <div key={acc} className="rounded-2xl border hairline bg-white/[0.02] px-3 py-2">
                <div className="font-mono text-[11px] text-ink-400">{acc}</div>
                <div className={clsx('font-mono text-sm tabular', v >= 0 ? 'text-ink-100' : 'text-ink-300')}>{money(v, locale)}</div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
