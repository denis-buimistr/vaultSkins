'use client';

import clsx from 'clsx';
import { useLocale, useTranslations } from 'next-intl';
import { useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import useSWR from 'swr';
import useSWRInfinite from 'swr/infinite';
import { ItemCard } from '@/components/ItemCard';
import { SteamButton } from '@/components/Header';
import { SettingsPanel } from '@/components/profile/SettingsPanel';
import { useToast } from '@/components/Toast';
import { Badge, Button, Empty, Modal, Spinner, Stat, Tabs } from '@/components/ui';
import { api, fetcher } from '@/lib/api';
import { useErrorMessage } from '@/lib/errors';
import { date, dateTime, money } from '@/lib/format';
import { useSession } from '@/lib/session';
import type { Deposit, InventoryItem, InventoryPage, OpeningHistory, Page, StatementLine, UpgradeHistory, Withdrawal } from '@/lib/types';

type Tab = 'inventory' | 'history' | 'transactions' | 'withdrawals' | 'deposits' | 'settings';

export default function ProfilePage() {
  return (
    <Suspense fallback={<Spinner />}>
      <Profile />
    </Suspense>
  );
}

function Profile() {
  const t = useTranslations('profile');
  const locale = useLocale();
  const { me, loading } = useSession();
  const params = useSearchParams();
  const [tab, setTab] = useState<Tab>((params.get('tab') as Tab) ?? 'inventory');
  const { data: inv } = useSWR<InventoryPage>(me ? '/inventory?status=owned' : null, fetcher);

  if (loading) return <Spinner />;
  if (!me) return <div className="py-20 text-center"><SteamButton /></div>;

  return (
    <div className="space-y-6">
      <section className="panel relative overflow-hidden p-5">
        <div className="pointer-events-none absolute -top-20 -right-20 size-60 rounded-full bg-violet/20 blur-[80px]" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-4">
            <div className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-2xl border border-lime/30 bg-lime/10 font-display text-2xl font-bold text-lime">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {me.avatarUrl ? <img src={me.avatarUrl} alt="" className="size-full object-cover" /> : me.nickname.slice(0, 1).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="truncate font-display text-xl font-semibold">{me.nickname}</div>
              <div className="text-xs text-ink-400">{t('memberSince', { date: date(me.createdAt, locale) })}</div>
              <div className="truncate font-mono text-[10px] text-ink-500">SteamID {me.steamId}</div>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:gap-3">
            <div className="rounded-2xl border hairline bg-white/[0.03] px-4 py-3">
              <Stat label={t('balance')} value={<span className="text-lime">{money(me.balanceCents, locale)}</span>} />
            </div>
            <div className="rounded-2xl border hairline bg-white/[0.03] px-4 py-3">
              <Stat label={t('inventoryValue')} value={money(inv?.ownedValueCents ?? 0, locale)} />
            </div>
          </div>
        </div>
      </section>

      <Tabs<Tab>
        value={tab}
        onChange={setTab}
        items={[
          { value: 'inventory', label: `${t('inventory')}${inv ? ` · ${inv.ownedCount}` : ''}` },
          { value: 'history', label: t('history') },
          { value: 'transactions', label: t('transactions') },
          { value: 'withdrawals', label: t('withdrawals') },
          { value: 'deposits', label: t('deposits') },
          { value: 'settings', label: t('settings') },
        ]}
      />

      {tab === 'inventory' && <InventoryTab />}
      {tab === 'history' && <HistoryTab />}
      {tab === 'transactions' && <TransactionsTab />}
      {tab === 'withdrawals' && <WithdrawalsTab />}
      {tab === 'deposits' && <DepositsTab />}
      {tab === 'settings' && <SettingsPanel />}
    </div>
  );
}

function InventoryTab() {
  const t = useTranslations('profile');
  const locale = useLocale();
  const toast = useToast();
  const errorMessage = useErrorMessage();
  const { me, setBalance } = useSession();
  const [filter, setFilter] = useState<'owned' | 'all'>('owned');
  const [withdrawItem, setWithdrawItem] = useState<InventoryItem | null>(null);
  const { data, size, setSize, mutate, isLoading } = useSWRInfinite<InventoryPage>(
    (i, prev) => (i > 0 && !prev?.nextCursor ? null : `/inventory?status=${filter}${prev?.nextCursor ? `&cursor=${encodeURIComponent(prev.nextCursor)}` : ''}`),
    fetcher,
  );
  const items = data?.flatMap((p) => p.items) ?? [];
  const hasMore = !!data?.[data.length - 1]?.nextCursor;

  async function sell(ids: string[], all = false) {
    try {
      const res = await api<{ creditedCents: number; balanceCents: number }>('/inventory/sell', { method: 'POST', body: { ids, all } });
      setBalance(res.balanceCents);
      toast(`+${money(res.creditedCents, locale)}`, 'success');
      await mutate();
    } catch (e) {
      toast(errorMessage(e), 'error');
    }
  }

  async function withdraw(item: InventoryItem) {
    try {
      await api('/withdrawals', { method: 'POST', body: { inventoryItemId: item.id } });
      setWithdrawItem(null);
      await mutate();
      toast('✓', 'success');
    } catch (e) {
      toast(errorMessage(e), 'error');
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <Tabs value={filter} onChange={setFilter} items={[{ value: 'owned', label: t('filter.owned') }, { value: 'all', label: t('filter.all') }]} />
        {filter === 'owned' && items.length > 0 && (
          <Button variant="secondary" size="sm" onClick={() => sell([], true)}>
            {t('sellAll')} · {money(data?.[0]?.ownedValueCents ?? 0, locale)}
          </Button>
        )}
      </div>
      {isLoading ? (
        <Spinner />
      ) : items.length === 0 ? (
        <Empty>{t('empty')}</Empty>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {items.map((i) => (
            <ItemCard
              key={i.id}
              item={i.item}
              locale={locale}
              dim={i.status !== 'owned'}
              topRight={i.status !== 'owned' ? <Badge>{t(`status.${i.status}`)}</Badge> : undefined}
              footer={
                i.status === 'owned' ? (
                  <div className="mt-2 grid grid-cols-2 gap-1">
                    <Button size="sm" variant="secondary" onClick={() => sell([i.id])}>
                      {t('sell')}
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => (me?.tradeUrl ? setWithdrawItem(i) : toast(t('tradeUrlMissing'), 'error'))}>
                      {t('withdraw')}
                    </Button>
                  </div>
                ) : null
              }
            />
          ))}
        </div>
      )}
      {hasMore && (
        <div className="text-center">
          <Button variant="secondary" onClick={() => setSize(size + 1)}>
            {t('loadMore')}
          </Button>
        </div>
      )}
      <Modal open={!!withdrawItem} onClose={() => setWithdrawItem(null)} title={t('withdraw')}>
        {withdrawItem && (
          <div className="space-y-4">
            <div className="mx-auto max-w-[180px]">
              <ItemCard item={withdrawItem.item} locale={locale} />
            </div>
            <p className="text-sm text-ink-300">{t('withdrawConfirm', { item: withdrawItem.item.name })}</p>
            <Button className="w-full" onClick={() => withdraw(withdrawItem)}>
              {t('withdraw')}
            </Button>
          </div>
        )}
      </Modal>
    </div>
  );
}

function HistoryTab() {
  const t = useTranslations('profile');
  const locale = useLocale();
  const [kind, setKind] = useState<'openings' | 'upgrades'>('openings');
  const { data: openings } = useSWR<Page<OpeningHistory>>(kind === 'openings' ? '/games/openings' : null, fetcher);
  const { data: upgrades } = useSWR<Page<UpgradeHistory>>(kind === 'upgrades' ? '/games/upgrades' : null, fetcher);
  return (
    <div className="space-y-4">
      <Tabs value={kind} onChange={setKind} items={[{ value: 'openings', label: t('openings') }, { value: 'upgrades', label: t('upgrades') }]} />
      <div className="panel divide-y divide-white/[0.05] overflow-hidden">
        {kind === 'openings' &&
          (openings?.items.length ? (
            openings.items.map((o) => (
              <Row key={o.id} img={o.item.imageUrl} color={o.item.rarityColor} title={o.item.name} sub={`${o.caseSlug ?? ''} · ${dateTime(o.createdAt, locale)} · nonce ${o.nonce} · roll ${o.roll.toFixed(6)}`}>
                <span className="text-ink-400">−{money(o.priceCents, locale)}</span>
                <span className="text-lime">+{money(o.item.priceCents, locale)}</span>
              </Row>
            ))
          ) : (
            <div className="p-6"><Empty>{t('empty')}</Empty></div>
          ))}
        {kind === 'upgrades' &&
          (upgrades?.items.length ? (
            upgrades.items.map((u) => (
              <Row key={u.id} img={u.target.imageUrl} color={u.target.rarityColor} title={u.target.name} sub={`${dateTime(u.createdAt, locale)} · ${(u.chance * 100).toFixed(2)}% · roll ${u.roll.toFixed(6)}`}>
                <span className="text-ink-400">−{money(u.stakeCents, locale)}</span>
                <Badge tone={u.win ? 'ok' : 'danger'}>{u.win ? t('won') : t('lost')}</Badge>
              </Row>
            ))
          ) : (
            <div className="p-6"><Empty>{t('empty')}</Empty></div>
          ))}
      </div>
    </div>
  );
}

function Row({ img, color, title, sub, children }: { img: string; color: string; title: string; sub: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3">
      <div className="relative grid size-12 shrink-0 place-items-center rounded-lg bg-white/[0.04]">
        <div className="absolute inset-x-0 bottom-0 h-0.5" style={{ background: color }} />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={img} alt="" className="h-9 object-contain" />
      </div>
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm font-medium">{title}</div>
        <div className="truncate font-mono text-[11px] text-ink-400">{sub}</div>
      </div>
      <div className="flex flex-col items-end gap-0.5 font-mono text-xs tabular">{children}</div>
    </div>
  );
}

function TransactionsTab() {
  const t = useTranslations();
  const locale = useLocale();
  const { data, size, setSize } = useSWRInfinite<Page<StatementLine>>(
    (i, prev) => (i > 0 && !prev?.nextCursor ? null : `/wallet/transactions${prev?.nextCursor ? `?cursor=${prev.nextCursor}` : ''}`),
    fetcher,
  );
  const items = data?.flatMap((p) => p.items) ?? [];
  if (!data) return <Spinner />;
  if (!items.length) return <Empty>{t('profile.empty')}</Empty>;
  return (
    <div className="space-y-3">
      <div className="panel overflow-x-auto">
        <table className="w-full text-sm">
          <tbody className="divide-y divide-white/[0.05]">
            {items.map((l, i) => (
              <tr key={`${l.id}-${i}`}>
                <td className="px-4 py-3">{t.has(`tx.${l.kind}`) ? t(`tx.${l.kind}`) : l.kind}</td>
                <td className="px-4 py-3 text-xs text-ink-400">{dateTime(l.createdAt, locale)}</td>
                <td className={clsx('px-4 py-3 text-right font-mono tabular', l.amountCents >= 0 ? 'text-ok' : 'text-ink-200')}>
                  {l.amountCents >= 0 ? '+' : ''}
                  {money(l.amountCents, locale)}
                </td>
                <td className="px-4 py-3 text-right font-mono text-xs text-ink-400 tabular">{money(l.balanceAfterCents, locale)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {data[data.length - 1]?.nextCursor && (
        <div className="text-center">
          <Button variant="secondary" onClick={() => setSize(size + 1)}>
            {t('profile.loadMore')}
          </Button>
        </div>
      )}
    </div>
  );
}

const WD_STEPS = ['requested', 'purchasing', 'sent', 'protection_window', 'settled'];

function WithdrawalsTab() {
  const t = useTranslations();
  const locale = useLocale();
  const toast = useToast();
  const errorMessage = useErrorMessage();
  const { data, mutate } = useSWR<Withdrawal[]>('/withdrawals', fetcher, { refreshInterval: 4000 });
  if (!data) return <Spinner />;
  if (!data.length) return <Empty>{t('profile.empty')}</Empty>;
  return (
    <div className="space-y-3">
      {data.map((w) => {
        const step = WD_STEPS.indexOf(w.status === 'manual_review' ? 'requested' : w.status);
        return (
          <div key={w.id} className="panel flex flex-wrap items-center gap-4 p-4">
            <div className="w-28 shrink-0">
              <ItemCard item={w.item} locale={locale} compact />
            </div>
            <div className="min-w-0 flex-1 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={w.status === 'settled' ? 'ok' : w.status === 'failed' || w.status === 'cancelled' ? 'danger' : 'lime'}>{t(`withdrawal.${w.status}`)}</Badge>
                <span className="text-xs text-ink-400">{dateTime(w.createdAt, locale)}</span>
              </div>
              {step >= 0 && (
                <div className="flex gap-1">
                  {WD_STEPS.map((s, i) => (
                    <div key={s} className={clsx('h-1.5 flex-1 rounded-full', i <= step ? 'bg-lime' : 'bg-ink-700')} title={t(`withdrawal.${s}`)} />
                  ))}
                </div>
              )}
              {w.failureReason && <div className="text-xs text-danger">{w.failureReason}</div>}
            </div>
            {(w.status === 'requested' || w.status === 'manual_review') && (
              <Button
                size="sm"
                variant="danger"
                onClick={async () => {
                  try {
                    await api(`/withdrawals/${w.id}/cancel`, { method: 'POST' });
                    await mutate();
                  } catch (e) {
                    toast(errorMessage(e), 'error');
                  }
                }}
              >
                {t('profile.cancel')}
              </Button>
            )}
          </div>
        );
      })}
    </div>
  );
}

function DepositsTab() {
  const t = useTranslations('profile');
  const locale = useLocale();
  const { data } = useSWR<Deposit[]>('/payments/deposits', fetcher);
  if (!data) return <Spinner />;
  if (!data.length) return <Empty>{t('empty')}</Empty>;
  return (
    <div className="panel divide-y divide-white/[0.05]">
      {data.map((d) => (
        <div key={d.id} className="flex items-center gap-4 px-4 py-3 text-sm">
          <Badge tone={d.status === 'succeeded' ? 'ok' : d.status === 'pending' ? 'brass' : 'danger'}>{d.status}</Badge>
          <span className="text-ink-300">{d.method}</span>
          <span className="text-xs text-ink-400">{dateTime(d.createdAt, locale)}</span>
          <span className="ml-auto font-mono tabular">{money(d.amountCents, locale)}</span>
          {d.bonusCents > 0 && <span className="font-mono text-xs text-lime">+{money(d.bonusCents, locale)}</span>}
          {d.status === 'pending' && d.checkoutUrl && (
            <a href={d.checkoutUrl} className="text-xs text-lime hover:underline">
              →
            </a>
          )}
        </div>
      ))}
    </div>
  );
}
