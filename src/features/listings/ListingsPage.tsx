"use client";

/**
 * SCR-ORG-060 Listings (FE-PROP-002) — the organization's inventory.
 *
 * Status tabs, search and filters live in the URL (shareable, back button
 * works). Sorting and paging are server-side (`properties/` ordering + page).
 * Table on desktop, cards below `md`, optional photo grid.
 *
 * Scope note (FBG-049): the backend scopes `properties/` by the legacy
 * account type, not by X-Organization-ID; capabilities hide this screen for
 * accounts it would show the wrong inventory to.
 *
 * Not here yet (their screens don't exist; no dead links): "New listing"
 * (SCR-ORG-061), listing detail (SCR-ORG-062), bulk status (P2, FBG-024).
 */
import type { ColumnDef, SortingState } from "@tanstack/react-table";
import {
  Building2,
  ImageOff,
  LayoutGrid,
  Lock,
  Plus,
  Rows3,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { DataTable } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/Popover";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatusBadge, statusTone } from "@/components/ui/StatusBadge";
import { Card, IconButton } from "@/components/ui/Surface";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import {
  formatDate,
  formatNumber,
  type AppLocale,
} from "@/lib/format";
import { listingPrice, listingSize } from "@/lib/listings";
import { useSession } from "@/lib/session/use-session";
import { useCan, useCapabilities } from "@/lib/permissions/react";
import { cn } from "@/lib/utils";
import { LISTINGS_PAGE_SIZE, useListings, type ListingRow } from "./api";
import {
  activeFilterCount,
  invalidPriceRange,
  LISTING_TABS,
  listingQueryToSearch,
  parseListingQuery,
  PURPOSES,
  SORTABLE,
  VERIFICATION,
  type ListingQuery,
  type SortField,
} from "./query";

const CATEGORIES = [
  "residential",
  "commercial",
  "industrial",
  "land",
  "hospitality",
] as const;
const ANY = "__any";

/** Listings screens need a listings capability (FBG-049 removes them where the API would show another org's data). */
export function useListingsAllowed(): boolean {
  const caps = useCapabilities();
  return caps.has("listings.view_org") || caps.has("listings.manage_own");
}

export function ListingsNoAccess() {
  const t = useTranslations("listings");
  return (
    <div className="mx-auto max-w-5xl p-4 md:p-6">
      <EmptyState icon={<Lock />} title={t("noAccess.title")} description={t("noAccess.body")} headingLevel={1} />
    </div>
  );
}

export function ListingsPage({ orgId }: { orgId: string }) {
  const allowed = useListingsAllowed();
  const t = useTranslations("listings");
  if (!allowed) {
    return (
      <div className="mx-auto max-w-5xl p-4 md:p-6">
        <EmptyState
          icon={<Lock />}
          title={t("noAccess.title")}
          description={t("noAccess.body")}
          headingLevel={1}
        />
      </div>
    );
  }
  return <ListingsScreen orgId={orgId} />;
}

function ListingsScreen({ orgId }: { orgId: string }) {
  const t = useTranslations("listings");
  const locale = useLocale() as AppLocale;
  const timeZone = useSession().data?.timeZone ?? undefined;
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = useMemo(
    () => parseListingQuery(new URLSearchParams(searchParams.toString())),
    [searchParams],
  );
  // Backend: owners/org admins see every status; others see live listings plus the ones they manage.
  const orgWide = useCan("listings.manage_org");
  const canCreate = useCan("listings.manage_own");
  const canFind = useCan("listings.view_org");

  // Any change except paging returns to page 1.
  const update = useCallback(
    (patch: Partial<ListingQuery>) => {
      const next = {
        ...query,
        ...patch,
        ...("page" in patch ? {} : { page: 1 }),
      };
      const qs = listingQueryToSearch(next);
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [query, router, pathname],
  );

  const listings = useListings(orgId, query, true);
  const rows = listings.data?.items ?? [];
  const total = listings.data?.total ?? rows.length;
  const pages = Math.max(1, Math.ceil(total / LISTINGS_PAGE_SIZE));
  const filters = activeFilterCount(query);
  const priceError = invalidPriceRange(query);

  const hrefOf = useCallback((id: string) => `/w/${orgId}/listings/${encodeURIComponent(id)}`, [orgId]);
  const columns = useMemo(() => listingColumns(t, locale, timeZone, hrefOf), [t, locale, timeZone, hrefOf]);
  const sorting: SortingState = [
    { id: query.sort.field, desc: query.sort.desc },
  ];

  const clearFilters = () =>
    update({
      search: "",
      purpose: null,
      category: null,
      city: "",
      minPrice: null,
      maxPrice: null,
      minBedrooms: null,
      verification: null,
    });

  const empty =
    filters > 0 ? (
      <EmptyState
        icon={<Search />}
        title={t("empty.filteredTitle")}
        description={t("empty.filteredBody")}
        action={
          <Button variant="secondary" onClick={clearFilters}>
            {t("filters.clear")}
          </Button>
        }
      />
    ) : (
      <EmptyState
        icon={<Building2 />}
        title={t(`empty.tab.${query.tab}`)}
        description={t("empty.body")}
      />
    );

  return (
    <div className="mx-auto max-w-7xl space-y-4 p-4 md:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-default">{t("title")}</h1>
          <p className="mt-1 text-sm text-muted">
            {orgWide ? t("subtitleOrg") : t("subtitleOwn")}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canFind && (
            <Link href={`/w/${orgId}/listings/search`} className={buttonClasses("secondary")}>
              <Search aria-hidden className="size-4" />
              {t("find")}
            </Link>
          )}
          {canCreate && (
            <Link href={`/w/${orgId}/listings/new`} className={buttonClasses("primary")}>
              <Plus aria-hidden className="size-4" />
              {t("new")}
            </Link>
          )}
        </div>
      </header>

      <Tabs
        value={query.tab}
        onValueChange={(v) => update({ tab: v as ListingQuery["tab"] })}
      >
        <div className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
          <TabsList aria-label={t("tabsLabel")}>
            {LISTING_TABS.map((tab) => (
              <TabsTrigger key={tab} value={tab}>
                {t(`tabs.${tab}`)}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        <FilterBar
          query={query}
          update={update}
          onClear={clearFilters}
          filterCount={filters}
          priceError={priceError}
        />

        {/* The tab panel holds the results, so each tab's aria-controls points at a real region. */}
        <TabsContent
          value={query.tab}
          className="mt-4 space-y-4"
        >
          {priceError ? (
            <ErrorState
              error={new Error(t("filters.priceRangeError"))}
              title={t("filters.priceRangeError")}
            />
          ) : query.view === "grid" ? (
            <ListingGrid
              rows={rows}
              loading={listings.isPending}
              error={listings.error}
              onRetry={() => listings.refetch()}
              empty={empty}
              locale={locale}
              hrefOf={hrefOf}
            />
          ) : (
            <DataTable
              caption={t("tableCaption")}
              data={rows}
              columns={columns}
              getRowId={(r) => r.id}
              loading={listings.isPending}
              error={listings.error}
              onRetry={() => listings.refetch()}
              empty={empty}
              sorting={sorting}
              onSortingChange={(updater) => {
                const next =
                  typeof updater === "function" ? updater(sorting) : updater;
                const first = next[0];
                update({
                  sort:
                    first && (SORTABLE as readonly string[]).includes(first.id)
                      ? { field: first.id as SortField, desc: first.desc }
                      : { field: "created_at", desc: true },
                });
              }}
              renderCard={(r) => <ListingCardBody row={r} locale={locale} href={hrefOf(r.id)} />}
              labels={{ columns: t("columns") }}
              className={cn(
                listings.isFetching &&
                  !listings.isPending &&
                  "opacity-70 transition-opacity",
              )}
            />
          )}

          {!priceError && !listings.error && total > LISTINGS_PAGE_SIZE && (
            <nav
              aria-label={t("pager.label")}
              className="flex items-center justify-between gap-3"
            >
              <p className="text-sm text-muted">
                {t("pager.summary", {
                  from: formatNumber(
                    (query.page - 1) * LISTINGS_PAGE_SIZE + 1,
                    { locale },
                  ),
                  to: formatNumber(
                    Math.min(query.page * LISTINGS_PAGE_SIZE, total),
                    { locale },
                  ),
                  total: formatNumber(total, { locale }),
                })}
              </p>
              <div className="flex gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={query.page <= 1}
                  onClick={() => update({ page: query.page - 1 })}
                >
                  {t("pager.previous")}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={query.page >= pages}
                  onClick={() => update({ page: query.page + 1 })}
                >
                  {t("pager.next")}
                </Button>
              </div>
            </nav>
          )}
        </TabsContent>
      </Tabs>
    </div>
  );
}

/* ── Filters ──────────────────────────────────────────────────────────────── */

function FilterBar({
  query,
  update,
  onClear,
  filterCount,
  priceError,
}: {
  query: ListingQuery;
  update: (patch: Partial<ListingQuery>) => void;
  onClear: () => void;
  filterCount: number;
  priceError: boolean;
}) {
  const t = useTranslations("listings");
  const [search, setSearch] = useState(query.search);
  // URL → box when it changes elsewhere (clear, back button).
  const [seen, setSeen] = useState(query.search);
  if (seen !== query.search) {
    setSeen(query.search);
    setSearch(query.search);
  }
  // Box → URL after typing pauses.
  useEffect(() => {
    if (search === query.search) return;
    const id = setTimeout(() => update({ search }), 350);
    return () => clearTimeout(id);
  }, [search, query.search, update]);

  const moreCount = [
    query.city,
    query.minPrice,
    query.maxPrice,
    query.minBedrooms,
    query.verification,
  ].filter((v) => v != null && v !== "").length;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Input
        type="search"
        aria-label={t("filters.search")}
        placeholder={t("filters.searchPlaceholder")}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") update({ search });
        }}
        startAdornment={<Search aria-hidden className="size-4" />}
        className="w-full sm:w-72"
      />
      <Select
        aria-label={t("filters.purpose")}
        value={query.purpose ?? ANY}
        onValueChange={(v) =>
          update({ purpose: v === ANY ? null : (v as ListingQuery["purpose"]) })
        }
        options={[
          { value: ANY, label: t("filters.anyPurpose") },
          ...PURPOSES.map((p) => ({ value: p, label: t(`purpose.${p}`) })),
        ]}
        className="w-[calc(50%-4px)] sm:w-44"
      />
      <Select
        aria-label={t("filters.category")}
        value={query.category ?? ANY}
        onValueChange={(v) =>
          update({
            category: v === ANY ? null : (v as ListingQuery["category"]),
          })
        }
        options={[
          { value: ANY, label: t("filters.anyCategory") },
          ...CATEGORIES.map((c) => ({ value: c, label: t(`category.${c}`) })),
        ]}
        className="w-[calc(50%-4px)] sm:w-44"
      />
      <MoreFilters
        query={query}
        update={update}
        count={moreCount}
        priceError={priceError}
      />
      {filterCount > 0 && (
        <Button variant="ghost" size="sm" onClick={onClear}>
          <X aria-hidden className="size-4" />
          {t("filters.clear")}
        </Button>
      )}
      <div
        className="ms-auto flex items-center gap-1"
        role="group"
        aria-label={t("view.label")}
      >
        <IconButton
          aria-label={t("view.table")}
          aria-pressed={query.view === "table"}
          variant={query.view === "table" ? "outline" : "ghost"}
          onClick={() => update({ view: "table" })}
        >
          <Rows3 />
        </IconButton>
        <IconButton
          aria-label={t("view.grid")}
          aria-pressed={query.view === "grid"}
          variant={query.view === "grid" ? "outline" : "ghost"}
          onClick={() => update({ view: "grid" })}
        >
          <LayoutGrid />
        </IconButton>
      </div>
    </div>
  );
}

function MoreFilters({
  query,
  update,
  count,
  priceError,
}: {
  query: ListingQuery;
  update: (p: Partial<ListingQuery>) => void;
  count: number;
  priceError: boolean;
}) {
  const t = useTranslations("listings");
  const [draft, setDraft] = useState({ city: "", min: "", max: "", beds: "", verification: ANY as string });
  const toNum = (s: string) =>
    s.trim() === "" || !/^\d+$/.test(s.trim()) ? null : Number(s.trim());
  const draftInvalid =
    toNum(draft.min) != null &&
    toNum(draft.max) != null &&
    toNum(draft.min)! > toNum(draft.max)!;

  return (
    <Popover
      onOpenChange={(open) => {
        if (open)
          setDraft({
            city: query.city,
            min: query.minPrice?.toString() ?? "",
            max: query.maxPrice?.toString() ?? "",
            beds: query.minBedrooms?.toString() ?? "",
            verification: query.verification ?? ANY,
          });
      }}
    >
      <PopoverTrigger asChild>
        <Button
          variant="secondary"
          className={cn(priceError && "border-[var(--ds-danger-solid)]")}
        >
          <SlidersHorizontal aria-hidden className="size-4" />
          {count > 0 ? t("filters.moreCount", { count }) : t("filters.more")}
        </Button>
      </PopoverTrigger>
      <PopoverContent aria-label={t("filters.more")} className="w-80">
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (draftInvalid) return;
            update({
              city: draft.city.trim(),
              minPrice: toNum(draft.min),
              maxPrice: toNum(draft.max),
              minBedrooms: toNum(draft.beds),
              verification: draft.verification === ANY ? null : (draft.verification as ListingQuery["verification"]),
            });
          }}
        >
          <Field label={t("filters.city")}>
            <Input
              value={draft.city}
              onChange={(e) => setDraft({ ...draft, city: e.target.value })}
              placeholder={t("filters.cityPlaceholder")}
            />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field
              label={t("filters.minPrice")}
              error={draftInvalid ? t("filters.priceRangeError") : undefined}
            >
              <Input
                inputMode="numeric"
                value={draft.min}
                onChange={(e) => setDraft({ ...draft, min: e.target.value })}
              />
            </Field>
            <Field label={t("filters.maxPrice")}>
              <Input
                inputMode="numeric"
                value={draft.max}
                onChange={(e) => setDraft({ ...draft, max: e.target.value })}
              />
            </Field>
          </div>
          <Field label={t("filters.minBedrooms")}>
            <Input
              inputMode="numeric"
              value={draft.beds}
              onChange={(e) => setDraft({ ...draft, beds: e.target.value })}
            />
          </Field>
          <Field label={t("filters.verification")}>
            <Select
              value={draft.verification}
              onValueChange={(v) => setDraft({ ...draft, verification: v })}
              options={[
                { value: ANY, label: t("filters.anyVerification") },
                ...VERIFICATION.map((v) => ({ value: v, label: t(`verification.${v}`) })),
              ]}
            />
          </Field>
          <div className="flex justify-end">
            <Button type="submit" size="sm" disabled={draftInvalid}>
              {t("filters.apply")}
            </Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  );
}

/* ── Rows, cards, grid ────────────────────────────────────────────────────── */

type T = ReturnType<typeof useTranslations<"listings">>;

function priceText(r: ListingRow, t: T, locale: AppLocale): string {
  if (r.price_on_request) return t("priceOnRequest");
  return listingPrice(r, { locale }) ?? "—";
}

function StatusCell({ status }: { status: string }) {
  const t = useTranslations("listings");
  return (
    <StatusBadge
      tone={statusTone("listing", status)}
      label={
        t.has(`status.${status}`)
          ? t(`status.${status}`)
          : status.replace(/_/g, " ")
      }
    />
  );
}

function categoryText(r: ListingRow, t: T): string {
  if (!r.category) return "—";
  return t.has(`category.${r.category}`)
    ? t(`category.${r.category}`)
    : r.category;
}

/** Sortable columns need an accessor (TanStack); sorting itself is done by the server. */
function listingColumns(t: T, locale: AppLocale, timeZone: string | undefined, hrefOf: (id: string) => string): ColumnDef<ListingRow>[] {
  return [
    {
      id: "title",
      header: t("col.listing"),
      enableSorting: false,
      enableHiding: false,
      meta: { label: t("col.listing") },
      cell: ({ row: { original: r } }) => (
        <div className="min-w-[14rem]">
          <Link href={hrefOf(r.id)} className="block font-medium text-default hover:underline focus-visible:outline-2 focus-visible:outline-focus"><bdi>{r.title}</bdi></Link>
          <span className="block text-xs text-muted">
            <bdi>{[r.location, r.city].filter(Boolean).join(", ")}</bdi> ·{" "}
            <span dir="ltr">{r.ref_no}</span>
          </span>
        </div>
      ),
    },
    {
      id: "status",
      header: t("col.status"),
      enableSorting: false,
      meta: { label: t("col.status") },
      cell: ({ row }) => <StatusCell status={row.original.status} />,
    },
    {
      id: "type",
      header: t("col.type"),
      enableSorting: false,
      meta: { label: t("col.type") },
      cell: ({ row: { original: r } }) => (
        <span className="whitespace-nowrap">
          {categoryText(r, t)}
          {r.purpose && (
            <span className="block text-xs text-muted">
              {t(`purpose.${r.purpose}`)}
            </span>
          )}
        </span>
      ),
    },
    {
      id: "size",
      header: t("col.size"),
      enableSorting: false,
      meta: { label: t("col.size"), align: "end" },
      cell: ({ row }) => (
        <bdi className="whitespace-nowrap">
          {listingSize(row.original, { locale })}
        </bdi>
      ),
    },
    {
      id: "price",
      accessorKey: "price",
      header: t("col.price"),
      meta: { label: t("col.price"), align: "end" },
      cell: ({ row }) => (
        <bdi className="whitespace-nowrap">
          {priceText(row.original, t, locale)}
        </bdi>
      ),
    },
    {
      id: "ai_score",
      accessorKey: "ai_score",
      header: t("col.score"),
      meta: { label: t("col.score"), align: "end" },
      cell: ({ row }) =>
        row.original.ai_score == null ? (
          <span className="text-subtle">—</span>
        ) : (
          formatNumber(row.original.ai_score, { locale })
        ),
    },
    {
      id: "created_at",
      accessorKey: "created_at",
      header: t("col.added"),
      meta: { label: t("col.added"), align: "end" },
      cell: ({ row }) => (
        <span className="whitespace-nowrap">
          {formatDate(row.original.created_at, { locale, timeZone })}
        </span>
      ),
    },
  ];
}

function ListingCardBody({
  row: r,
  locale,
  href,
  stretch = false,
}: {
  row: ListingRow;
  locale: AppLocale;
  href: string;
  /** Make the whole (relative) card clickable through the title link. */
  stretch?: boolean;
}) {
  const t = useTranslations("listings");
  return (
    <div className="space-y-1">
      <div className="flex items-start justify-between gap-2">
        <Link href={href} className={cn("font-medium text-default hover:underline focus-visible:outline-2 focus-visible:outline-focus", stretch && "after:absolute after:inset-0")}><bdi>{r.title}</bdi></Link>
        <StatusCell status={r.status} />
      </div>
      <p className="text-sm text-muted">
        <bdi>{[r.location, r.city].filter(Boolean).join(", ")}</bdi>
      </p>
      <p className="text-sm text-default">
        <bdi className="font-medium">{priceText(r, t, locale)}</bdi>
        <span className="text-muted">
          {" "}
          · <bdi>{listingSize(r, { locale })}</bdi> · {categoryText(r, t)}
        </span>
      </p>
    </div>
  );
}

function ListingGrid({
  rows,
  loading,
  error,
  onRetry,
  empty,
  locale,
  hrefOf,
}: {
  rows: ListingRow[];
  loading: boolean;
  error: unknown;
  onRetry: () => void;
  empty: React.ReactNode;
  locale: AppLocale;
  hrefOf: (id: string) => string;
}) {
  const t = useTranslations("listings");
  if (error)
    return (
      <Card>
        <ErrorState error={error} onRetry={onRetry} />
      </Card>
    );
  if (loading) {
    return (
      <div
        aria-busy
        className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
      >
        {Array.from({ length: 8 }, (_, i) => (
          <Skeleton key={i} className="h-64 rounded-card" />
        ))}
      </div>
    );
  }
  if (rows.length === 0) return <Card>{empty}</Card>;
  return (
    <ul
      aria-label={t("tableCaption")}
      className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4"
    >
      {rows.map((r) => (
        <li key={r.id}>
          <Card className="relative overflow-hidden p-0">
            <div className="flex aspect-[4/3] items-center justify-center bg-muted text-subtle">
              {r.primary_image ? (
                // eslint-disable-next-line @next/next/no-img-element -- photo hosts vary (media host, object storage)
                <img
                  src={r.primary_image}
                  alt=""
                  loading="lazy"
                  className="size-full object-cover"
                />
              ) : (
                <ImageOff aria-hidden className="size-6" />
              )}
            </div>
            <div className="p-3">
              <ListingCardBody row={r} locale={locale} href={hrefOf(r.id)} stretch />
            </div>
          </Card>
        </li>
      ))}
    </ul>
  );
}
