import type { ReactNode } from 'react';

export function AdminTable({ head, children }: { head: ReactNode[]; children: ReactNode }) {
  return (
    <div className="panel overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b hairline bg-white/[0.02] text-[10px] tracking-[0.15em] text-ink-400 uppercase">
          <tr>
            {head.map((h, i) => (
              <th key={i} className="px-4 py-3 font-medium whitespace-nowrap">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-white/[0.05] [&>tr]:transition [&>tr:hover]:bg-white/[0.02]">{children}</tbody>
      </table>
    </div>
  );
}

export function Td({ children, className }: { children?: ReactNode; className?: string }) {
  return <td className={`px-4 py-2.5 whitespace-nowrap ${className ?? ''}`}>{children}</td>;
}

export function PageTitle({ children, actions }: { children: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h1 className="font-display text-xl font-semibold sm:text-2xl">{children}</h1>
      {actions}
    </div>
  );
}
