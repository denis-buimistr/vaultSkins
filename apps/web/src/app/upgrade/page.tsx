'use client';

import clsx from 'clsx';
import { upgradeChance } from '@vault/shared';
import { Search } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useMemo, useState } from 'react';
import useSWR from 'swr';
import { ItemCard } from '@/components/ItemCard';
import { SteamButton } from '@/components/Header';
import { useToast } from '@/components/Toast';
import { Button, Empty, Field, Input, Spinner } from '@/components/ui';
import { api, fetcher } from '@/lib/api';
import { useErrorMessage } from '@/lib/errors';
import { money } from '@/lib/format';
import { useSession } from '@/lib/session';
import type { InventoryPage, Item, UpgradeResponse } from '@/lib/types';

interface GameConfig {
  upgradeHouseEdge: number;
  upgradeMinChance: number;
  upgradeMaxChance: number;
}

function useDebounced<T>(value: T, ms: number): T {
  const [v, setV] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => setV(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return v;
}

export default function UpgradePage() {
  const t = useTranslations('upgrade');
  const locale = useLocale();
  const toast = useToast();
  const errorMessage = useErrorMessage();
  const { me, setBalance, loading } = useSession();
  const { data: cfg } = useSWR<GameConfig>('/games/config', fetcher);
  const { data: inv, mutate: reloadInv } = useSWR<InventoryPage>(me ? '/inventory?status=owned' : null, fetcher);

  const [selected, setSelected] = useState<string[]>([]);
  const [balanceStake, setBalanceStake] = useState('0');
  const [target, setTarget] = useState<Item | null>(null);
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [result, setResult] = useState<UpgradeResponse | null>(null);
  const [spinning, setSpinning] = useState(false);

  const items = inv?.items ?? [];
  const stakeItems = items.filter((i) => selected.includes(i.id));
  const balanceStakeCents = Math.max(0, Math.round(parseFloat(balanceStake || '0') * 100) || 0);
  const stake = stakeItems.reduce((s, i) => s + i.item.priceCents, 0) + balanceStakeCents;
  const edge = cfg?.upgradeHouseEdge ?? 0.1;
  const chance = target && stake > 0 ? upgradeChance(stake, target.priceCents, edge) : 0;
  const valid = !!target && stake > 0 && target.priceCents > stake && chance >= (cfg?.upgradeMinChance ?? 0.01);

  const q = useDebounced(query, 250);
  const minTarget = Math.max(1, Math.ceil(stake * 1.15));
  const { data: targets } = useSWR<Item[]>(`/items?q=${encodeURIComponent(q)}&minCents=${minTarget}&limit=48`, fetcher);

  const arc = useMemo(() => {
    const r = 120;
    const c = 2 * Math.PI * r;
    return { r, c, len: c * chance };
  }, [chance]);

  async function roll() {
    if (!target) return;
    setBusy(true);
    setResult(null);
    try {
      const res = await api<UpgradeResponse>('/games/upgrade', { method: 'POST', body: { inventoryIds: selected, balanceStakeCents, targetItemId: target.id } });
      setSpinning(true);
      // pointer lands on the actual roll; several full turns for drama
      setRotation((prev) => prev - (prev % 360) + 360 * 5 + res.roll * 360);
      setTimeout(() => {
        setSpinning(false);
        setResult(res);
        setBalance(res.balanceCents);
        setSelected([]);
        setBalanceStake('0');
        void reloadInv();
        toast(res.win ? t('win') : t('lose'), res.win ? 'success' : 'info');
      }, 4200);
    } catch (e) {
      toast(errorMessage(e), 'error');
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <Spinner />;
  if (!me) return <div className="py-20 text-center"><SteamButton /></div>;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold">{t('title')}</h1>
        <p className="mt-1 max-w-2xl text-sm text-ink-400">{t('subtitle')}</p>
      </div>

      <section className="panel grid items-center gap-6 p-5 lg:grid-cols-[1fr_300px_1fr]">
        <div className="space-y-3">
          <div className="text-xs tracking-widest text-ink-400 uppercase">{t('stake')}</div>
          <div className="font-mono text-3xl font-bold tabular">{money(stake, locale)}</div>
          <div className="flex flex-wrap gap-2">
            {stakeItems.map((i) => (
              <div key={i.id} className="w-20">
                <ItemCard item={i.item} locale={locale} compact onClick={() => setSelected((s) => s.filter((x) => x !== i.id))} />
              </div>
            ))}
          </div>
          <Field label={t('addBalance')}>
            <Input inputMode="decimal" value={balanceStake} onChange={(e) => setBalanceStake(e.target.value)} className="max-w-40" />
          </Field>
        </div>

        <div className="relative mx-auto size-[280px]">
          <svg viewBox="0 0 280 280" className="absolute inset-0 -rotate-90">
            <circle cx="140" cy="140" r={arc.r} fill="none" stroke="var(--color-ink-700)" strokeWidth="16" />
            <circle
              cx="140"
              cy="140"
              r={arc.r}
              fill="none"
              stroke="var(--color-lime)"
              strokeWidth="16"
              strokeDasharray={`${arc.len} ${arc.c}`}
              style={{ transition: 'stroke-dasharray 0.4s ease', filter: 'drop-shadow(0 0 8px rgb(198 244 50 / 0.5))' }}
            />
            {Array.from({ length: 60 }).map((_, i) => (
              <line key={i} x1="140" y1="6" x2="140" y2={i % 5 === 0 ? 16 : 11} stroke="var(--color-ink-600)" strokeWidth="1.5" transform={`rotate(${i * 6} 140 140)`} />
            ))}
          </svg>
          <div
            className="absolute inset-0"
            style={{ transform: `rotate(${rotation}deg)`, transition: spinning ? 'transform 4s cubic-bezier(0.12, 0.75, 0.15, 1)' : 'none' }}
          >
            <div className="absolute top-1 left-1/2 h-10 w-1 -translate-x-1/2 rounded-full bg-ink-100 shadow-[0_0_10px_white]" />
          </div>
          <div className="absolute inset-12 flex flex-col items-center justify-center rounded-full border hairline bg-ink-900">
            <div className="text-[10px] tracking-widest text-ink-400 uppercase">{t('chance')}</div>
            <div className={clsx('font-mono text-4xl font-bold tabular', result ? (result.win ? 'text-ok' : 'text-danger') : 'text-lime')}>
              {(chance * 100).toFixed(2)}%
            </div>
            {result && <div className="mt-1 font-mono text-xs text-ink-300">{result.win ? t('win') : t('lose')}</div>}
          </div>
        </div>

        <div className="space-y-3">
          <div className="text-xs tracking-widest text-ink-400 uppercase">{t('target')}</div>
          {target ? (
            <div className="w-40">
              <ItemCard item={target} locale={locale} selected onClick={() => setTarget(null)} />
            </div>
          ) : (
            <p className="text-sm text-ink-400">{t('pickTarget')}</p>
          )}
          <Button size="lg" className="w-full" disabled={!valid || spinning} loading={busy} onClick={roll}>
            {spinning ? t('rolling') : t('roll')}
          </Button>
          <p className="font-mono text-[10px] text-ink-500">{t('houseEdge', { edge: Math.round(edge * 100) })}</p>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-3">
          <h2 className="font-display text-sm font-semibold tracking-wide">{t('yourItems')}</h2>
          {items.length === 0 ? (
            <Empty>{t('empty')}</Empty>
          ) : (
            <div className="grid max-h-[520px] grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-4">
              {items.map((i) => (
                <ItemCard
                  key={i.id}
                  item={i.item}
                  locale={locale}
                  compact
                  selected={selected.includes(i.id)}
                  onClick={() => setSelected((s) => (s.includes(i.id) ? s.filter((x) => x !== i.id) : s.length < 10 ? [...s, i.id] : s))}
                />
              ))}
            </div>
          )}
        </section>
        <section className="space-y-3">
          <div className="relative">
            <Search className="absolute top-3 left-3 size-4 text-ink-400" />
            <Input className="pl-9" placeholder={t('searchTarget')} value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
          <div className="grid max-h-[520px] grid-cols-3 gap-2 overflow-y-auto pr-1 sm:grid-cols-4">
            {(targets ?? []).map((it) => (
              <ItemCard key={it.id} item={it} locale={locale} compact selected={target?.id === it.id} onClick={() => setTarget(it)} />
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
