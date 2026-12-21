/**
 * SCR-PUB-017 public comparison (FE-PUB-004): 2–4 public listings side by side, as shared from WhatsApp.
 * One column per listing (photo, title, open, ask on WhatsApp), one row per fact; the single best value
 * of a row is marked when the backend names one. Sale listings in markets with a calculator add
 * estimated running costs. Prices in another currency show the approximate conversion and its basis.
 * Phones scroll the table sideways with the row names kept in view.
 */
import { BadgeCheck, MessageCircle } from "lucide-react";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { buttonClasses } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Surface";
import { PublicHeader } from "@/features/public-listing/PublicHeader";
import { formatDate, type AppLocale } from "@/lib/format";
import { amenityLabel, type Comparison, type ComparedListing } from "./data";
import { CompareTable, compareRows, type T } from "./table";

/** The platform's WhatsApp number, as on the listing page; the button is hidden without it. */
const WHATSAPP = (process.env.NEXT_PUBLIC_WA_DEMO_NUMBER ?? "").replace(/\D/g, "");

export async function ComparePage({ comparison: c, amenityLabels }: { comparison: Comparison; amenityLabels: Record<string, Record<string, string>> }) {
  const t = await getTranslations("compare");
  const tl = await getTranslations("listings");
  const locale = (await getLocale()) as AppLocale;
  const items = c.items;
  const amenity = (k: string) => amenityLabel(k, amenityLabels, locale);
  const { rows, costRows, notes } = compareRows({ comparison: c, amenityLabels, t, tl, locale });

  return (
    <div className="min-h-dvh bg-canvas">
      <PublicHeader />
      <main id="main-content" className="mx-auto max-w-6xl space-y-6 px-4 py-6">
        <header className="space-y-1">
          <h1 className="text-2xl font-semibold text-default md:text-3xl">{t("title", { count: items.length })}</h1>
          <p className="text-sm text-muted">{t("subtitle")}</p>
        </header>

        {c.unavailable.length > 0 && <Alert tone="info" title={t("unavailable", { count: c.unavailable.length })} />}

        <CompareTable items={items} t={t} caption={t("tableCaption")} rows={rows} head={(i) => <ListingHead item={i} t={t} />} />

        {c.shared_amenities.length > 0 && (
          <section aria-labelledby="shared" className="space-y-2">
            <h2 id="shared" className="text-lg font-semibold text-default">
              {t("shared")}
            </h2>
            <ul className="flex flex-wrap gap-2">
              {c.shared_amenities.map((a) => (
                <li key={a} className="rounded-badge border border-default bg-surface px-2 py-1 text-sm text-default">
                  {amenity(a)}
                </li>
              ))}
            </ul>
          </section>
        )}

        {costRows.length > 0 && (
          <section aria-labelledby="costs" className="space-y-3">
            <div className="space-y-1">
              <h2 id="costs" className="text-lg font-semibold text-default">
                {t("costs.title")}
              </h2>
              <p className="text-sm text-muted">{t("costs.estimate")}</p>
            </div>
            <CompareTable items={items} t={t} caption={t("costs.title")} rows={costRows} />
            {notes.length > 0 && (
              <ul className="list-disc space-y-1 ps-5 text-xs text-muted" lang="en">
                {notes.map((note) => (
                  <li key={note}>{note}</li>
                ))}
              </ul>
            )}
          </section>
        )}

        <footer className="space-y-1 border-t border-default pt-4 text-xs text-muted">
          {c.fx && <p>{t("fx", { source: c.fx.source, date: formatDate(c.fx.as_of, { locale }) })}</p>}
          <p>{t("disclaimer")}</p>
        </footer>
      </main>
    </div>
  );
}

function ListingHead({ item: i, t }: { item: ComparedListing; t: T }) {
  const l = i.listing;
  const href = `/listings/${encodeURIComponent(l.slug || l.id)}`;
  const wa = WHATSAPP ? `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(t("whatsappText", { ref: l.ref_no, title: l.title }))}` : null;
  return (
    <div className="space-y-2">
      {l.image ? (
        // eslint-disable-next-line @next/next/no-img-element -- photo URLs come from the API's media host
        <img src={l.image.url} alt="" className="aspect-[4/3] w-full rounded-control border border-default object-cover" loading="lazy" />
      ) : (
        <div aria-hidden className="aspect-[4/3] w-full rounded-control border border-default bg-subtle" />
      )}
      <Link href={href} className="line-clamp-2 font-semibold text-default underline-offset-2 hover:underline">
        <bdi>{l.title}</bdi>
      </Link>
      <p className="flex flex-wrap items-center gap-1 text-xs text-muted">
        <span dir="ltr">{l.ref_no}</span>
        {l.verified && (
          <span className="inline-flex items-center gap-0.5 text-success-fg">
            <BadgeCheck aria-hidden className="size-3.5" />
            {t("verified")}
          </span>
        )}
      </p>
      <div className="flex flex-col gap-1.5">
        <Link href={href} className={buttonClasses("secondary", "sm")}>
          {t("open")}
          <span className="sr-only">: {l.title}</span>
        </Link>
        {wa && (
          <a href={wa} target="_blank" rel="noopener noreferrer" className={buttonClasses("ghost", "sm")}>
            <MessageCircle aria-hidden className="size-4" />
            {t("ask")}
            <span className="sr-only">: {l.title}</span>
          </a>
        )}
      </div>
    </div>
  );
}

/** Not enough listings, a broken link, or the service failed: one message, a way home. */
export async function CompareProblem({ kind }: { kind: "too_few" | "invalid" | "error" }) {
  const t = await getTranslations("compare");
  return (
    <div className="min-h-dvh bg-canvas">
      <PublicHeader />
      <main id="main-content" className="mx-auto max-w-2xl space-y-4 px-4 py-10">
        <h1 className="text-2xl font-semibold text-default">{t(`problem.${kind}.title`)}</h1>
        <p className="text-muted">{t(`problem.${kind}.body`)}</p>
        <Link href="/" className={buttonClasses("secondary")}>
          {t("home")}
        </Link>
      </main>
    </div>
  );
}
