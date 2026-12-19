"use client";

/**
 * FE-AI-004 Compare listings (SCR-ORG-067, `/w/[orgId]/listings/compare?ids=`, `listings.view_org`): 2–4 listings side
 * by side, chosen on the search page. The table is the public comparison's (`features/compare`). "Write a comparison"
 * asks the AI for a few sentences; each one links to the cells it was written from, which light up in the table.
 */
import { BadgeCheck, Plus, Scale, Sparkles, X } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Switch } from "@/components/ui/Choice";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Alert, Card, IconButton } from "@/components/ui/Surface";
import { MAX_IDS, MIN_IDS, amenityLabel } from "@/features/compare/facts";
import { CompareTable, cellId, compareRows, differs } from "@/features/compare/table";
import { ListingsNoAccess } from "@/features/listings/ListingsPage";
import { ShareButton } from "@/features/public-listing/ShareButton";
import { toApiError, type ApiError } from "@/lib/api/errors";
import type { ComparedListing } from "@/lib/api/generated/model/comparedListing";
import type { Comparison } from "@/lib/api/generated/model/comparison";
import { formatDate, type AppLocale } from "@/lib/format";
import { useCan } from "@/lib/permissions/react";
import { useComparison, useNarrative, type Cell } from "./api";
import { addPath, comparePath, readSelection } from "./selection";

/** The backend's row names → the table's. */
const ROW: Record<string, string> = {
  price: "price", price_per_m2: "per_m2", size_m2: "size", bedrooms: "bedrooms", bathrooms: "bathrooms", floor: "floor", year_built: "year",
  parking_spaces: "parking", furnishing: "furnishing", completion: "completion", pets_allowed: "pets", installments: "installments", location: "place",
  verification: "verification", listed_days: "listed", deposit: "deposit", service_charge: "service", amenities_only_here: "only",
  purchase_costs: "purchase", annual_property_tax: "tax",
};
const LETTERS = "ABCD";

export function CompareListingsPage({ orgId }: { orgId: string }) {
  if (!useCan("listings.view_org")) return <ListingsNoAccess />;
  return <CompareListings orgId={orgId} />;
}

function CompareListings({ orgId }: { orgId: string }) {
  const t = useTranslations("listingCompare");
  const router = useRouter();
  const ids = readSelection(useSearchParams().get("ids"));
  const enough = ids.length >= MIN_IDS;
  const q = useComparison(orgId, ids, enough);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const gone = q.isError && toApiError(q.error).kind === "not_found";
  const find = (
    <Link href={addPath(orgId, gone ? [] : ids)} className={buttonClasses("secondary")}>
      {t("find")}
    </Link>
  );

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 md:p-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <Link href={addPath(orgId, ids)} className="inline-flex min-h-6 items-center text-sm text-[var(--ds-brand-fg)] hover:underline focus-visible:outline-2 focus-visible:outline-focus">
            {t("back")}
          </Link>
          <h1 ref={titleRef} tabIndex={-1} className="mt-1 text-2xl font-semibold text-default outline-none">
            {t("title")}
          </h1>
          <p className="mt-1 text-sm text-muted">{t("subtitle")}</p>
        </div>
        {q.data && (
          <div className="flex flex-wrap gap-2">
            {ids.length < MAX_IDS && (
              <Link href={addPath(orgId, ids)} className={buttonClasses("secondary")}>
                <Plus aria-hidden className="size-4" />
                {t("add")}
              </Link>
            )}
            <ShareButton title={t("title")} path={`/compare?ids=${ids.join(",")}`} />
          </div>
        )}
      </header>
      {!enough ? (
        <Card>
          <EmptyState icon={<Scale />} title={t("start.title")} description={t("start.body")} action={find} />
        </Card>
      ) : gone ? (
        <Card>
          <EmptyState icon={<Scale />} title={t("gone.title")} description={t("gone.body")} action={find} />
        </Card>
      ) : q.isError ? (
        <Card>
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        </Card>
      ) : !q.data ? (
        <div aria-busy className="space-y-3">
          <Skeleton className="h-24 w-full rounded-card" />
          <Skeleton className="h-96 w-full rounded-card" />
        </div>
      ) : (
        <Compared
          key={ids.join()}
          comparison={q.data}
          ids={ids}
          onReload={() => void q.refetch()}
          onRemove={(id) => {
            titleRef.current?.focus();
            router.replace(comparePath(orgId, ids.filter((x) => x !== id)), { scroll: false });
          }}
        />
      )}
    </div>
  );
}

function Compared({ comparison: c, ids, onRemove, onReload }: { comparison: Comparison; ids: string[]; onRemove: (id: string) => void; onReload: () => void }) {
  const t = useTranslations("listingCompare");
  const tc = useTranslations("compare");
  const tl = useTranslations("listings");
  const locale = useLocale() as AppLocale;
  const [onlyDifferent, setOnlyDifferent] = useState(false);
  // The cell gone to stays lit; pointing at a sentence lights its cells meanwhile.
  const [pinned, setPinned] = useState<string[]>([]);
  const [pointed, setPointed] = useState<string[]>([]);
  const cited = new Set([...pinned, ...pointed]);
  const { rows, costRows, notes } = compareRows({ comparison: c, amenityLabels: c.amenity_labels, t: tc, tl, locale });
  const items = c.items;
  const shown = onlyDifferent ? rows.filter(differs) : rows;
  const shownCosts = onlyDifferent ? costRows.filter(differs) : costRows;
  const rowLabel = new Map([...rows, ...costRows].map((r) => [r.key, r.label]));
  const letter = (id: string) => LETTERS[items.findIndex((i) => i.listing.id === id)] as string | undefined;

  function goTo(cell: Cell) {
    const id = cellId(ROW[cell.row], cell.listing);
    flushSync(() => {
      setPinned([id]);
      // The row may be hidden.
      if (!document.getElementById(id)) setOnlyDifferent(false);
    });
    const el = document.getElementById(id);
    el?.scrollIntoView({ block: "center", inline: "center" });
    el?.focus({ preventScroll: true });
  }

  return (
    <div className="space-y-5">
      {c.unavailable.length > 0 && <Alert tone="info" title={tc("unavailable", { count: c.unavailable.length })} />}
      <NarrativeCard ids={ids} items={items} rowLabel={rowLabel} letter={letter} onCite={(cells) => setPointed(cells.map((x) => cellId(ROW[x.row], x.listing)))} onGoTo={goTo} onReload={onReload} />
      <Switch label={t("onlyDifferent")} checked={onlyDifferent} onCheckedChange={setOnlyDifferent} />
      <CompareTable items={items} t={tc} caption={tc("tableCaption")} rows={shown} cited={cited} head={(i, k) => <Head item={i} letter={LETTERS[k]} onRemove={() => onRemove(i.listing.id)} />} />
      {onlyDifferent && shown.length === 0 && <p className="text-sm text-muted">{t("noDifference")}</p>}

      {c.shared_amenities.length > 0 && (
        <section aria-labelledby="shared" className="space-y-2">
          <h2 id="shared" className="text-lg font-semibold text-default">
            {tc("shared")}
          </h2>
          <ul className="flex flex-wrap gap-2">
            {c.shared_amenities.map((a) => (
              <li key={a} className="rounded-badge border border-default bg-surface px-2 py-1 text-sm text-default">
                {amenityLabel(a, c.amenity_labels, locale)}
              </li>
            ))}
          </ul>
        </section>
      )}

      {shownCosts.length > 0 && (
        <section aria-labelledby="costs" className="space-y-3">
          <div className="space-y-1">
            <h2 id="costs" className="text-lg font-semibold text-default">
              {tc("costs.title")}
            </h2>
            <p className="text-sm text-muted">{tc("costs.estimate")}</p>
          </div>
          <CompareTable items={items} t={tc} caption={tc("costs.title")} rows={shownCosts} cited={cited} />
          {notes.length > 0 && (
            <ul className="list-disc space-y-1 ps-5 text-xs text-muted" lang="en" dir="ltr">
              {notes.map((note) => (
                <li key={note}>{note}</li>
              ))}
            </ul>
          )}
        </section>
      )}

      <footer className="space-y-1 border-t border-default pt-4 text-xs text-muted">
        {c.fx && <p>{tc("fx", { source: c.fx.source, date: formatDate(c.fx.as_of, { locale }) })}</p>}
        <p>{tc("disclaimer")}</p>
      </footer>
    </div>
  );
}

function Head({ item, letter, onRemove }: { item: ComparedListing; letter: string; onRemove: () => void }) {
  const t = useTranslations("listingCompare");
  const tc = useTranslations("compare");
  const l = item.listing;
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <StatusBadge tone="neutral" label={t("letter", { letter })} />
        <IconButton size="sm" aria-label={t("remove", { title: l.title })} onClick={onRemove}>
          <X aria-hidden />
        </IconButton>
      </div>
      {l.image ? (
        // eslint-disable-next-line @next/next/no-img-element -- photo URLs come from the API's media host
        <img src={l.image.url} alt="" className="aspect-[4/3] w-full rounded-control border border-default object-cover" loading="lazy" />
      ) : (
        <div aria-hidden className="aspect-[4/3] w-full rounded-control border border-default bg-subtle" />
      )}
      <Link href={`/listings/${encodeURIComponent(l.slug || l.id)}`} className="line-clamp-2 font-semibold text-default underline-offset-2 hover:underline">
        <bdi>{l.title}</bdi>
      </Link>
      <p className="flex flex-wrap items-center gap-1 text-xs text-muted">
        <span dir="ltr">{l.ref_no}</span>
        {l.verified && (
          <span className="inline-flex items-center gap-0.5 text-success-fg">
            <BadgeCheck aria-hidden className="size-3.5" />
            {tc("verified")}
          </span>
        )}
      </p>
    </div>
  );
}

/* ── The written comparison ───────────────────────────────────────────────── */

function NarrativeCard({
  ids,
  items,
  rowLabel,
  letter,
  onCite,
  onGoTo,
  onReload,
}: {
  ids: string[];
  items: ComparedListing[];
  rowLabel: Map<string, string>;
  letter: (id: string) => string | undefined;
  onCite: (cells: Cell[]) => void;
  onGoTo: (cell: Cell) => void;
  onReload: () => void;
}) {
  const t = useTranslations("listingCompare.ai");
  const locale = useLocale();
  const ask = useNarrative(ids, locale);
  const n = ask.data;
  const error = ask.error ? toApiError(ask.error) : null;
  if (error?.kind === "feature_disabled") return <Alert tone="info" title={t("off")} />;
  // A listing came or went since the table was read: the letters in the text would name the wrong columns.
  const stale = !!n && n.listings.join() !== items.map((i) => i.listing.id).join();
  const known = (c: Cell) => !!letter(c.listing) && rowLabel.has(ROW[c.row]);
  const listOf = new Intl.ListFormat(locale, { type: "conjunction" });
  // Our estimates (none for a rental) aren't something a lister left out.
  const unknowns = (n?.unknowns ?? []).filter((u) => rowLabel.has(ROW[u.row]) && u.row !== "purchase_costs" && u.row !== "annual_property_tax");

  return (
    <section aria-labelledby="ai-comparison" className="space-y-3 rounded-card border border-ai-border bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h2 id="ai-comparison" className="flex flex-wrap items-center gap-2 text-base font-semibold text-default">
            <StatusBadge tone="ai" variant="solid" label={t("chip")} />
            {t("title")}
          </h2>
          <p className="text-sm text-muted">{n ? (n.language === locale ? t("check") : t("checkEnglish")) : t("intro")}</p>
        </div>
        <Button variant="secondary" icon={<Sparkles aria-hidden className="size-4 text-ai-fg" />} loading={ask.isPending} onClick={() => ask.mutate()}>
          {n ? t("again") : t("write")}
        </Button>
      </div>
      <p role="status" className={ask.isPending ? "text-sm text-muted" : "sr-only"}>
        {ask.isPending ? t("working") : n && !stale ? t("done") : ""}
      </p>
      {error && <NarrativeError error={error} />}
      {stale ? (
        <Alert
          tone="warning"
          title={t("stale")}
          action={
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                ask.reset();
                onReload();
              }}
            >
              {t("reload")}
            </Button>
          }
        />
      ) : (
        n &&
        !ask.isPending && (
          <>
            {n.sentences.length === 0 ? (
              <p className="text-sm text-default">{t("nothing")}</p>
            ) : (
              <ul className="space-y-2">
                {n.sentences.map((s, i) => (
                  <li key={i} className="text-sm text-default" onMouseEnter={() => onCite(s.cells.filter(known))} onMouseLeave={() => onCite([])}>
                    <p lang={n.language} dir={n.language === "ar" || n.language === "ur" ? "rtl" : "ltr"}>
                      {s.text}
                    </p>
                    <ul aria-label={t("sources")} className="mt-1 flex flex-wrap gap-1.5">
                      {s.cells.filter(known).map((c) => (
                        <li key={`${c.row}-${c.listing}`}>
                          <button
                            type="button"
                            onClick={() => onGoTo(c)}
                            className="min-h-6 rounded-badge border border-ai-border bg-ai-subtle px-2 text-xs text-ai-fg hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                          >
                            {t("cell", { letter: letter(c.listing) ?? "", row: rowLabel.get(ROW[c.row]) ?? "" })}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ul>
            )}
            {unknowns.length > 0 && (
              <Note title={t("unknowns")}>
                {unknowns.map((u) => (
                  <li key={u.row}>{t("unknown", { row: rowLabel.get(ROW[u.row]) ?? "", listings: listOf.format(u.listings.map((x) => letter(x) ?? "").filter(Boolean)) })}</li>
                ))}
              </Note>
            )}
            {n.leftOut > 0 && <p className="text-xs text-muted">{t("leftOut", { count: n.leftOut })}</p>}
          </>
        )
      )}
    </section>
  );
}

function Note({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="text-sm text-muted">
      <p className="font-medium">{title}</p>
      <ul className="list-disc ps-5">{children}</ul>
    </div>
  );
}

function NarrativeError({ error }: { error: ApiError }) {
  const t = useTranslations("listingCompare.ai");
  if (error.status === 429) return <Alert tone="warning" title={t("throttled")}>{error.retryAfterSeconds ? t("retryIn", { minutes: Math.ceil(error.retryAfterSeconds / 60) }) : null}</Alert>;
  if (error.status === 503) return <Alert tone="warning" title={error.code === "ai.stopped" ? t("paused") : t("unavailable")} />;
  return <ErrorState error={error} />;
}
