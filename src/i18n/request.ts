import { getRequestConfig } from 'next-intl/server';
import { cookies } from 'next/headers';
import { defaultLocale, LOCALE_COOKIE, locales, type Locale } from './config';

export default getRequestConfig(async () => {
  const cookieStore = await cookies();
  const raw = cookieStore.get(LOCALE_COOKIE)?.value ?? defaultLocale;
  const locale: Locale = (locales as readonly string[]).includes(raw)
    ? (raw as Locale)
    : defaultLocale;

  return {
    locale,
    // next-intl's own date formatting is not used (dates go through lib/format with the person's
    // display time zone); a fixed zone only keeps server and browser identical (ENVIRONMENT_FALLBACK).
    timeZone: 'UTC',
    messages: (await import(`../messages/${locale}.json`)).default,
  };
});
