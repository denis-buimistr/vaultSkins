'use client';

import clsx from 'clsx';
import { BadgePercent, Banknote, Boxes, FileClock, LayoutDashboard, PackageOpen, Users } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { Spinner } from '@/components/ui';
import { useSession } from '@/lib/session';

export default function AdminLayout({ children }: { children: ReactNode }) {
  const t = useTranslations('admin');
  const pathname = usePathname();
  const { me, loading } = useSession();
  if (loading) return <Spinner />;
  if (!me || me.role === 'user') return <div className="py-20 text-center text-ink-400">403</div>;

  const links = [
    { href: '/admin', label: t('dashboard'), icon: LayoutDashboard },
    { href: '/admin/cases', label: t('cases'), icon: Boxes },
    { href: '/admin/users', label: t('users'), icon: Users },
    { href: '/admin/withdrawals', label: t('withdrawals'), icon: PackageOpen },
    { href: '/admin/deposits', label: t('deposits'), icon: Banknote },
    { href: '/admin/promos', label: t('promos'), icon: BadgePercent },
    { href: '/admin/audit', label: t('audit'), icon: FileClock },
  ];

  return (
    <div className="grid gap-6 lg:grid-cols-[220px_1fr]">
      <aside className="no-scrollbar -mx-4 flex gap-1 overflow-x-auto px-4 lg:sticky lg:top-24 lg:mx-0 lg:flex-col lg:self-start lg:rounded-3xl lg:border lg:border-white/[0.07] lg:bg-white/[0.02] lg:p-2">
        {links.map((l) => {
          const active = l.href === '/admin' ? pathname === '/admin' : pathname.startsWith(l.href);
          return (
            <Link
              key={l.href}
              href={l.href}
              className={clsx('flex shrink-0 items-center gap-2.5 rounded-2xl px-3.5 py-2.5 text-sm transition', active ? 'bg-brass/15 text-brass shadow-[inset_0_0_0_1px_rgb(242_181_68/0.25)]' : 'text-ink-300 hover:bg-white/[0.05] hover:text-ink-100')}
            >
              <l.icon className="size-4" /> {l.label}
            </Link>
          );
        })}
        <div className="mt-2 hidden rounded-2xl border border-brass/30 bg-brass/5 px-3 py-2 text-[11px] text-brass lg:block">
          {me.role.toUpperCase()} · {me.nickname}
        </div>
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
