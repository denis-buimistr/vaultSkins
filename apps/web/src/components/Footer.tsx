import Link from 'next/link';
import { getTranslations } from 'next-intl/server';

export async function Footer() {
  const t = await getTranslations('footer');
  return (
    <footer className="mt-24 border-t hairline bg-ink-950">
      <div className="mx-auto grid max-w-7xl gap-6 px-4 py-10 md:grid-cols-[1fr_auto]">
        <div className="space-y-2 text-xs leading-relaxed text-ink-400">
          <div className="flex items-center gap-2">
            <span className="rounded-md border border-danger/50 px-1.5 py-0.5 font-mono text-[10px] font-bold text-danger">18+</span>
            <span>{t('age')}</span>
          </div>
          <p className="max-w-2xl">{t('disclaimer')}</p>
          <p className="font-mono text-[10px] text-ink-500">© {new Date().getFullYear()} Vault</p>
        </div>
        <nav className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-ink-300">
          <Link href="/fairness" className="hover:text-ink-100">{t('fairness')}</Link>
          <Link href="/legal/terms" className="hover:text-ink-100">{t('terms')}</Link>
          <Link href="/legal/privacy" className="hover:text-ink-100">{t('privacy')}</Link>
          <Link href="/legal/responsible-gaming" className="hover:text-ink-100">{t('responsible')}</Link>
        </nav>
      </div>
    </footer>
  );
}
