import clsx from 'clsx';
import type { ReactNode } from 'react';
import type { Item } from '@/lib/types';
import { money } from '@/lib/format';

/** Skin tile: rarity glow, wear, price. Used in cases, inventory, upgrade and results. */
export function ItemCard({
  item,
  locale = 'en',
  footer,
  selected,
  onClick,
  compact,
  dim,
  topRight,
}: {
  item: Pick<Item, 'name' | 'imageUrl' | 'rarityColor' | 'priceCents'> & Partial<Pick<Item, 'wear' | 'weapon' | 'skin' | 'statTrak'>>;
  locale?: string;
  footer?: ReactNode;
  selected?: boolean;
  onClick?: () => void;
  compact?: boolean;
  dim?: boolean;
  topRight?: ReactNode;
}) {
  const weapon = item.weapon ?? item.name.split(' | ')[0];
  const skin = item.skin ?? item.name.split(' | ')[1] ?? null;
  return (
    <div
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={onClick ? (e) => (e.key === 'Enter' || e.key === ' ') && onClick() : undefined}
      className={clsx(
        'group relative flex flex-col overflow-hidden rounded-2xl border bg-gradient-to-b from-ink-850 to-ink-900 transition duration-300',
        onClick && 'cursor-pointer hover:-translate-y-0.5 active:scale-[0.98]',
        selected ? 'border-lime shadow-[0_0_0_1px_var(--color-lime),0_10px_30px_-12px_rgb(200_255_61/0.6)]' : 'border-white/[0.07] hover:border-white/20',
        dim && 'opacity-50',
      )}
      style={{ ['--rc' as string]: item.rarityColor }}
    >
      <div
        className="pointer-events-none absolute inset-0 opacity-50 transition duration-300 group-hover:opacity-90"
        style={{ background: `radial-gradient(80% 60% at 50% 35%, ${item.rarityColor}40, transparent 70%)` }}
      />
      <div className="absolute inset-x-4 bottom-0 h-[2px] rounded-full" style={{ background: item.rarityColor, boxShadow: `0 0 12px ${item.rarityColor}` }} />
      <div className="relative flex items-center justify-between px-2.5 pt-2">
        {item.wear ? <span className="font-mono text-[10px] text-ink-300">{item.wear}</span> : <span />}
        {topRight}
      </div>
      <div className={clsx('relative flex items-center justify-center px-3', compact ? 'h-16' : 'h-24')}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={item.imageUrl}
          alt={item.name}
          loading="lazy"
          className="max-h-full max-w-full object-contain drop-shadow-[0_8px_16px_rgba(0,0,0,0.6)] transition group-hover:scale-105"
        />
      </div>
      <div className="relative space-y-0.5 px-2.5 pt-1 pb-2.5">
        <div className="truncate text-[11px] text-ink-300">{weapon}</div>
        <div className="truncate text-xs font-semibold text-ink-100">{skin ?? '★'}</div>
        <div className="font-mono text-xs font-semibold text-lime tabular">{money(item.priceCents, locale)}</div>
        {footer}
      </div>
    </div>
  );
}
