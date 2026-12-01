'use client';

import clsx from 'clsx';
import { ArrowUpRight, Boxes, LogOut, Plus, Shield, ShieldCheck, User } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { money } from '@/lib/format';
import { useSession } from '@/lib/session';
import { useDeposit } from './DepositModal';

export function Logo({ compact }: { compact?: boolean }) {
  return (
    <Link href="/" className="group flex items-center gap-2.5" aria-label="Vault home">
      <span className="relative grid size-9 place-items-center">
        <span className="absolute inset-0 rounded-full border-2 border-lime/90 shadow-[0_0_20px_rgb(200_255_61/0.45)] transition group-hover:rotate-90" />
        <span className="absolute inset-[7px] rounded-full border border-lime/50" />
        <span className="size-2 rounded-full bg-lime shadow-[0_0_10px_var(--color-lime)]" />
        {[0, 90, 180, 270].map((r) => (
          <span key={r} className="absolute h-[3px] w-1 rounded-full bg-lime" style={{ transform: `rotate(${r}deg) translateX(15px)` }} />
        ))}
      </span>
      {!compact && <span className="font-display text-[17px] font-bold tracking-[0.22em]">VAULT</span>}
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

export function SteamButton({ className, label }: { className?: string; label?: string }) {
  const t = useTranslations('nav');
  const { login } = useSession();
  return (
    <button
      onClick={() => login()}
      className={clsx(
        'inline-flex h-10 items-center gap-2 rounded-2xl bg-gradient-to-b from-[#2a475e] to-[#171a21] px-4 text-sm font-semibold text-white shadow-[inset_0_1px_0_rgb(255_255_255/0.12),0_0_0_1px_rgb(102_192_244/0.35)] transition hover:shadow-[inset_0_1px_0_rgb(255_255_255/0.18),0_0_0_1px_rgb(102_192_244/0.7),0_8px_24px_-8px_rgb(102_192_244/0.6)]',
        className,
      )}
    >
      <SteamGlyph />
      <span className="whitespace-nowrap">{label ?? t('signIn')}</span>
    </button>
  );
}

function LocaleSwitch() {
  const locale = useLocale();
  const router = useRouter();
  return (
    <div className="flex rounded-xl border hairline bg-white/[0.03] p-0.5 font-mono text-[11px]">
      {(['en', 'ru'] as const).map((l) => (
        <button
          key={l}
          onClick={() => {
            document.cookie = `vault_locale=${l}; path=/; max-age=31536000; samesite=lax`;
            router.refresh();
          }}
          className={clsx('rounded-lg px-2 py-1 uppercase transition', locale === l ? 'bg-white/10 text-ink-100' : 'text-ink-400 hover:text-ink-200')}
        >
          {l}
        </button>
      ))}
    </div>
  );
}

function BalancePill() {
  const locale = useLocale();
  const { me } = useSession();
  const openDeposit = useDeposit();
  if (!me) return null;
  return (
    <button onClick={openDeposit} className="group flex h-10 items-center gap-2 rounded-2xl border hairline bg-white/[0.04] pr-1 pl-3.5 transition hover:border-lime/40">
      <span className="font-mono text-sm font-semibold text-ink-100 tabular">{money(me.balanceCents, locale)}</span>
      <span className="grid size-8 place-items-center rounded-xl bg-gradient-to-b from-[#d9ff6e] to-lime text-ink-950 shadow-[0_6px_16px_-6px_rgb(200_255_61/0.8)] transition group-hover:scale-105">
        <Plus className="size-4" strokeWidth={3} />
      </span>
    </button>
  );
}

function UserMenu() {
  const t = useTranslations('nav');
  const { me, logout } = useSession();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const close = (e: MouseEvent) => ref.current && !ref.current.contains(e.target as Node) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);
  if (!me) return null;
  return (
    <div className="relative" ref={ref}>
      <button onClick={() => setOpen((o) => !o)} className="relative size-10 overflow-hidden rounded-2xl border hairline bg-white/[0.04] transition hover:border-white/25" aria-label="Account">
        {me.avatarUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={me.avatarUrl} alt="" className="size-full object-cover" />
        ) : (
          <span className="grid size-full place-items-center font-display text-sm font-bold text-lime">{me.nickname.slice(0, 1).toUpperCase()}</span>
        )}
      </button>
      {open && (
        <div className="glass animate-fade-in absolute right-0 mt-2 w-60 rounded-2xl p-1.5 shadow-2xl">
          <div className="px-3 py-2">
            <div className="truncate text-sm font-semibold">{me.nickname}</div>
            <div className="font-mono text-[10px] text-ink-400">{me.steamId}</div>
          </div>
          <Link href="/profile" onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-ink-200 hover:bg-white/[0.06]">
            <User className="size-4" /> {t('profile')}
          </Link>
          {me.role !== 'user' && (
            <Link href="/admin" onClick={() => setOpen(false)} className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm text-brass hover:bg-white/[0.06]">
              <Shield className="size-4" /> {t('admin')}
            </Link>
          )}
          <button onClick={() => logout()} className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm text-ink-300 hover:bg-white/[0.06]">
            <LogOut className="size-4" /> {t('signOut')}
          </button>
        </div>
      )}
    </div>
  );
}

function isActive(pathname: string, href: string) {
  if (href === '/') return pathname === '/' || pathname.startsWith('/case');
  return pathname.startsWith(href);
}

export function Header() {
  const t = useTranslations('nav');
  const pathname = usePathname();
  const { me, session, loading, devLogin } = useSession();

  const nav = [
    { href: '/', label: t('cases') },
    { href: '/upgrade', label: t('upgrade') },
    { href: '/fairness', label: t('fairness') },
  ];

  return (
    <header className="sticky top-0 z-40 border-b hairline bg-ink-950/70 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4">
        <div className="sm:hidden">
          <Logo compact />
        </div>
        <div className="hidden sm:block">
          <Logo />
        </div>
        <nav className="ml-6 hidden items-center gap-1 rounded-2xl border hairline bg-white/[0.02] p-1 md:flex">
          {nav.map((n) => (
            <Link
              key={n.href}
              href={n.href}
              className={clsx(
                'rounded-xl px-4 py-1.5 text-sm font-medium transition',
                isActive(pathname, n.href) ? 'bg-white/10 text-ink-100 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.08)]' : 'text-ink-300 hover:text-ink-100',
              )}
            >
              {n.label}
            </Link>
          ))}
          {me && me.role !== 'user' && (
            <Link href="/admin" className={clsx('flex items-center gap-1.5 rounded-xl px-4 py-1.5 text-sm font-medium transition', pathname.startsWith('/admin') ? 'bg-brass/15 text-brass' : 'text-ink-300 hover:text-brass')}>
              <Shield className="size-3.5" /> {t('admin')}
            </Link>
          )}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          <div className="hidden sm:block">
            <LocaleSwitch />
          </div>
          {loading ? null : me ? (
            <>
              <BalancePill />
              <div className="hidden md:block">
                <UserMenu />
              </div>
            </>
          ) : (
            <>
              {session?.devLoginEnabled && (
                <div className="hidden gap-1 lg:flex">
                  <button onClick={() => devLogin('user')} className="rounded-xl px-3 py-2 text-xs text-ink-400 hover:bg-white/[0.05] hover:text-ink-100">
                    {t('devLogin')}
                  </button>
                  <button onClick={() => devLogin('admin')} className="rounded-xl px-3 py-2 text-xs text-ink-400 hover:bg-white/[0.05] hover:text-ink-100">
                    {t('devAdmin')}
                  </button>
                </div>
              )}
              <SteamButton className="hidden sm:inline-flex" />
              <SteamButton className="sm:hidden" label="Steam" />
            </>
          )}
        </div>
      </div>
    </header>
  );
}

/** Phone navigation: fixed bottom tab bar with a raised centre action. */
export function MobileNav() {
  const t = useTranslations('nav');
  const pathname = usePathname();
  const { me, login } = useSession();
  const openDeposit = useDeposit();
  const item = (href: string, label: string, Icon: typeof Boxes) => (
    <Link href={href} className={clsx('flex flex-1 flex-col items-center gap-1 py-2 text-[10px] font-medium transition', isActive(pathname, href) ? 'text-lime' : 'text-ink-400')}>
      <Icon className="size-5" strokeWidth={isActive(pathname, href) ? 2.4 : 1.8} />
      {label}
    </Link>
  );
  return (
    <nav className="glass pb-safe fixed inset-x-0 bottom-0 z-40 border-x-0 border-b-0 md:hidden">
      <div className="mx-auto flex max-w-md items-end px-2">
        {item('/', t('cases'), Boxes)}
        {item('/upgrade', t('upgrade'), ArrowUpRight)}
        <div className="flex flex-1 justify-center">
          <button
            onClick={() => (me ? openDeposit() : login())}
            className="-mt-6 grid size-14 place-items-center rounded-2xl bg-gradient-to-b from-[#d9ff6e] to-lime text-ink-950 shadow-[0_0_0_4px_var(--color-ink-950),0_12px_30px_-6px_rgb(200_255_61/0.7)] active:scale-95"
            aria-label={t('deposit')}
          >
            <Plus className="size-6" strokeWidth={3} />
          </button>
        </div>
        {item('/fairness', t('fairnessShort'), ShieldCheck)}
        {me && me.role !== 'user' && pathname.startsWith('/admin') ? item('/admin', t('admin'), Shield) : item('/profile', t('profile'), User)}
      </div>
    </nav>
  );
}
