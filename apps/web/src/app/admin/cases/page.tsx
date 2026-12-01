'use client';

import Link from 'next/link';
import { useLocale } from 'next-intl';
import useSWR from 'swr';
import { AdminTable, PageTitle, Td } from '@/components/admin/AdminTable';
import { Badge, Button, Spinner } from '@/components/ui';
import { fetcher } from '@/lib/api';
import { money } from '@/lib/format';
import type { CaseSummary } from '@/lib/types';

export default function AdminCases() {
  const locale = useLocale();
  const { data } = useSWR<CaseSummary[]>('/admin/cases', fetcher);
  if (!data) return <Spinner />;
  return (
    <div>
      <PageTitle
        actions={
          <Link href="/admin/cases/new">
            <Button size="sm">New case</Button>
          </Link>
        }
      >
        Cases · {data.length}
      </PageTitle>
      <AdminTable head={['', 'Name', 'Category', 'Status', 'Price', 'RTP (live)', 'Items']}>
        {data.map((c) => (
          <tr key={c.id} className="hover:bg-ink-850">
            <Td>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={c.imageUrl} alt="" className="h-8 w-12 object-contain" />
            </Td>
            <Td>
              <Link href={`/admin/cases/${c.id}`} className="font-medium hover:text-lime">
                {c.name}
              </Link>
              <div className="font-mono text-[10px] text-ink-500">{c.slug}</div>
            </Td>
            <Td>{c.category}</Td>
            <Td>
              <Badge tone={c.status === 'ACTIVE' ? 'ok' : c.status === 'DRAFT' ? 'brass' : 'neutral'}>{c.status}</Badge>
            </Td>
            <Td className="font-mono tabular">{money(c.priceCents, locale)}</Td>
            <Td className={`font-mono tabular ${c.rtp > 0.97 ? 'text-danger' : c.rtp < 0.8 ? 'text-brass' : ''}`}>{(c.rtp * 100).toFixed(2)}%</Td>
            <Td className="font-mono tabular">{c.itemCount}</Td>
          </tr>
        ))}
      </AdminTable>
    </div>
  );
}
