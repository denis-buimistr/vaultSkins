'use client';

import clsx from 'clsx';
import { X } from 'lucide-react';
import { useEffect, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from 'react';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';

export function Button({
  variant = 'primary',
  size = 'md',
  loading,
  className,
  children,
  disabled,
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md' | 'lg'; loading?: boolean }) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={clsx(
        'inline-flex items-center justify-center gap-2 rounded-2xl font-semibold transition select-none active:scale-[0.98]',
        'disabled:cursor-not-allowed disabled:opacity-45',
        size === 'sm' && 'h-8 px-3 text-xs',
        size === 'md' && 'h-10 px-4 text-sm',
        size === 'lg' && 'h-13 px-7 text-base',
        variant === 'primary' && 'bg-gradient-to-b from-[#d9ff6e] to-lime text-ink-950 shadow-[0_0_0_1px_rgb(200_255_61/0.5),0_12px_32px_-10px_rgb(200_255_61/0.6)] hover:brightness-105',
        variant === 'secondary' && 'border border-white/10 bg-white/[0.04] text-ink-100 hover:border-white/20 hover:bg-white/[0.07]',
        variant === 'ghost' && 'text-ink-300 hover:bg-white/[0.05] hover:text-ink-100',
        variant === 'danger' && 'border border-danger/50 bg-danger/10 text-danger hover:bg-danger/20',
        className,
      )}
    >
      {loading && <Spinner className="size-4" />}
      {children}
    </button>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <span className={clsx('inline-block animate-spin rounded-full border-2 border-current border-t-transparent', className ?? 'size-5')} />;
}

export function Badge({ children, tone = 'neutral', className }: { children: ReactNode; tone?: 'neutral' | 'lime' | 'brass' | 'danger' | 'ok'; className?: string }) {
  return (
    <span
      className={clsx(
        'inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider uppercase',
        tone === 'neutral' && 'bg-ink-700 text-ink-200',
        tone === 'lime' && 'bg-lime/15 text-lime',
        tone === 'brass' && 'bg-brass/15 text-brass',
        tone === 'danger' && 'bg-danger/15 text-danger',
        tone === 'ok' && 'bg-ok/15 text-ok',
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Modal({ open, onClose, title, children, wide }: { open: boolean; onClose: () => void; title?: ReactNode; children: ReactNode; wide?: boolean }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = '';
    };
  }, [open, onClose]);
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/70 p-0 backdrop-blur-md sm:items-center sm:p-6" onMouseDown={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        className={clsx('panel animate-pop max-h-[92vh] w-full overflow-auto rounded-b-none bg-ink-900/95 pb-safe sm:rounded-b-[20px]', wide ? 'max-w-3xl' : 'max-w-md')}
        onMouseDown={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b hairline px-5 py-4">
          <div className="font-display text-sm font-semibold tracking-wide">{title}</div>
          <button onClick={onClose} className="rounded-lg p-1 text-ink-300 hover:bg-ink-700 hover:text-ink-100" aria-label="Close">
            <X className="size-4" />
          </button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export function Input({ className, ...rest }: InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...rest}
      className={clsx(
        'h-11 w-full rounded-2xl border border-white/10 bg-white/[0.03] px-4 text-sm text-ink-100 placeholder:text-ink-400',
        'focus:border-lime/60 focus:outline-none',
        className,
      )}
    />
  );
}

export function Field({ label, hint, children }: { label: ReactNode; hint?: ReactNode; children: ReactNode }) {
  return (
    <label className="block space-y-1.5">
      <span className="text-xs font-medium text-ink-300">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-ink-400">{hint}</span>}
    </label>
  );
}

export function Tabs<T extends string>({ value, onChange, items }: { value: T; onChange: (v: T) => void; items: { value: T; label: ReactNode }[] }) {
  return (
    <div className="no-scrollbar flex gap-1 overflow-x-auto rounded-2xl border hairline bg-white/[0.03] p-1">
      {items.map((it) => (
        <button
          key={it.value}
          onClick={() => onChange(it.value)}
          className={clsx(
            'shrink-0 rounded-xl px-3.5 py-1.5 text-sm font-medium transition',
            value === it.value ? 'bg-white/10 text-ink-100 shadow-[inset_0_0_0_1px_rgb(255_255_255/0.08)]' : 'text-ink-300 hover:text-ink-100',
          )}
        >
          {it.label}
        </button>
      ))}
    </div>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-dashed border-ink-600 p-10 text-center text-sm text-ink-400">{children}</div>;
}

export function Stat({ label, value, mono = true }: { label: ReactNode; value: ReactNode; mono?: boolean }) {
  return (
    <div>
      <div className="text-[11px] tracking-wider text-ink-400 uppercase">{label}</div>
      <div className={clsx('mt-0.5 text-lg font-semibold text-ink-100', mono && 'font-mono tabular')}>{value}</div>
    </div>
  );
}
