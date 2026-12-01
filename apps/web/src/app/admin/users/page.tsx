'use client';

import Link from 'next/link';
import { useLocale } from 'next-intl';
import { useEffect, useState } from 'react';
import useSWR from 'swr';
import { AdminTable, PageTitle, Td } from '@/components/admin/AdminTable';
import { Badge, Button, Input, Spinner } from '@/components/ui';
import { fetcher } from '@/lib/api';
import { date, money } from '@/lib/format';

export interface AdminUserRow {
  id: string;
  steamId: string;
  nickname: string;
  avatarUrl: string | null;
  role: string;
  balanceCents: number;
  banned: boolean;
  createdAt: string;
  lastLoginAt: string | null;
}

export default function AdminUsers() {
  const locale = useLocale();
  const [q, setQ] = useState('');
  const [debounced, setDebounced] = useState('');
  const [page, setPage] = useState(0);
  useEffect(() => {
    const id = setTimeout(() => {
      setDebounced(q);
      setPage(0);
    }, 300);
    return () => clearTimeout(id);
  }, [q]);
  const { data } = useSWR<{ items: AdminUserRow[]; total: number; page: number }>(`/admin/users?q=${encodeURIComponent(debounced)}&page=${page}`, fetcher);

  return (
    <div>
      <PageTitle actions={<Input className="w-64" placeholder="Nickname or SteamID" value={q} onChange={(e) => setQ(e.target.value)} />}>
        Users {data ? `· ${data.total}` : ''}
      </PageTitle>
      {!data ? (
        <Spinner />
      ) : (
        <>
          <AdminTable head={['User', 'SteamID', 'Role', 'Balance', 'Joined', 'Last login', '']}>
            {data.items.map((u) => (
              <tr key={u.id} className="hover:bg-ink-850">
                <Td>
                  <Link href={`/admin/users/${u.id}`} className="flex items-center gap-2 font-medium hover:text-lime">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    {u.avatarUrl ? <img src={u.avatarUrl} alt="" className="size-6 rounded" /> : <span className="size-6 rounded bg-ink-700" />}
                    {u.nickname}
                  </Link>
                </Td>
                <Td className="font-mono text-xs">{u.steamId}</Td>
                <Td>
                  <Badge tone={u.role === 'admin' ? 'brass' : 'neutral'}>{u.role}</Badge>
                </Td>
                <Td className="font-mono tabular">{money(u.balanceCents, locale)}</Td>
                <Td className="text-xs text-ink-300">{date(u.createdAt, locale)}</Td>
                <Td className="text-xs text-ink-300">{u.lastLoginAt ? date(u.lastLoginAt, locale) : '—'}</Td>
                <Td>{u.banned && <Badge tone="danger">banned</Badge>}</Td>
              </tr>
            ))}
          </AdminTable>
          <div className="mt-3 flex gap-2">
            <Button size="sm" variant="secondary" disabled={page === 0} onClick={() => setPage(page - 1)}>
              ←
            </Button>
            <Button size="sm" variant="secondary" disabled={(page + 1) * 50 >= data.total} onClick={() => setPage(page + 1)}>
              →
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
