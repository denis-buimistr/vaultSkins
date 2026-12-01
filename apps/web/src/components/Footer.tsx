import { ShieldCheck } from 'lucide-react';
import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { Logo } from './Header';

export async function Footer() {
  const t = await getTranslations('footer');
  const links = [
    { href: '/fairness', label: t('fairness') },
    { href: '/legal/terms', label: t('terms') },
    { href: '/legal/privacy', label: t('privacy') },
    { href: '/legal/responsible-gaming', label: t('responsible') },
  ];
  return (
    <footer className="relative mt-24 border-t hairline bg-ink-950/60">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-lime/40 to-transparent" />
      <div className="mx-auto max-w-7xl px-4 py-10 sm:py-14">
        <div className="grid gap-8 md:grid-cols-[1.2fr_1fr]">
          <div className="space-y-4">
            <Logo />
            <p className="max-w-md text-sm leading-relaxed text-ink-400">{t('disclaimer')}</p>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-lg border border-danger/40 bg-danger/10 px-2 py-1 font-mono text-[11px] font-bold text-danger">18+</span>
              <span className="flex items-center gap-1.5 rounded-lg border border-lime/30 bg-lime/10 px-2 py-1 font-mono text-[11px] text-lime">
                <ShieldCheck className="size-3.5" /> Provably fair
              </span>
              <span className="text-xs text-ink-400">{t('age')}</span>
            </div>
          </div>
          <nav className="grid grid-cols-2 content-start gap-x-6 gap-y-3 text-sm md:justify-self-end">
            {links.map((l) => (
              <Link key={l.href} href={l.href} className="text-ink-300 transition hover:text-lime">
                {l.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="mt-10 flex flex-col gap-2 border-t hairline pt-6 font-mono text-[10px] text-ink-500 sm:flex-row sm:justify-between">
          <span>© {new Date().getFullYear()} Vault</span>
          <span>Item data © Valve Corporation · Prices: Skinport</span>
        </div>
      </div>
    </footer>
  );
}
