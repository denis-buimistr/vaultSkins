'use client';

import { computeRoll, hashServerSeed, rollToTicket } from '@vault/shared';
import { CheckCircle2, ShieldCheck, XCircle } from 'lucide-react';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import useSWR from 'swr';
import { ItemCard } from '@/components/ItemCard';
import { SteamButton } from '@/components/Header';
import { useToast } from '@/components/Toast';
import { Button, Field, Input } from '@/components/ui';
import { api, fetcher } from '@/lib/api';
import { useErrorMessage } from '@/lib/errors';
import { useSession } from '@/lib/session';
import type { Item, SeedState } from '@/lib/types';

interface VerifyResult {
  seedMatchesHash: boolean;
  computedHash: string;
  roll: number;
  ticket: number;
  item: Item;
}

function Mono({ children }: { children: React.ReactNode }) {
  return <code className="block break-all rounded-2xl border hairline bg-ink-950/80 px-4 py-3 font-mono text-xs text-ink-200">{children}</code>;
}

export default function FairnessPage() {
  const t = useTranslations('fairness');
  const locale = useLocale();
  const toast = useToast();
  const errorMessage = useErrorMessage();
  const { me } = useSession();
  const { data: seeds, mutate } = useSWR<SeedState>(me ? '/fairness' : null, fetcher);
  const [clientSeed, setClientSeed] = useState('');
  const [busy, setBusy] = useState(false);

  const [form, setForm] = useState({ serverSeed: '', serverSeedHash: '', clientSeed: '', nonce: '0', caseVersionId: '' });
  const [verified, setVerified] = useState<{ local: { hash: string; roll: number }; server: VerifyResult } | null>(null);

  async function rotate() {
    setBusy(true);
    try {
      const s = await api<SeedState>('/fairness/rotate', { method: 'POST', body: { clientSeed: clientSeed || null } });
      await mutate(s, { revalidate: false });
      setClientSeed('');
      if (s.previous) setForm((f) => ({ ...f, serverSeed: s.previous!.serverSeed, serverSeedHash: s.previous!.serverSeedHash, clientSeed: s.previous!.clientSeed }));
    } catch (e) {
      toast(errorMessage(e), 'error');
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    try {
      const nonce = parseInt(form.nonce, 10);
      const local = { hash: hashServerSeed(form.serverSeed), roll: computeRoll(form.serverSeed, form.clientSeed, nonce) };
      const qs = new URLSearchParams({ ...form, nonce: String(nonce) });
      const server = await api<VerifyResult>(`/fairness/verify?${qs}`);
      setVerified({ local, server });
    } catch (e) {
      toast(errorMessage(e), 'error');
    }
  }

  const matches = verified && form.serverSeedHash ? verified.local.hash === form.serverSeedHash.toLowerCase() : null;

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <section className="relative overflow-hidden rounded-[28px] border hairline bg-gradient-to-br from-ink-850/90 to-ink-950/90 px-6 py-10 sm:px-10">
        <div className="grid-lines pointer-events-none absolute inset-0" />
        <div className="pointer-events-none absolute -top-24 -right-16 size-80 rounded-full bg-violet/25 blur-[100px]" />
        <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center">
          <div className="grid size-16 shrink-0 place-items-center rounded-3xl border border-lime/30 bg-lime/10 text-lime shadow-[0_0_40px_-10px_var(--color-lime)]">
            <ShieldCheck className="size-8" />
          </div>
          <div>
            <h1 className="font-display text-3xl font-bold sm:text-4xl">{t('title')}</h1>
            <p className="mt-2 max-w-2xl text-ink-300">{t('intro')}</p>
          </div>
        </div>
      </section>

      <section className="panel p-5 sm:p-6">
        <h2 className="mb-4 font-display text-sm font-semibold tracking-wide">{t('how')}</h2>
        <ol className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {(['step1', 'step2', 'step3', 'step4', 'step5'] as const).map((s, i) => (
            <li key={s} className="relative rounded-2xl border hairline bg-white/[0.02] p-4 text-sm text-ink-200">
              <span className="font-display text-3xl font-bold text-white/10">0{i + 1}</span>
              <p className={s === 'step3' ? 'mt-2 font-mono text-[11px] leading-5 text-lime/90' : 'mt-2 leading-relaxed'}>{t(s)}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="panel space-y-4 p-5 sm:p-6">
        <h2 className="font-display text-sm font-semibold tracking-wide">{t('current')}</h2>
        {!me ? (
          <div className="flex items-center gap-3 text-sm text-ink-400">
            {t('signIn')} <SteamButton />
          </div>
        ) : seeds ? (
          <>
            <Field label={t('serverHash')}>
              <Mono>{seeds.serverSeedHash}</Mono>
            </Field>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label={t('clientSeed')}>
                <Mono>{seeds.clientSeed}</Mono>
              </Field>
              <Field label={t('nonce')}>
                <Mono>{seeds.nonce}</Mono>
              </Field>
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <div className="min-w-60 flex-1">
                <Field label={t('clientSeed')}>
                  <Input value={clientSeed} onChange={(e) => setClientSeed(e.target.value)} placeholder="my-lucky-seed" />
                </Field>
              </div>
              <Button onClick={rotate} loading={busy}>
                {t('rotate')}
              </Button>
            </div>
            {seeds.previous && (
              <div className="space-y-2 border-t hairline pt-4">
                <div className="text-xs font-medium text-ink-300">{t('previous')}</div>
                <Mono>
                  serverSeed: {seeds.previous.serverSeed}
                  <br />
                  hash: {seeds.previous.serverSeedHash}
                  <br />
                  clientSeed: {seeds.previous.clientSeed} · nonces 0–{Math.max(0, seeds.previous.finalNonce - 1)}
                </Mono>
              </div>
            )}
          </>
        ) : null}
      </section>

      <section className="panel space-y-4 p-5 sm:p-6">
        <h2 className="font-display text-sm font-semibold tracking-wide">{t('verify')}</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label={t('serverSeed')}>
            <Input value={form.serverSeed} onChange={(e) => setForm({ ...form, serverSeed: e.target.value.trim() })} />
          </Field>
          <Field label={t('serverHash')}>
            <Input value={form.serverSeedHash} onChange={(e) => setForm({ ...form, serverSeedHash: e.target.value.trim() })} />
          </Field>
          <Field label={t('clientSeed')}>
            <Input value={form.clientSeed} onChange={(e) => setForm({ ...form, clientSeed: e.target.value.trim() })} />
          </Field>
          <Field label="Nonce">
            <Input inputMode="numeric" value={form.nonce} onChange={(e) => setForm({ ...form, nonce: e.target.value })} />
          </Field>
          <div className="sm:col-span-2">
            <Field label={t('caseVersion')}>
              <Input value={form.caseVersionId} onChange={(e) => setForm({ ...form, caseVersionId: e.target.value.trim() })} />
            </Field>
          </div>
        </div>
        <Button onClick={verify} disabled={!form.serverSeed || !form.clientSeed || !form.caseVersionId}>
          {t('run')}
        </Button>
        {verified && (
          <div className="grid gap-4 border-t hairline pt-4 sm:grid-cols-[1fr_160px]">
            <div className="space-y-3 text-sm">
              {matches !== null && (
                <div className={matches ? 'flex items-center gap-2 text-ok' : 'flex items-center gap-2 text-danger'}>
                  {matches ? <CheckCircle2 className="size-4" /> : <XCircle className="size-4" />} {matches ? t('match') : t('mismatch')}
                </div>
              )}
              <div>
                <div className="text-xs text-ink-400">{t('local')}</div>
                <div className="font-mono text-xs">roll = {verified.local.roll.toFixed(12)}</div>
              </div>
              <div>
                <div className="text-xs text-ink-400">{t('server')}</div>
                <div className="font-mono text-xs">
                  roll = {verified.server.roll.toFixed(12)} · ticket #{verified.server.ticket.toLocaleString()}
                </div>
              </div>
              <div className="font-mono text-[10px] text-ink-500">ticket = floor(roll × totalWeight) + 1 = {rollToTicket(verified.local.roll, 1_000_000).toLocaleString()} (of 1,000,000)</div>
            </div>
            <ItemCard item={verified.server.item} locale={locale} />
          </div>
        )}
      </section>
    </div>
  );
}
