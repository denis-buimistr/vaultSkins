import Link from 'next/link';
import { getTranslations } from 'next-intl/server';

export default async function NotFound() {
  const t = await getTranslations('errors');
  return (
    <div className="relative mx-auto flex max-w-xl flex-col items-center py-16 text-center sm:py-24">
      <div className="relative mb-8 grid size-48 place-items-center">
        <div className="animate-spin-slow absolute inset-0 rounded-full border-2 border-dashed border-white/10" />
        <div className="animate-spin-slower absolute inset-5 rounded-full border border-lime/30" />
        <div className="absolute inset-10 rounded-full bg-violet/20 blur-2xl" />
        <span className="text-gradient relative font-display text-6xl font-bold">404</span>
      </div>
      <h1 className="font-display text-2xl font-bold">{t('notFoundTitle')}</h1>
      <p className="mt-2 text-ink-400">{t('notFoundText')}</p>
      <Link
        href="/"
        className="mt-8 inline-flex h-12 items-center rounded-2xl bg-gradient-to-b from-[#d9ff6e] to-lime px-6 font-semibold text-ink-950 shadow-[0_14px_36px_-10px_rgb(200_255_61/0.7)]"
      >
        {t('home')}
      </Link>
    </div>
  );
}
