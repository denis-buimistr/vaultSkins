import { cookies, headers } from 'next/headers';
import { getRequestConfig } from 'next-intl/server';

export const LOCALES = ['en', 'ru'] as const;
export type Locale = (typeof LOCALES)[number];
export const LOCALE_COOKIE = 'vault_locale';

function pick(value: string | undefined | null): Locale | null {
  if (!value) return null;
  const v = value.toLowerCase().slice(0, 2);
  return (LOCALES as readonly string[]).includes(v) ? (v as Locale) : null;
}

/** Locale = explicit cookie → Accept-Language → English. */
export default getRequestConfig(async () => {
  const cookieStore = await cookies();
  const headerStore = await headers();
  const fromHeader = headerStore
    .get('accept-language')
    ?.split(',')
    .map((p) => pick(p.trim()))
    .find(Boolean);
  const locale = pick(cookieStore.get(LOCALE_COOKIE)?.value) ?? fromHeader ?? 'en';
  return {
    locale,
    messages: (await import(`../../messages/${locale}.json`)).default,
  };
});
