import Link from 'next/link';
import { getTranslations } from 'next-intl/server';
import { PAYMENT_METHODS, SOCIALS } from './footer/brands';
import { FooterStats } from './footer/FooterStats';
import { Logo } from './Header';

export async function Footer() {
  const t = await getTranslations('footer');
  const nav = await getTranslations('nav');
  const columns = [
    {
      title: t('navigation'),
      links: [
        { href: '/', label: nav('cases') },
        { href: '/upgrade', label: nav('upgrade') },
        { href: '/profile', label: nav('profile') },
      ],
    },
    {
      title: t('info'),
      links: [
        { href: '/legal/terms', label: t('terms') },
        { href: '/legal/privacy', label: t('privacy') },
        { href: '/legal/responsible-gaming', label: t('responsible') },
      ],
    },
  ];

  return (
    <footer className="relative mt-24 border-t hairline bg-ink-950/70 backdrop-blur">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-azure/60 to-transparent" />
      <div className="mx-auto max-w-7xl space-y-10 px-4 py-10 sm:py-14">
        <section className="space-y-3">
          <div className="text-[11px] font-semibold tracking-[0.2em] text-ink-400 uppercase">{t('stats')}</div>
          <FooterStats />
        </section>

        <div className="grid gap-10 lg:grid-cols-[1.3fr_1fr_1fr_1.3fr]">
          <div className="space-y-4">
            <Logo />
            <p className="max-w-sm text-sm leading-relaxed text-ink-400">{t('disclaimer')}</p>
            <div className="flex items-center gap-2">
              <span className="rounded-lg border border-danger/40 bg-danger/10 px-2 py-1 font-mono text-[11px] font-bold text-danger">18+</span>
              <span className="text-xs text-ink-400">{t('age')}</span>
            </div>
          </div>

          {columns.map((col) => (
            <nav key={col.title} className="space-y-3">
              <div className="text-[11px] font-semibold tracking-[0.2em] text-ink-400 uppercase">{col.title}</div>
              <ul className="space-y-2.5 text-sm">
                {col.links.map((l) => (
                  <li key={l.href}>
                    <Link href={l.href} className="text-ink-200 transition hover:text-lime">
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}

          <div className="space-y-3">
            <div className="text-[11px] font-semibold tracking-[0.2em] text-ink-400 uppercase">{t('community')}</div>
            <div className="grid gap-2">
              {SOCIALS.map((s) => (
                <a
                  key={s.name}
                  href={s.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex items-center gap-3 rounded-2xl border hairline bg-white/[0.04] p-2.5 transition hover:border-white/25 hover:bg-white/[0.07]"
                >
                  <span className={`grid size-10 place-items-center rounded-xl bg-gradient-to-br ${s.className} text-white shadow-lg transition group-hover:scale-105`}>
                    <s.Icon className="size-5" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-ink-100">{s.name}</span>
                    <span className="block truncate text-xs text-ink-400">{s.handle}</span>
                  </span>
                </a>
              ))}
            </div>
          </div>
        </div>

        <section className="space-y-3">
          <div className="text-[11px] font-semibold tracking-[0.2em] text-ink-400 uppercase">{t('payments')}</div>
          <div className="flex flex-wrap gap-2">
            {PAYMENT_METHODS.map((p) => (
              <span key={p.name} title={p.name} className={`grid h-9 min-w-16 place-items-center rounded-lg px-3 text-xs shadow-sm ${p.className}`}>
                {p.label}
              </span>
            ))}
          </div>
        </section>

        <div className="flex flex-col gap-2 border-t hairline pt-6 font-mono text-[10px] text-ink-500 sm:flex-row sm:justify-between">
          <span>© {new Date().getFullYear()} Vault</span>
          <span>Powered by Steam · Not affiliated with Valve Corp.</span>
        </div>
      </div>
    </footer>
  );
}
