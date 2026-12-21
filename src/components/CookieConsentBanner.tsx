"use client";

/**
 * Cookie banner. While it shows, the page gets the banner's height as room at the bottom, so whatever it covers
 * (Sign in on a phone) can be scrolled into view, and focused fields stop above it (KI-FE-066).
 */
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useCallback, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/Button";
import { useCookieConsent } from "@/hooks/useCookieConsent";

const never = () => () => {};

export function CookieConsentBanner() {
  const t = useTranslations("cookies");
  const { hasDecided, accept } = useCookieConsent();
  // Not in the server's HTML: it doesn't know the choice, and people who made one would see the banner flash.
  const inBrowser = useSyncExternalStore(never, () => true, () => false);

  const makeRoom = useCallback((el: HTMLElement | null) => {
    if (!el) return;
    const measure = () => {
      const height = `${el.offsetHeight}px`;
      document.body.style.paddingBottom = height;
      document.documentElement.style.scrollPaddingBottom = height;
    };
    measure();
    const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure);
    observer?.observe(el);
    return () => {
      observer?.disconnect();
      document.body.style.paddingBottom = "";
      document.documentElement.style.scrollPaddingBottom = "";
    };
  }, []);

  if (!inBrowser || hasDecided) return null;
  return (
    <section ref={makeRoom} aria-label={t("label")} className="fixed inset-x-0 bottom-0 z-50 border-t border-default bg-surface shadow-e2 print:hidden">
      <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:gap-6">
        <p className="text-xs text-muted sm:flex-1 sm:text-sm">
          {t("body")}{" "}
          <Link href="/privacy-policy" className="text-brand-fg underline underline-offset-2">
            {t("privacy")}
          </Link>
        </p>
        <div className="flex shrink-0 gap-2">
          <Button size="sm" variant="secondary" className="flex-1 sm:flex-none" onClick={() => accept("essential")}>
            {t("essential")}
          </Button>
          <Button size="sm" className="flex-1 sm:flex-none" onClick={() => accept("all")}>
            {t("all")}
          </Button>
        </div>
      </div>
    </section>
  );
}
