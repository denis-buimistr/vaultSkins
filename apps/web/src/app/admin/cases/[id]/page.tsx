'use client';

import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useLocale } from 'next-intl';
import useSWR from 'swr';
import { AdminTable, PageTitle, Td } from '@/components/admin/AdminTable';
import { CaseEditor, type Meta } from '@/components/admin/CaseEditor';
import { Spinner } from '@/components/ui';
import { fetcher } from '@/lib/api';
import { dateTime, money } from '@/lib/format';
import type { CaseDetail, CaseSummary } from '@/lib/types';

interface Version {
  id: string;
  version: number;
  priceCents: number;
  totalWeight: number;
  rtpAtPublish: number;
  notes: string | null;
  publishedAt: string;
}

export default function AdminCaseEdit() {
  const { id } = useParams<{ id: string }>();
  const locale = useLocale();
  const { data } = useSWR<{ case: CaseDetail; versions: Version[] }>(id === 'new' ? null : `/admin/cases/${id}`, fetcher);
  const { data: list } = useSWR<CaseSummary[]>('/admin/cases', fetcher);

  if (id === 'new') {
    return (
      <div>
        <PageTitle>New case</PageTitle>
        <CaseEditor />
      </div>
    );
  }
  if (!data || !list) return <Spinner />;
  const status = (list.find((c) => c.id === id)?.status ?? 'ACTIVE') as Meta['status'];

  return (
    <div className="space-y-8">
      <PageTitle actions={<Link href={`/case/${data.case.slug}`} className="text-sm text-lime hover:underline">Open public page →</Link>}>
        {data.case.name} <span className="font-mono text-sm text-ink-400">v{data.case.version}</span>
      </PageTitle>
      <CaseEditor key={data.case.versionId} existing={{ detail: data.case, status }} />
      <section>
        <h2 className="mb-3 font-display text-sm font-semibold">Version history (immutable)</h2>
        <AdminTable head={['Version', 'Published', 'Price', 'RTP at publish', 'Total weight', 'Notes', 'ID']}>
          {data.versions.map((v) => (
            <tr key={v.id}>
              <Td className="font-mono">v{v.version}</Td>
              <Td className="text-xs text-ink-300">{dateTime(v.publishedAt, locale)}</Td>
              <Td className="font-mono tabular">{money(v.priceCents, locale)}</Td>
              <Td className="font-mono tabular">{(v.rtpAtPublish * 100).toFixed(2)}%</Td>
              <Td className="font-mono tabular">{v.totalWeight.toLocaleString()}</Td>
              <Td className="max-w-xs truncate text-xs text-ink-300">{v.notes}</Td>
              <Td className="font-mono text-[10px] text-ink-500">{v.id}</Td>
            </tr>
          ))}
        </AdminTable>
      </section>
    </div>
  );
}
