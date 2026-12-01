'use client';

import { RotateCcw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect } from 'react';

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const t = useTranslations('errors');
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="mx-auto flex max-w-xl flex-col items-center py-20 text-center">
      <div className="mb-6 grid size-20 place-items-center rounded-3xl border border-danger/30 bg-danger/10 font-display text-3xl font-bold text-danger">!</div>
      <h1 className="font-display text-2xl font-bold">{t('generic')}</h1>
      <p className="mt-2 text-ink-400">{t('errorText')}</p>
      {error.digest && <p className="mt-2 font-mono text-[10px] text-ink-500">ref {error.digest}</p>}
      <button onClick={reset} className="mt-8 inline-flex h-12 items-center gap-2 rounded-2xl border border-white/10 bg-white/[0.05] px-6 font-semibold hover:bg-white/[0.09]">
        <RotateCcw className="size-4" /> {t('retry')}
      </button>
    </div>
  );
}
