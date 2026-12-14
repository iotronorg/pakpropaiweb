/** Public documentation portal shell (UX-DOC-002). No sign-in needed: `/docs` is in PUBLIC_PATHS. */
import { BrandLogo, BrandMark } from "@/components/BrandLogo";
import type { ReactNode } from "react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { LanguagePicker, linkClass } from "@/features/auth/parts";
import { cn } from "@/lib/utils";

export default async function DocsLayout({ children }: { children: ReactNode }) {
  const t = await getTranslations("docs");
  return (
    <div className="min-h-dvh bg-canvas">
      <header className="border-b border-default bg-surface print:hidden">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4">
          <div className="flex min-w-0 items-center gap-3">
            <Link href="/" aria-label={t("backHome")} className={cn(linkClass, "flex shrink-0 items-center")}>
              <BrandMark className="size-8 sm:hidden" />
              <BrandLogo className="hidden h-9 w-auto sm:block" />
            </Link>
            <span aria-hidden className="text-subtle">
              /
            </span>
            <Link href="/docs" className={cn(linkClass, "truncate text-default")}>
              {t("home")}
            </Link>
          </div>
          <div className="flex items-center gap-3">
            <LanguagePicker />
            <Link href="/login" className={cn(linkClass, "text-sm")}>
              {t("signIn")}
            </Link>
          </div>
        </div>
      </header>
      <main id="main-content" className="mx-auto max-w-6xl px-4 py-8 md:py-10">
        {children}
      </main>
    </div>
  );
}
