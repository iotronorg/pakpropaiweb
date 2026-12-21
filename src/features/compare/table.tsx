/** The comparison table, for the public page (server) and the workspace (browser). Labels come in as translators. */
import type { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import type { ComparedListing } from "@/lib/api/generated/model/comparedListing";
import type { ComparedMoney } from "@/lib/api/generated/model/comparedMoney";
import type { Comparison } from "@/lib/api/generated/model/comparison";
import { formatMoney, formatNumber, type AppLocale } from "@/lib/format";
import { sizeText } from "@/lib/listings";
import { cn } from "@/lib/utils";
import { amenityLabel, readRunningCosts, type CostMoney } from "./facts";

export type T = ReturnType<typeof useTranslations<"compare">>;
type TL = ReturnType<typeof useTranslations<"listings">>;
export type Row = { key: string; label: string; best?: string; raw: unknown[]; cells: ReactNode[] };

export const cellId = (row: string, listing: string) => `cell-${row}-${listing}`;
/** The listings don't all say the same. */
export const differs = (r: Row) => new Set(r.raw.map((v) => JSON.stringify(v ?? null))).size > 1;

export function compareRows({ comparison: c, amenityLabels, t, tl, locale }: { comparison: Comparison; amenityLabels: Record<string, Record<string, string>>; t: T; tl: TL; locale: AppLocale }) {
  const items = c.items;
  const n = (v: number) => formatNumber(v, { locale });
  const dash = <span className="text-subtle">{t("unknown")}</span>;
  const enumLabel = (group: string, v: string | null) => (v == null ? dash : tl.has(`${group}.${v}`) ? tl(`${group}.${v}` as "form.furnishedOpt.furnished") : v);
  const yesNo = (v: boolean | null) => (v == null ? dash : v ? t("yes") : t("no"));
  const num = (v: number | null) => (v == null ? dash : n(v));
  const money = (m: ComparedMoney | null, per = true) => (m ? <Money m={m} target={c.currency} t={t} locale={locale} per={per} /> : dash);
  const amenity = (k: string) => amenityLabel(k, amenityLabels, locale);

  // `raw`: what is compared when only the differences are shown.
  const rows: Row[] = [
    { key: "price", raw: items.map((i) => i.price_on_request ? "on request" : i.price), label: t("row.price"), best: c.best.lowest_price ?? undefined, cells: items.map((i) => (i.price_on_request ? t("onRequest") : money(i.price))) },
    { key: "per_m2", raw: items.map((i) => i.price_per_m2), label: t("row.pricePerM2"), best: c.best.lowest_price_per_m2 ?? undefined, cells: items.map((i) => money(i.price_per_m2)) },
    { key: "size", raw: items.map((i) => i.listing.size || i.size_m2), label: t("row.size"), best: c.best.largest ?? undefined, cells: items.map((i) => (i.listing.size ? <bdi key={i.listing.id}>{sizeText(i.listing.size, locale)}</bdi> : i.size_m2 != null ? t("m2", { n: n(i.size_m2) }) : dash)) },
    { key: "bedrooms", raw: items.map((i) => i.listing.bedrooms), label: t("row.bedrooms"), cells: items.map((i) => num(i.listing.bedrooms)) },
    { key: "bathrooms", raw: items.map((i) => i.listing.bathrooms), label: t("row.bathrooms"), cells: items.map((i) => num(i.listing.bathrooms)) },
    { key: "place", raw: items.map((i) => [i.listing.location, i.listing.city]), label: t("row.place"), cells: items.map((i) => <bdi key={i.listing.id}>{[i.listing.location, i.listing.city].filter(Boolean).join(", ")}</bdi>) },
    { key: "deposit", raw: items.map((i) => i.deposit), label: t("row.deposit"), cells: items.map((i) => (i.deposit == null ? dash : formatMoney(i.deposit, i.listing.currency, { locale }))) },
    { key: "service", raw: items.map((i) => i.service_charge), label: t("row.serviceCharge"), cells: items.map((i) => (i.service_charge == null ? dash : formatMoney(i.service_charge, i.listing.currency, { locale }))) },
    { key: "floor", raw: items.map((i) => i.floor), label: t("row.floor"), cells: items.map((i) => num(i.floor)) },
    { key: "year", raw: items.map((i) => i.year_built), label: t("row.yearBuilt"), cells: items.map((i) => (i.year_built == null ? dash : String(i.year_built))) },
    { key: "parking", raw: items.map((i) => i.parking_spaces), label: t("row.parking"), cells: items.map((i) => num(i.parking_spaces)) },
    { key: "furnishing", raw: items.map((i) => i.furnishing), label: t("row.furnishing"), cells: items.map((i) => enumLabel("form.furnishedOpt", i.furnishing)) },
    { key: "completion", raw: items.map((i) => i.completion), label: t("row.completion"), cells: items.map((i) => enumLabel("form.constructionOpt", i.completion)) },
    { key: "pets", raw: items.map((i) => i.pets_allowed), label: t("row.pets"), cells: items.map((i) => yesNo(i.pets_allowed)) },
    { key: "installments", raw: items.map((i) => i.installments), label: t("row.installments"), cells: items.map((i) => yesNo(i.installments)) },
    { key: "verification", raw: items.map((i) => i.verification), label: t("row.verification"), cells: items.map((i) => enumLabel("verification", i.verification)) },
    { key: "listed", raw: items.map((i) => i.listed_days), label: t("row.listed"), best: c.best.newest_listing ?? undefined, cells: items.map((i) => t("daysAgo", { n: i.listed_days })) },
    {
      key: "only",
      raw: items.map((i) => i.amenities_only_here),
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
        { key: "purchase", raw: costs.map((r) => r?.purchase_costs ?? null), label: t("costs.purchase"), cells: costs.map((r) => (r?.purchase_costs ? <Cost key="purchase_costs" m={r.purchase_costs} target={c.currency} t={t} locale={locale} /> : dash)) },
        { key: "tax", raw: costs.map((r) => r?.annual_property_tax ?? null), label: t("costs.tax"), cells: costs.map((r) => (r?.annual_property_tax ? <Cost key="annual_property_tax" m={r.annual_property_tax} target={c.currency} t={t} locale={locale} /> : dash)) },
        { key: "charge", raw: costs.map((r) => r?.annual_service_charge ?? null), label: t("costs.serviceCharge"), cells: costs.map((r) => (r?.annual_service_charge ? <Cost key="annual_service_charge" m={r.annual_service_charge} target={c.currency} t={t} locale={locale} /> : r ? t("costs.none") : dash)) },
        { key: "total", raw: costs.map((r) => r?.annual_total ?? null), label: t("costs.total"), cells: costs.map((r) => (r?.annual_total ? <Cost key="annual_total" m={r.annual_total} target={c.currency} t={t} locale={locale} /> : dash)) },
      ]
    : [];
  const notes = [...new Set(costs.flatMap((r) => r?.notes ?? []))];
  return { rows, costRows, notes };
}

export function CompareTable({ items, rows, t, caption, head, cited }: {
  items: ComparedListing[];
  rows: Row[];
  t: T;
  caption: string;
  /** The top of a column; the listing's title without it. */
  head?: (item: ComparedListing, index: number) => ReactNode;
  /** Cells to point out (`cellId`). */
  cited?: ReadonlySet<string>;
}) {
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
            {items.map((i, k) =>
              head ? (
                <th key={i.listing.id} scope="col" style={{ width: `${85 / items.length}%` }} className="min-w-44 p-3 text-start align-top font-normal">
                  {head(i, k)}
                </th>
              ) : (
                <th key={i.listing.id} scope="col" style={{ width: `${85 / items.length}%` }} className="min-w-44 p-3 text-start align-top font-medium text-default">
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
                  <td
                    key={items[k].listing.id}
                    id={cellId(r.key, items[k].listing.id)}
                    tabIndex={cited ? -1 : undefined}
                    className={cn("p-3 align-top tabular-nums text-default", best && "bg-success-subtle", cited?.has(cellId(r.key, items[k].listing.id)) && "bg-ai-subtle outline-2 -outline-offset-2 outline-[var(--ds-ai-border)]")}
                  >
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
