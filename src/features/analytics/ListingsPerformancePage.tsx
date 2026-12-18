"use client";

/**
 * FE-ANL-003 Listing performance (SCR-ORG-082, `/w/[orgId]/analytics/listings`).
 *
 * `reports/listing-performance/` for the chosen period (shared `RangeBar`): how often each listing was shown in
 * results, opened, saved and enquired about, with the rates between them. Managers and viewers see every
 * listing of the organization; agents the listings they own, list or are assigned to (the backend decides).
 * Sorted and paged by the server (`?sort=`, `?page=`, 25 a page). A listing's name opens its Insights tab,
 * which has the day-by-day chart — no per-row sparkline (one request per row).
 *
 * Report readers also get the organization's active listings by type, verification and city
 * (`reports/properties/`) — moved here from the legacy analytics pages (KI-FE-146).
 */
import type { ColumnDef } from "@tanstack/react-table";
import { Home, Lock } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { Button } from "@/components/ui/Button";
import { DataTable } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatTile } from "@/components/ui/StatTile";
import { StatusBadge, statusTone } from "@/components/ui/StatusBadge";
import { Alert, Card, CardHeader } from "@/components/ui/Surface";
import { toApiError } from "@/lib/api/errors";
import type { ListingPerformanceRow } from "@/lib/api/generated/model/listingPerformanceRow";
import { formatNumber, formatZoneName, type AppLocale } from "@/lib/format";
import { useCapabilities } from "@/lib/permissions/react";
import { AnalyticsNav } from "./AnalyticsNav";
import {
  LEGAL_STATUSES,
  LISTINGS_PAGE,
  LISTING_SORTS,
  PROPERTY_TYPES,
  ordered,
  readListingSort,
  readPage,
  type ListingSort,
  useInventory,
  useListingPerformance,
} from "./api";
import { Breakdown } from "./Chart";
import { useFigures } from "./figures";
import { RangeBar, useFormatRange, useRangeState, useSetParams } from "./RangeBar";

export function ListingsPerformancePage({ orgId }: { orgId: string }) {
  const t = useTranslations("analytics.listings");
  const caps = useCapabilities();
  const team = caps.has("reports.view_org");
  if (!team && !caps.has("reports.view_self")) {
    return (
      <div className="mx-auto max-w-4xl p-4 md:p-6">
        <EmptyState icon={<Lock />} title={t("noAccess.title")} description={t("noAccess.body")} headingLevel={1} />
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 md:p-6">
      <header className="space-y-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold text-default">
            <Home aria-hidden className="size-6 text-muted" />
            {t("title")}
          </h1>
          <p className="mt-1 text-sm text-muted">{team ? t("subtitle.team") : t("subtitle.self")}</p>
        </div>
        <AnalyticsNav orgId={orgId} />
      </header>
      <Performance orgId={orgId} />
      {team && <Inventory orgId={orgId} />}
    </div>
  );
}

function Performance({ orgId }: { orgId: string }) {
  const t = useTranslations("analytics.listings");
  const ta = useTranslations("analytics");
  const tl = useTranslations("listings");
  const search = useSearchParams();
  const setParams = useSetParams();
  const state = useRangeState();
  const formatRange = useFormatRange();
  const locale = useLocale() as AppLocale;
  const f = useFigures();
  const sort = readListingSort(search.get("sort"));
  const page = readPage(search.get("page"));
  const q = useListingPerformance(orgId, state.range, sort, page);
  const pages = q.data ? Math.max(1, Math.ceil(q.data.count / LISTINGS_PAGE)) : 1;
  // An old link past the end (fewer listings now): the first page.
  const pastEnd = !!q.data && !q.isPlaceholderData && page > 1 && q.data.listings.length === 0;
  useEffect(() => {
    if (pastEnd) setParams({ page: null });
  }, [pastEnd, setParams]);

  const tr = useTranslations("listings.insights.performance.rate");
  /** "33.3 % of times shown" / "… of opens" (the listing Insights tab's words). */
  const rate = (k: ListingSort, v: number | null) => (v == null || k === "impressions" ? null : tr(k, { pct: f.pct(v) }));
  const pctOf = (k: ListingSort, r: { view_rate_pct: number | null; save_rate_pct: number | null; enquiry_rate_pct: number | null }) =>
    k === "detail_views" ? r.view_rate_pct : k === "saves" ? r.save_rate_pct : k === "enquiries" ? r.enquiry_rate_pct : null;
  const totals = q.data?.totals;
  const columns: ColumnDef<ListingPerformanceRow>[] = [
    {
      id: "listing",
      header: t("col.listing"),
      enableSorting: false,
      cell: ({ row: { original: r } }) => <ListingName orgId={orgId} row={r} />,
    },
    {
      id: "status",
      header: t("col.status"),
      enableSorting: false,
      cell: ({ row: { original: r } }) => <StatusBadge tone={statusTone("listing", r.status)} label={tl.has(`status.${r.status}`) ? tl(`status.${r.status}`) : r.status.replace(/_/g, " ")} />,
    },
    ...LISTING_SORTS.map(
      (k): ColumnDef<ListingPerformanceRow> => ({
        id: k,
        header: t(`figure.${k}`),
        enableSorting: false,
        meta: { align: "end" },
        cell: ({ row: { original: r } }) => {
          const pct = rate(k, pctOf(k, r));
          return (
            <span className={k === sort ? "font-semibold" : undefined}>
              {formatNumber(r[k], { locale })}
              {pct && <span className="block text-xs font-normal text-muted">{pct}</span>}
            </span>
          );
        },
      }),
    ),
  ];

  return (
    <section aria-labelledby="listings-perf" className="space-y-4">
      <h2 id="listings-perf" className="sr-only">{t("perfTitle")}</h2>
      <RangeBar key={`${state.preset}-${state.range.from}-${state.range.to}`} state={state} compareLabel={false} />
      {q.data && (
        <p className="text-sm text-muted" aria-live="polite">
          {ta("period", { range: formatRange({ from: q.data.from, to: q.data.to }), zone: formatZoneName(q.data.timezone, locale) })}
        </p>
      )}
      {q.isError ? (
        toApiError(q.error).status === 400 ? (
          <Alert tone="warning" title={ta("badPeriod")} />
        ) : (
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        )
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {LISTING_SORTS.map((k) => (
              <StatTile
                key={k}
                label={t(`figure.${k}`)}
                loading={!totals}
                value={totals ? f.n(totals[k]) : ""}
                hint={totals ? (rate(k, pctOf(k, totals)) ?? t(`about.${k}`)) : undefined}
              />
            ))}
          </div>
          <Card>
            <CardHeader
              title={t("table.title")}
              description={q.data ? t("table.count", { count: q.data.count, shown: f.n(q.data.count) }) : t("table.help")}
              level={2}
              actions={
                <Field label={t("sort")} className="w-52">
                  <Select
                    value={sort}
                    onValueChange={(v) => setParams({ sort: v === "impressions" ? null : v, page: null })}
                    options={LISTING_SORTS.map((k) => ({ value: k, label: t(`sortBy.${k}`) }))}
                  />
                </Field>
              }
            />
            <DataTable
              data={q.data?.listings ?? []}
              columns={columns}
              getRowId={(r) => r.listing_id}
              caption={t("table.title")}
              loading={q.isPending}
              density="compact"
              empty={<p className="p-4 text-sm text-muted">{t("table.empty")}</p>}
              className="rounded-none border-0"
              renderCard={(r) => (
                <div className="space-y-1 p-3 text-sm">
                  <ListingName orgId={orgId} row={r} />
                  <p className="text-muted">
                    {t("card", { impressions: f.n(r.impressions), opened: f.n(r.detail_views), saves: f.n(r.saves), enquiries: f.n(r.enquiries) })}
                  </p>
                </div>
              )}
            />
            {pages > 1 && (
              <nav aria-label={t("pager.label")} className="flex items-center justify-between gap-3 border-t border-default px-4 py-3">
                <p className="text-sm text-muted">{t("pager.summary", { page: f.n(page), pages: f.n(pages) })}</p>
                <div className="flex gap-2">
                  <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setParams({ page: page - 1 > 1 ? String(page - 1) : null })}>
                    {t("pager.previous")}
                  </Button>
                  <Button variant="secondary" size="sm" disabled={page >= pages} onClick={() => setParams({ page: String(page + 1) })}>
                    {t("pager.next")}
                  </Button>
                </div>
              </nav>
            )}
          </Card>
        </>
      )}
    </section>
  );
}

function ListingName({ orgId, row }: { orgId: string; row: ListingPerformanceRow }) {
  const t = useTranslations("analytics.listings");
  return (
    <span className="block min-w-0">
      <Link
        href={`/w/${orgId}/listings/${row.listing_id}?tab=insights`}
        className="font-medium text-brand-fg underline-offset-2 hover:underline"
        aria-label={t("open", { title: row.title || row.ref_no })}
      >
        <bdi>{row.title || row.ref_no}</bdi>
      </Link>
      {row.ref_no && <span className="block text-xs text-muted" dir="ltr">{row.ref_no}</span>}
    </span>
  );
}

function Inventory({ orgId }: { orgId: string }) {
  const t = useTranslations("analytics.listings.inventory");
  const tCat = useTranslations("listings.category");
  const tVer = useTranslations("listings.verification");
  const f = useFigures();
  const q = useInventory(orgId, true);
  const label = (tr: typeof tCat, key: string) => (!key ? t("unset") : tr.has(key) ? tr(key) : key.replace(/_/g, " "));
  return (
    <section aria-labelledby="inventory-heading" className="space-y-3">
      <div>
        <h2 id="inventory-heading" className="text-lg font-semibold text-default">{t("title")}</h2>
        <p className="text-sm text-muted">{t("help")}</p>
      </div>
      {q.isPending ? (
        <Skeleton className="h-40 w-full" />
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <StatTile label={t("total")} value={f.n(q.data.total)} />
            <StatTile label={t("verified")} value={f.n((q.data.by_legal_status as Record<string, number>).verified ?? 0)} />
            <StatTile label={t("installments")} value={f.n(q.data.installment_available)} />
          </div>
          <div className="grid gap-3 lg:grid-cols-3">
            <Card className="min-w-0 p-4">
              <Breakdown caption={t("byType")} rows={ordered(q.data.by_type as Record<string, number>, PROPERTY_TYPES).map((r) => ({ ...r, label: label(tCat, r.key) }))} empty={t("none")} />
            </Card>
            <Card className="min-w-0 p-4">
              <Breakdown caption={t("byLegal")} rows={ordered(q.data.by_legal_status as Record<string, number>, LEGAL_STATUSES).map((r) => ({ ...r, label: label(tVer, r.key) }))} empty={t("none")} />
            </Card>
            <Card className="min-w-0 p-4">
              <Breakdown
                caption={t("byCity")}
                rows={ordered(q.data.by_city as Record<string, number>, [])
                  .sort((a, b) => b.count - a.count)
                  .slice(0, 8)
                  .map((r) => ({ ...r, label: r.key || t("unset") }))}
                empty={t("none")}
              />
            </Card>
          </div>
        </>
      )}
    </section>
  );
}
