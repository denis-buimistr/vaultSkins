'use client';

import clsx from 'clsx';
import { LogOut, Plus, Shield, User } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { money } from '@/lib/format';
import { useSession } from '@/lib/session';
import { useDeposit } from './DepositModal';
import { Button } from './ui';

export function Logo() {
  return (
    <Link href="/" className="flex items-center gap-2.5" aria-label="Vault home">
      <span className="relative grid size-8 place-items-center rounded-full border-2 border-lime/80 shadow-[0_0_18px_rgb(198_244_50/0.35)]">
        <span className="size-3 rounded-full border-2 border-lime" />
        <span className="absolute h-0.5 w-5 bg-lime/80" />
      </span>
      <span className="font-display text-lg font-bold tracking-[0.18em]">VAULT</span>
    </Link>
  );
}

function SteamGlyph() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="currentColor" aria-hidden>
      <path d="M11.98 0C5.67 0 .5 4.86 0 11.04l6.44 2.66a3.4 3.4 0 0 1 1.92-.6l2.87-4.15v-.06a4.54 4.54 0 1 1 4.54 4.54h-.1l-4.08 2.91c0 .05.01.1.01.16a3.4 3.4 0 0 1-6.76.52L.22 15.16A12 12 0 1 0 11.98 0Zm-4.45 18.2-1.48-.6a2.55 2.55 0 1 0 1.4-3.5l1.52.63a1.88 1.88 0 1 1-1.44 3.47Zm11.38-9.27a3.03 3.03 0 1 0-6.06 0 3.03 3.03 0 0 0 6.06 0Zm-5.29 0a2.27 2.27 0 1 1 4.54 0 2.27 2.27 0 0 1-4.54 0Z" />
    </svg>
  );
}

export function SteamButton({ className }: { className?: string }) {
  const t = useTranslations('nav');
  const { login } = useSession();
  return (
    <button
      onClick={() => login()}
      className={clsx('inline-flex h-10 items-center gap-2 rounded-xl bg-[#171a21] px-4 text-sm font-semibold text-white ring-1 ring-[#2a475e] transition hover:bg-[#1b2838]', className)}
    >
      <SteamGlyph />
      {t('signIn')}
    </button>
  );
}

function LocaleSwitch() {
  const locale = useLocale();
  const router = useRouter();
  return (
    <div className="flex rounded-lg border hairline p-0.5 font-mono text-[11px]">
      {(['en', 'ru'] as const).map((l) => (
        <button
          key={l}
          onClick={() => {
            document.cookie = `vault_locale=${l}; path=/; max-age=31536000; samesite=lax`;
            router.refresh();
          }}
          className={clsx('rounded-md px-1.5 py-0.5 uppercase', locale === l ? 'bg-ink-700 text-ink-100' : 'text-ink-400 hover:text-ink-200')}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

export function Header() {
  const t = useTranslations('nav');
  const locale = useLocale();
  const pathname = usePathname();
  const { me, session, loading, logout, devLogin } = useSession();
  const openDeposit = useDeposit();
  const [menu, setMenu] = useState(false);

  const nav = [
    { href: '/', label: t('cases') },
    { href: '/upgrade', label: t('upgrade') },
    { href: '/fairness', label: t('fairness') },
  ];

  return (
    <header className="sticky top-0 z-40 border-b hairline bg-ink-950/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4">
        <Logo />
        <nav className="ml-4 hidden items-center gap-1 md:flex">
          {nav.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={clsx(
                'rounded-lg px-3 py-2 text-sm font-medium transition',
                (n.href === '/' ? pathname === '/' || pathname.startsWith('/case') : pathname.startsWith(n.href)) ? 'text-lime' : 'text-ink-300 hover:text-ink-100',
              )}
            >
              {n.label}
            </Link>
          ))}
          {me && me.role !== 'user' && (
            <Link href="/admin" className={clsx('flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-medium', pathname.startsWith('/admin') ? 'text-brass' : 'text-ink-300 hover:text-brass')}>
              <Shield className="size-3.5" /> {t('admin')}
            </Link>
          )}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <LocaleSwitch />
          {loading ? null : me ? (
            <>
              <button onClick={openDeposit} className="flex h-10 items-center gap-2 rounded-xl border border-ink-600 bg-ink-850 pr-1 pl-3 transition hover:border-lime/50">
                <span className="font-mono text-sm font-semibold text-ink-100 tabular">{money(me.balanceCents, locale)}</span>
                <span className="grid size-8 place-items-center rounded-lg bg-lime text-ink-950">
                  <Plus className="size-4" strokeWidth={3} />
                </span>
              </button>
              <div className="relative">
                <button onClick={() => setMenu((m) => !m)} className="flex size-10 items-center justify-center overflow-hidden rounded-xl border border-ink-600 bg-ink-800">
                  {me.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={me.avatarUrl} alt="" className="size-full object-cover" />
                  ) : (
                    <User className="size-4 text-ink-300" />
                  )}
                </button>
                {menu && (
                  <div className="panel animate-fade-in absolute right-0 mt-2 w-56 p-1.5 shadow-2xl" onMouseLeave={() => setMenu(false)}>
                    <div className="truncate px-3 py-2 text-sm font-semibold">{me.nickname}</div>
                    <Link href="/profile" onClick={() => setMenu(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-ink-200 hover:bg-ink-700">
                      <User className="size-4" /> {t('profile')}
                    </Link>
                    <Link href="/upgrade" onClick={() => setMenu(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-ink-200 hover:bg-ink-700 md:hidden">
                      {t('upgrade')}
                    </Link>
                    {me.role !== 'user' && (
                      <Link href="/admin" onClick={() => setMenu(false)} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-brass hover:bg-ink-700 md:hidden">
                        <Shield className="size-4" /> {t('admin')}
                      </Link>
                    )}
                    <button onClick={() => logout()} className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-sm text-ink-300 hover:bg-ink-700">
                      <LogOut className="size-4" /> {t('signOut')}
                    </button>
                  </div>
                )}
              </div>
            </>
          ) : (
            <>
              {session?.devLoginEnabled && (
                <div className="hidden gap-1 lg:flex">
                  <Button variant="ghost" size="sm" onClick={() => devLogin('user')}>
                    {t('devLogin')}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => devLogin('admin')}>
                    {t('devAdmin')}
                  </Button>
                </div>
              )}
              <SteamButton />
            </>
          )}
        </div>
      </div>
      <nav className="flex gap-1 overflow-x-auto border-t hairline px-4 py-1.5 md:hidden">
        {nav.map((n) => (
          <Link key={n.href} href={n.href} className={clsx('shrink-0 rounded-lg px-3 py-1 text-sm', pathname === n.href ? 'bg-ink-800 text-lime' : 'text-ink-300')}>
            {n.label}
          </Link>
        ))}
      </nav>
    </header>
  );
}
