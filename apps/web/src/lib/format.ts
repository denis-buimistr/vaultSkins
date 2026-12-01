export function money(cents: number, locale = 'en'): string {
  return new Intl.NumberFormat(locale === 'ru' ? 'ru-RU' : 'en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

export function compact(n: number, locale = 'en'): string {
  return new Intl.NumberFormat(locale === 'ru' ? 'ru-RU' : 'en-US', { notation: n >= 100_000 ? 'compact' : 'standard' }).format(n);
}

export function percent(fraction: number, digits = 2): string {
  return `${(fraction * 100).toFixed(digits)}%`;
}

export function oddsLabel(pct: number): string {
  if (pct >= 1) return `${pct.toFixed(2)}%`;
  if (pct >= 0.01) return `${pct.toFixed(3)}%`;
  return `${pct.toFixed(4)}%`;
}

export function dateTime(iso: string, locale = 'en'): string {
  return new Date(iso).toLocaleString(locale === 'ru' ? 'ru-RU' : 'en-US', { dateStyle: 'medium', timeStyle: 'short' });
}

export function date(iso: string, locale = 'en'): string {
  return new Date(iso).toLocaleDateString(locale === 'ru' ? 'ru-RU' : 'en-US', { dateStyle: 'medium' });
}

export const WEAR_SHORT: Record<string, string> = { FN: 'FN', MW: 'MW', FT: 'FT', WW: 'WW', BS: 'BS' };
