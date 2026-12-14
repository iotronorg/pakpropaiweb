/** `/docs` — index of the public user manuals (UX-DOC-002). */
import type { Metadata } from "next";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { ChevronRight } from "lucide-react";
import { CATEGORIES, listManuals } from "@/features/docs/manuals";
import { DocsSearch } from "@/features/docs/DocsSearch";
import { SOCIAL_IMAGE } from "@/lib/social-image";

export const metadata: Metadata = {
  title: "Help and user guides — RealTron AI",
  description:
    "User guides for RealTron AI: WhatsApp for clients, listing a property, and the workspace for agency owners, managers, agents and viewers.",
  alternates: { canonical: "/docs" },
  openGraph: { title: "Help and user guides — RealTron AI", type: "website", url: "/docs", images: [SOCIAL_IMAGE] },
};

export default async function DocsIndexPage() {
  const t = await getTranslations("docs");
  const manuals = listManuals();
  return (
    <div className="space-y-10">
      <div className="max-w-2xl space-y-3">
        <h1 className="text-2xl font-semibold text-default md:text-3xl">{t("title")}</h1>
        <p className="text-muted">{t("subtitle")}</p>
        <div className="pt-2">
          <DocsSearch />
        </div>
        <p className="text-xs text-subtle">{t("englishOnly")}</p>
      </div>

      {CATEGORIES.map((category) => {
        const items = manuals.filter((m) => m.category === category);
        if (!items.length) return null;
        return (
          <section key={category} aria-labelledby={`cat-${category}`} className="space-y-3">
            <h2 id={`cat-${category}`} className="text-sm font-semibold tracking-wide text-subtle uppercase">
              {t(`categories.${category}`)}
            </h2>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((m) => (
                <li key={m.slug}>
                  <Link
                    href={`/docs/${m.slug}`}
                    lang="en"
                    className="group flex h-full flex-col gap-2 rounded-card border border-default bg-surface p-5 transition-colors hover:border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                  >
                    <span className="flex items-center justify-between gap-2 font-medium text-default">
                      {m.title}
                      <ChevronRight aria-hidden className="size-4 shrink-0 text-subtle transition-transform group-hover:translate-x-0.5 rtl:rotate-180" />
                    </span>
                    <span className="text-sm text-muted">{m.description}</span>
                    {m.audience && <span className="mt-auto pt-1 text-xs text-subtle">{m.audience}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
