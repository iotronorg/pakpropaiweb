"use client";

/**
 * The last resort: the root layout itself failed, so there are no providers, messages or styles here
 * (UX-AUD-061). Texts are the `ui.crash` ones, kept in this file; the language is read from the cookie.
 */
import { useEffect, useSyncExternalStore } from "react";
import { defaultLocale, isRTL, LOCALE_COOKIE, locales, type Locale } from "@/i18n/config";

const TEXT: Record<Locale, { title: string; body: string; retry: string; home: string; reference: string }> = {
  en: { title: "This page stopped working", body: "It's a fault on our side. Try again, or go back to your home page.", retry: "Try again", home: "Go to home", reference: "Reference:" },
  ar: { title: "توقفت هذه الصفحة عن العمل", body: "هذا خطأ من جهتنا. حاول مجدداً أو عُد إلى صفحتك الرئيسية.", retry: "حاول مجدداً", home: "الذهاب إلى الرئيسية", reference: "المرجع:" },
  ur: { title: "یہ صفحہ رک گیا", body: "یہ ہماری طرف کی خرابی ہے۔ دوبارہ کوشش کریں یا اپنے ہوم پیج پر جائیں۔", retry: "دوبارہ کوشش کریں", home: "ہوم پر جائیں", reference: "حوالہ:" },
};

function cookieLocale(): Locale {
  const value = document.cookie.split("; ").find((c) => c.startsWith(`${LOCALE_COOKIE}=`))?.slice(LOCALE_COOKIE.length + 1);
  return locales.find((l) => l === value) ?? defaultLocale;
}
const never = () => () => {};

const CSS = `
body{margin:0;background:#fff;color:#18181b;font-family:system-ui,sans-serif;line-height:1.6}
main{box-sizing:border-box;display:flex;min-height:100vh;max-width:28rem;margin:0 auto;padding:1.5rem;flex-direction:column;align-items:center;justify-content:center;text-align:center}
h1{font-size:1.25rem;margin:0}
p{margin:.5rem 0 0;color:#52525b;font-size:.9375rem}
div{display:flex;flex-wrap:wrap;justify-content:center;gap:.5rem;margin-top:1.5rem}
button,a{font:inherit;font-size:.875rem;font-weight:500;padding:.5rem 1rem;border-radius:.5rem;border:1px solid #18181b;cursor:pointer;text-decoration:none}
button{background:#18181b;color:#fff}
a{background:#fff;color:#18181b}
button:focus-visible,a:focus-visible{outline:2px solid #2563eb;outline-offset:2px}`;

export default function GlobalError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  const locale = useSyncExternalStore(never, cookieLocale, () => defaultLocale);
  const t = TEXT[locale];
  useEffect(() => {
    import("@sentry/nextjs").then((Sentry) => Sentry.captureException(error)).catch(() => {});
  }, [error]);
  return (
    <html lang={locale} dir={isRTL(locale) ? "rtl" : "ltr"}>
      <body>
        <title>{t.title}</title>
        <style dangerouslySetInnerHTML={{ __html: CSS }} />
        <main role="alert">
          <h1>{t.title}</h1>
          <p>{t.body}</p>
          <div>
            <button type="button" onClick={() => retry()}>
              {t.retry}
            </button>
            {/* A full load on purpose: the app around this page is what failed. */}
            {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
            <a href="/">{t.home}</a>
          </div>
          {error.digest && (
            <p>
              {t.reference} <bdi>{error.digest}</bdi>
            </p>
          )}
        </main>
      </body>
    </html>
  );
}
