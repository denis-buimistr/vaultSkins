'use client';

import { useLocale } from 'next-intl';
import useSWRInfinite from 'swr/infinite';
import { AdminTable, PageTitle, Td } from '@/components/admin/AdminTable';
import { Button, Spinner } from '@/components/ui';
import { fetcher } from '@/lib/api';
import { dateTime } from '@/lib/format';

interface AuditEntry {
  id: number;
  actorUserId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  data: Record<string, unknown> | null;
  ip: string | null;
  createdAt: string;
}

export default function AdminAudit() {
  const locale = useLocale();
  const { data, size, setSize } = useSWRInfinite<{ items: AuditEntry[]; nextCursor: string | null }>(
    (i, prev) => (i > 0 && !prev?.nextCursor ? null : `/admin/audit${prev?.nextCursor ? `?cursor=${prev.nextCursor}` : ''}`),
    fetcher,
  );
  if (!data) return <Spinner />;
  const items = data.flatMap((p) => p.items);
  return (
    <div>
      <PageTitle>Audit log</PageTitle>
      <AdminTable head={['Time', 'Action', 'Entity', 'Actor', 'Data', 'IP']}>
        {items.map((a) => (
          <tr key={a.id}>
            <Td className="text-xs text-ink-300">{dateTime(a.createdAt, locale)}</Td>
            <Td className="font-mono text-xs text-brass">{a.action}</Td>
            <Td className="font-mono text-xs">
              {a.entityType}
              {a.entityId ? `:${a.entityId.slice(0, 8)}` : ''}
            </Td>
            <Td className="font-mono text-[10px] text-ink-400">{a.actorUserId?.slice(0, 8) ?? 'system'}</Td>
            <Td className="max-w-md truncate font-mono text-[10px] text-ink-300">{a.data ? JSON.stringify(a.data) : ''}</Td>
            <Td className="font-mono text-[10px] text-ink-500">{a.ip}</Td>
          </tr>
        ))}
      </AdminTable>
      {data[data.length - 1]?.nextCursor && (
        <div className="mt-3 text-center">
          <Button variant="secondary" onClick={() => setSize(size + 1)}>
            Load more
          </Button>
        </div>
      )}
    </div>
  );
}
