/** `/docs/{slug}` — one public user manual (UX-DOC-002). Generated at build time from `docs/user-manuals`. */
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale, getTranslations } from "next-intl/server";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { getManual, listManuals, neighbours, type TocItem } from "@/features/docs/manuals";
import { PrintButton } from "@/features/docs/PrintButton";
import { JsonLd, ManualBody } from "@/features/docs/ManualHtml";
import { DocsSearch } from "@/features/docs/DocsSearch";
import { linkClass } from "@/features/auth/parts";
import { cn } from "@/lib/utils";
import { SOCIAL_IMAGE } from "@/lib/social-image";

type Params = { params: Promise<{ slug: string }> };

function TocList({ items }: { items: TocItem[] }) {
  return (
    <ul lang="en" dir="ltr" className="max-h-[70vh] space-y-1 overflow-y-auto px-4 pb-3 text-sm lg:px-0 lg:pb-0">
      {items.map((item) => (
        <li key={item.id}>
          <a href={`#${item.id}`} className={cn(linkClass, "block py-0.5 font-normal text-muted hover:text-default")}>
            {item.text}
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Only manuals that exist and are public; anything else is a 404. */
export const dynamicParams = false;

export function generateStaticParams() {
  return listManuals().map((m) => ({ slug: m.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const manual = getManual((await params).slug);
  if (!manual) return {};
  const title = `${manual.title} — RealTron AI help`;
  return {
    title,
    description: manual.description,
    alternates: { canonical: `/docs/${manual.slug}` },
    openGraph: { title, description: manual.description, type: "article", url: `/docs/${manual.slug}`, images: [SOCIAL_IMAGE] },
  };
}

export default async function ManualPage({ params }: Params) {
  const { slug } = await params;
  const locale = await getLocale();
  // English text; the screenshots follow the reader's language when there is one.
  const manual = getManual(slug, locale);
  if (!manual) notFound();
  const t = await getTranslations("docs");
  const { prev, next } = neighbours(slug);
  const toc = manual.toc.filter((item) => item.level === 2);
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "https://realtron.ai";
  const updated = manual.updated
    ? new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone: "UTC" }).format(new Date(`${manual.updated}T00:00:00Z`))
    : "";
  const breadcrumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Documentation", item: `${base}/docs` },
      { "@type": "ListItem", position: 2, name: manual.title, item: `${base}/docs/${manual.slug}` },
    ],
  };

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_15rem]">
      <JsonLd data={breadcrumbs} />
      <article className="min-w-0">
        <nav aria-label={t("breadcrumb")} className="mb-4 text-sm print:hidden">
          <ol className="flex flex-wrap items-center gap-1 text-muted">
            <li>
              <Link href="/docs" className={linkClass}>
                {t("home")}
              </Link>
            </li>
            <li aria-hidden>›</li>
            <li>{t(`categories.${manual.category}`)}</li>
            <li aria-hidden>›</li>
            <li aria-current="page" className="text-default">
              <bdi lang="en">{manual.title}</bdi>
            </li>
          </ol>
        </nav>

        <header className="mb-8 space-y-3 border-b border-default pb-6">
          <div lang="en" dir="ltr" className="space-y-3">
            <h1 className="text-2xl font-semibold text-default md:text-3xl">{manual.title}</h1>
            <p className="text-muted">{manual.description}</p>
          </div>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-subtle">
            {manual.audience && (
              <span>
                {t("audience")}: <bdi lang="en">{manual.audience}</bdi>
              </span>
            )}
            {updated && <time dateTime={manual.updated}>{t("updated", { date: updated })}</time>}
            <PrintButton />
          </div>
        </header>

        <div lang="en" dir="ltr">
          <ManualBody html={manual.html} />
        </div>

        <nav aria-label={t("contents")} className="mt-12 grid gap-3 border-t border-default pt-6 sm:grid-cols-2 print:hidden">
          {prev ? (
            <Link href={`/docs/${prev.slug}`} className="rounded-card border border-default bg-surface p-4 hover:border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
              <span className="flex items-center gap-1 text-xs text-subtle">
                <ChevronLeft aria-hidden className="size-3" />
                {t("prev")}
              </span>
              <bdi lang="en" className="mt-1 block font-medium text-default">
                {prev.title}
              </bdi>
            </Link>
          ) : (
            <span />
          )}
          {next && (
            <Link href={`/docs/${next.slug}`} className="rounded-card border border-default bg-surface p-4 text-end hover:border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
              <span className="flex items-center justify-end gap-1 text-xs text-subtle">
                {t("next")}
                <ChevronRight aria-hidden className="size-3" />
              </span>
              <bdi lang="en" className="mt-1 block font-medium text-default">
                {next.title}
              </bdi>
            </Link>
          )}
        </nav>
      </article>

      <aside className="order-first space-y-6 lg:order-none print:hidden">
        <DocsSearch />
        {toc.length > 0 && (
          <>
            {/* Phones: folded, so the guide starts near the top. */}
            <details className="rounded-card border border-default bg-surface lg:hidden">
              <summary className="cursor-pointer px-4 py-3 text-sm font-semibold text-default">{t("toc")}</summary>
              <TocList items={toc} />
            </details>
            <nav aria-labelledby="toc-heading" className="hidden lg:sticky lg:top-6 lg:block">
              <h2 id="toc-heading" className="mb-2 text-sm font-semibold text-default">
                {t("toc")}
              </h2>
              <TocList items={toc} />
            </nav>
          </>
        )}
      </aside>
    </div>
  );
}
