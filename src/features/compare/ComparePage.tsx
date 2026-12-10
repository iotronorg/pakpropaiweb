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
import type { ReactNode } from "react";
import { buttonClasses } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Surface";
import { PublicHeader } from "@/features/public-listing/PublicHeader";
import { formatDate, formatMoney, formatNumber, type AppLocale } from "@/lib/format";
import { sizeText } from "@/lib/listings";
import { cn } from "@/lib/utils";
import { amenityLabel, readRunningCosts, type Comparison, type ComparedListing, type ComparedMoney, type CostMoney } from "./data";

/** The platform's WhatsApp number, as on the listing page; the button is hidden without it. */
const WHATSAPP = (process.env.NEXT_PUBLIC_WA_DEMO_NUMBER ?? "").replace(/\D/g, "");

type T = Awaited<ReturnType<typeof getTranslations<"compare">>>;
type Row = { key: string; label: string; best?: string; cells: ReactNode[] };

export async function ComparePage({ comparison: c, amenityLabels }: { comparison: Comparison; amenityLabels: Record<string, Record<string, string>> }) {
  const t = await getTranslations("compare");
  const tl = await getTranslations("listings");
  const locale = (await getLocale()) as AppLocale;
  const n = (v: number) => formatNumber(v, { locale });
  const items = c.items;
  const dash = <span className="text-subtle">{t("unknown")}</span>;
  const enumLabel = (group: string, v: string | null) => (v == null ? dash : tl.has(`${group}.${v}`) ? tl(`${group}.${v}` as "form.furnishedOpt.furnished") : v);
  const yesNo = (v: boolean | null) => (v == null ? dash : v ? t("yes") : t("no"));
  const num = (v: number | null) => (v == null ? dash : n(v));
  const money = (m: ComparedMoney | null, per = true) => (m ? <Money m={m} target={c.currency} t={t} locale={locale} per={per} /> : dash);
  const amenity = (k: string) => amenityLabel(k, amenityLabels, locale);

  const rows: Row[] = [
    { key: "price", label: t("row.price"), best: c.best.lowest_price ?? undefined, cells: items.map((i) => (i.price_on_request ? t("onRequest") : money(i.price))) },
    { key: "per_m2", label: t("row.pricePerM2"), best: c.best.lowest_price_per_m2 ?? undefined, cells: items.map((i) => money(i.price_per_m2)) },
    { key: "size", label: t("row.size"), best: c.best.largest ?? undefined, cells: items.map((i) => (i.listing.size ? <bdi key={i.listing.id}>{sizeText(i.listing.size, locale)}</bdi> : i.size_m2 != null ? t("m2", { n: n(i.size_m2) }) : dash)) },
    { key: "bedrooms", label: t("row.bedrooms"), cells: items.map((i) => num(i.listing.bedrooms)) },
    { key: "bathrooms", label: t("row.bathrooms"), cells: items.map((i) => num(i.listing.bathrooms)) },
    { key: "place", label: t("row.place"), cells: items.map((i) => <bdi key={i.listing.id}>{[i.listing.location, i.listing.city].filter(Boolean).join(", ")}</bdi>) },
    { key: "deposit", label: t("row.deposit"), cells: items.map((i) => (i.deposit == null ? dash : formatMoney(i.deposit, i.listing.currency, { locale }))) },
    { key: "service", label: t("row.serviceCharge"), cells: items.map((i) => (i.service_charge == null ? dash : formatMoney(i.service_charge, i.listing.currency, { locale }))) },
    { key: "floor", label: t("row.floor"), cells: items.map((i) => num(i.floor)) },
    { key: "year", label: t("row.yearBuilt"), cells: items.map((i) => (i.year_built == null ? dash : String(i.year_built))) },
    { key: "parking", label: t("row.parking"), cells: items.map((i) => num(i.parking_spaces)) },
    { key: "furnishing", label: t("row.furnishing"), cells: items.map((i) => enumLabel("form.furnishedOpt", i.furnishing)) },
    { key: "completion", label: t("row.completion"), cells: items.map((i) => enumLabel("form.constructionOpt", i.completion)) },
    { key: "pets", label: t("row.pets"), cells: items.map((i) => yesNo(i.pets_allowed)) },
    { key: "installments", label: t("row.installments"), cells: items.map((i) => yesNo(i.installments)) },
    { key: "verification", label: t("row.verification"), cells: items.map((i) => enumLabel("verification", i.verification)) },
    { key: "listed", label: t("row.listed"), best: c.best.newest_listing ?? undefined, cells: items.map((i) => t("daysAgo", { n: i.listed_days })) },
    {
      key: "only",
      label: t("row.onlyHere"),
      cells: items.map((i) =>
        i.amenities_only_here.length === 0 ? (
          dash
        ) : (
          <ul key={i.listing.id} className="flex flex-wrap gap-1">
            {i.amenities_only_here.map((a) => (
              <li key={a} className="rounded-badge border border-default bg-surface px-1.5 py-0.5 text-xs">
                {amenity(a)}
              </li>
            ))}
          </ul>
        ),
      ),
    },
  ];

  const costs = items.map((i) => readRunningCosts(i.running_costs));
  const costRows: Row[] = costs.some(Boolean)
    ? [
        { key: "purchase", label: t("costs.purchase"), cells: costs.map((r) => (r?.purchase_costs ? <Cost key="purchase_costs" m={r.purchase_costs} target={c.currency} t={t} locale={locale} /> : dash)) },
        { key: "tax", label: t("costs.tax"), cells: costs.map((r) => (r?.annual_property_tax ? <Cost key="annual_property_tax" m={r.annual_property_tax} target={c.currency} t={t} locale={locale} /> : dash)) },
        { key: "charge", label: t("costs.serviceCharge"), cells: costs.map((r) => (r?.annual_service_charge ? <Cost key="annual_service_charge" m={r.annual_service_charge} target={c.currency} t={t} locale={locale} /> : r ? t("costs.none") : dash)) },
        { key: "total", label: t("costs.total"), cells: costs.map((r) => (r?.annual_total ? <Cost key="annual_total" m={r.annual_total} target={c.currency} t={t} locale={locale} /> : dash)) },
      ]
    : [];
  const notes = [...new Set(costs.flatMap((r) => r?.notes ?? []))];

  return (
    <div className="min-h-dvh bg-canvas">
      <PublicHeader />
      <main id="main-content" className="mx-auto max-w-6xl space-y-6 px-4 py-6">
        <header className="space-y-1">
          <h1 className="text-2xl font-semibold text-default md:text-3xl">{t("title", { count: items.length })}</h1>
          <p className="text-sm text-muted">{t("subtitle")}</p>
        </header>

        {c.unavailable.length > 0 && <Alert tone="info" title={t("unavailable", { count: c.unavailable.length })} />}

        <Table items={items} t={t} caption={t("tableCaption")} rows={rows} head />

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
            <Table items={items} t={t} caption={t("costs.title")} rows={costRows} />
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

function Table({ items, rows, t, caption, head = false }: { items: ComparedListing[]; rows: Row[]; t: T; caption: string; head?: boolean }) {
  return (
    // Scrolls sideways on phones: focusable and named so a keyboard can scroll it (FE-QA-003, WCAG 2.1.1).
    <div
      role="group" // not a landmark: the surrounding section is already the named region
      aria-label={caption}
      tabIndex={0}
      className="relative overflow-x-auto rounded-card border border-default bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      <table className="w-full min-w-[560px] border-collapse text-sm">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            <td className="sticky start-0 z-10 w-36 bg-surface p-3" />
            {items.map((i) =>
              head ? (
                <th key={i.listing.id} scope="col" className="min-w-44 p-3 text-start align-top font-normal">
                  <ListingHead item={i} t={t} />
                </th>
              ) : (
                <th key={i.listing.id} scope="col" className="min-w-44 p-3 text-start align-top font-medium text-default">
                  <bdi className="line-clamp-2">{i.listing.title}</bdi>
                </th>
              ),
            )}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-t border-default">
              <th scope="row" className="sticky start-0 z-10 bg-surface p-3 text-start align-top font-medium text-muted">
                {r.label}
              </th>
              {r.cells.map((cell, k) => {
                const best = r.best !== undefined && r.best === items[k].listing.id;
                return (
                  <td key={items[k].listing.id} className={cn("p-3 align-top tabular-nums text-default", best && "bg-success-subtle")}>
                    {cell}
                    {best && <span className="mt-1 block text-xs font-medium text-success-fg">{t(`best.${r.key}` as "best.price")}</span>}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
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

function Money({ m, target, t, locale, per }: { m: ComparedMoney; target: string; t: T; locale: AppLocale; per: boolean }) {
  const main = formatMoney(m.amount, m.currency, { locale });
  const text = per && m.basis === "month" ? t("perMonth", { price: main }) : main;
  return (
    <>
      <span className="font-medium">{text}</span>
      {m.currency !== target && m.converted != null && <span className="block text-xs text-muted">{t("about", { price: formatMoney(m.converted, target, { locale }) })}</span>}
    </>
  );
}

function Cost({ m, target, t, locale }: { m: CostMoney; target: string; t: T; locale: AppLocale }) {
  const main = formatMoney(m.amount, m.currency, { locale });
  return (
    <>
      <span className="font-medium">{m.basis === "year" ? t("perYear", { price: main }) : main}</span>
      {m.currency !== target && m.converted != null && <span className="block text-xs text-muted">{t("about", { price: formatMoney(m.converted, target, { locale }) })}</span>}
    </>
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
