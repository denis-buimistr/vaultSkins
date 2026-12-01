'use client';

import { Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useLocale } from 'next-intl';
import { useMemo, useState } from 'react';
import useSWR from 'swr';
import { useToast } from '@/components/Toast';
import { Badge, Button, Field, Input } from '@/components/ui';
import { api, fetcher } from '@/lib/api';
import { useErrorMessage } from '@/lib/errors';
import { money } from '@/lib/format';
import type { CaseDetail, Item } from '@/lib/types';
import { inversePriceWeights, expectedValueCents, priceForTargetRtp } from '@vault/shared';

interface Row {
  item: Item;
  weight: number;
}

export interface Meta {
  slug: string;
  name: string;
  description: string;
  category: string;
  imageUrl: string;
  badge: string;
  sortOrder?: number;
  status: 'DRAFT' | 'ACTIVE' | 'ARCHIVED';
}

const CATEGORIES = ['featured', 'budget', 'premium', 'official'];

/** Meta + contents editor. Contents changes are published as a new immutable version. */
export function CaseEditor({ existing }: { existing?: { detail: CaseDetail; status: Meta['status'] } }) {
  const locale = useLocale();
  const router = useRouter();
  const toast = useToast();
  const errorMessage = useErrorMessage();
  const d = existing?.detail;

  const [meta, setMeta] = useState<Meta>({
    slug: d?.slug ?? '',
    name: d?.name ?? '',
    description: d?.description ?? '',
    category: d?.category ?? 'featured',
    imageUrl: d?.imageUrl ?? '',
    badge: d?.badge ?? '',
    sortOrder: d ? undefined : 0,
    status: existing?.status ?? 'DRAFT',
  });
  const [rows, setRows] = useState<Row[]>(d?.items.map((ci) => ({ item: ci.item, weight: ci.weight })) ?? []);
  const [price, setPrice] = useState(d ? (d.priceCents / 100).toFixed(2) : '');
  const [notes, setNotes] = useState('');
  const [query, setQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const { data: search } = useSWR<Item[]>(query.length >= 2 ? `/items?q=${encodeURIComponent(query)}&limit=30` : null, fetcher);

  const totalWeight = rows.reduce((s, r) => s + r.weight, 0);
  const ev = useMemo(() => expectedValueCents(rows.map((r) => ({ weight: r.weight, priceCents: r.item.priceCents }))), [rows]);
  const priceCents = Math.round(parseFloat(price || '0') * 100);
  const rtp = priceCents > 0 ? ev / priceCents : 0;
  const contentsChanged = !d || priceCents !== d.priceCents || rows.length !== d.items.length || rows.some((r, i) => r.item.id !== d.items[i]?.item.id || r.weight !== d.items[i]?.weight);

  function autoWeights() {
    const w = inversePriceWeights(rows.map((r) => r.item.priceCents));
    setRows(rows.map((r, i) => ({ ...r, weight: w[i] })));
  }

  function suggestPrice(target: number) {
    if (!rows.length) return;
    setPrice((priceForTargetRtp(rows.map((r) => ({ weight: r.weight, priceCents: r.item.priceCents })), target) / 100).toFixed(2));
  }

  const versionBody = () => ({ priceCents, notes: notes || null, entries: rows.map((r) => ({ itemId: r.item.id, weight: r.weight })) });

  async function save() {
    setBusy(true);
    try {
      if (!d) {
        const fallbackImage = [...rows].sort((a, b) => b.item.priceCents - a.item.priceCents)[0]?.item.imageUrl ?? '';
        const created = await api<CaseDetail>('/admin/cases', { method: 'POST', body: { meta: { ...meta, imageUrl: meta.imageUrl || fallbackImage }, version: versionBody() } });
        toast('Case created', 'success');
        router.push(`/admin/cases/${created.id}`);
        return;
      }
      await api(`/admin/cases/${d.id}`, { method: 'PATCH', body: meta });
      if (contentsChanged) await api(`/admin/cases/${d.id}/versions`, { method: 'POST', body: versionBody() });
      toast(contentsChanged ? 'New version published' : 'Saved', 'success');
      router.refresh();
      window.location.reload();
    } catch (e) {
      toast(errorMessage(e), 'error');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="panel grid gap-4 p-5 md:grid-cols-3">
        <Field label="Name">
          <Input value={meta.name} onChange={(e) => setMeta({ ...meta, name: e.target.value })} />
        </Field>
        <Field label="Slug">
          <Input value={meta.slug} onChange={(e) => setMeta({ ...meta, slug: e.target.value.toLowerCase() })} />
        </Field>
        <Field label="Category">
          <select className="h-10 w-full rounded-2xl border border-white/10 bg-ink-900 px-3 text-sm" value={meta.category} onChange={(e) => setMeta({ ...meta, category: e.target.value })}>
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
        <Field label="Status">
          <select className="h-10 w-full rounded-2xl border border-white/10 bg-ink-900 px-3 text-sm" value={meta.status} onChange={(e) => setMeta({ ...meta, status: e.target.value as Meta['status'] })}>
            {['DRAFT', 'ACTIVE', 'ARCHIVED'].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </Field>
        <Field label="Badge">
          <Input value={meta.badge} onChange={(e) => setMeta({ ...meta, badge: e.target.value.toUpperCase() })} placeholder="NEW / HOT" />
        </Field>
        <Field label="Image URL">
          <Input value={meta.imageUrl} onChange={(e) => setMeta({ ...meta, imageUrl: e.target.value })} />
        </Field>
      </section>

      <section className="panel space-y-4 p-5">
        <div className="flex flex-wrap items-end gap-4">
          <Field label="Price (USD)">
            <Input className="w-32" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value)} />
          </Field>
          <div className="flex gap-1">
            {[0.85, 0.9, 0.92, 0.95].map((r) => (
              <Button key={r} size="sm" variant="secondary" onClick={() => suggestPrice(r)}>
                RTP {r * 100}%
              </Button>
            ))}
          </div>
          <Button size="sm" variant="ghost" onClick={autoWeights} disabled={!rows.length}>
            Auto weights (∝ 1/price)
          </Button>
          <div className="ml-auto flex gap-6 text-right">
            <div>
              <div className="text-[11px] text-ink-400 uppercase">EV</div>
              <div className="font-mono tabular">{money(Math.round(ev), locale)}</div>
            </div>
            <div>
              <div className="text-[11px] text-ink-400 uppercase">RTP</div>
              <div className={`font-mono tabular ${rtp > 0.97 ? 'text-danger' : rtp < 0.8 ? 'text-brass' : 'text-lime'}`}>{(rtp * 100).toFixed(2)}%</div>
            </div>
          </div>
        </div>
        {rtp > 0.97 && <p className="text-xs text-danger">RTP above 97% — the house loses money on this case at current prices.</p>}

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="text-[11px] text-ink-400 uppercase">
              <tr>
                <th className="px-2 py-2 text-left">Item</th>
                <th className="px-2 py-2 text-right">Price</th>
                <th className="px-2 py-2 text-right">Weight</th>
                <th className="px-2 py-2 text-right">Odds</th>
                <th className="px-2 py-2 text-right">EV share</th>
                <th />
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {rows.map((r, i) => (
                <tr key={r.item.id}>
                  <td className="px-2 py-1.5">
                    <div className="flex items-center gap-2">
                      <span className="h-6 w-1 rounded" style={{ background: r.item.rarityColor }} />
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={r.item.imageUrl} alt="" className="h-7 w-10 object-contain" />
                      <span className="truncate">{r.item.marketHashName}</span>
                    </div>
                  </td>
                  <td className="px-2 py-1.5 text-right font-mono tabular">{money(r.item.priceCents, locale)}</td>
                  <td className="px-2 py-1.5 text-right">
                    <input
                      className="h-8 w-28 rounded-xl border border-white/10 bg-ink-900 px-2 text-right font-mono text-xs"
                      value={r.weight}
                      inputMode="numeric"
                      onChange={(e) => setRows(rows.map((x, j) => (j === i ? { ...x, weight: Math.max(1, parseInt(e.target.value || '1', 10) || 1) } : x)))}
                    />
                  </td>
                  <td className="px-2 py-1.5 text-right font-mono text-xs tabular">{totalWeight ? ((r.weight / totalWeight) * 100).toFixed(4) : 0}%</td>
                  <td className="px-2 py-1.5 text-right font-mono text-xs text-ink-400 tabular">
                    {ev ? (((r.weight / totalWeight) * r.item.priceCents * 100) / ev).toFixed(1) : 0}%
                  </td>
                  <td className="px-2 py-1.5 text-right">
                    <button onClick={() => setRows(rows.filter((_, j) => j !== i))} className="text-ink-400 hover:text-danger" aria-label="Remove">
                      <Trash2 className="size-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="space-y-2">
          <Input placeholder="Add item: search skins…" value={query} onChange={(e) => setQuery(e.target.value)} />
          {search && (
            <div className="grid max-h-56 gap-1 overflow-y-auto sm:grid-cols-2">
              {search
                .filter((it) => !rows.some((r) => r.item.id === it.id))
                .map((it) => (
                  <button
                    key={it.id}
                    onClick={() => setRows([...rows, { item: it, weight: 1000 }])}
                    className="flex items-center gap-2 rounded-2xl border hairline bg-white/[0.02] px-2 py-1.5 text-left text-xs hover:border-lime/50"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={it.imageUrl} alt="" className="h-6 w-9 object-contain" />
                    <span className="flex-1 truncate">{it.marketHashName}</span>
                    <span className="font-mono text-lime">{money(it.priceCents, locale)}</span>
                  </button>
                ))}
            </div>
          )}
        </div>
      </section>

      <div className="flex flex-wrap items-center gap-3">
        <Input className="max-w-md" placeholder="Version notes (why odds/price changed)" value={notes} onChange={(e) => setNotes(e.target.value)} />
        <Button loading={busy} onClick={save} disabled={rows.length < 2 || priceCents <= 0 || !meta.slug || !meta.name}>
          {!d ? 'Create case' : contentsChanged ? 'Save & publish new version' : 'Save'}
        </Button>
        {d && contentsChanged && <Badge tone="brass">Contents changed → v{d.version + 1}</Badge>}
      </div>
    </div>
  );
}
