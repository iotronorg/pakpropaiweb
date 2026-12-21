"use client";

/**
 * SCR-ADM-010 Listings (FE-ADMIN-004, `admin.listings.lifecycle`): every listing in any status, newest
 * first, 20 a page; search and status in the URL. Select rows to publish (e.g. waiting for review),
 * suspend or archive them together: each listing goes through the lifecycle on its own and the result
 * says which ones couldn't move and why. Lives at `/admin/properties` (the console's existing path).
 */
import type { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { DataTable } from "@/components/ui/DataTable";
import { ConfirmDialog, Dialog, DialogContent } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { Input, Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { StatusBadge, statusTone } from "@/components/ui/StatusBadge";
import { Alert } from "@/components/ui/Surface";
import { ownMessage, toApiError } from "@/lib/api/errors";
import { formatNumber, formatRelative, type AppLocale } from "@/lib/format";
import { useSession } from "@/lib/session/use-session";
import { Pager } from "./Pager";
import { ADMIN_PAGE_SIZE } from "./orgs-api";
import {
  BULK_TARGET,
  LISTING_STATUSES,
  MAX_NOTE,
  listingFilterQuery,
  readListingFilters,
  useAdminListings,
  useBulkTransition,
  useRescoreAll,
  type BulkAction,
  type ListingFilters,
  type PropertyList,
} from "./listings-api";

const ALL = "all";

/** Listing status in words (the workspace's labels). */
export function useListingStatus() {
  const t = useTranslations("listings.status");
  return useMemo(() => (s?: string | null) => (s && t.has(s) ? t(s as "draft") : (s ?? "—").replace(/_/g, " ")), [t]);
}

export function ListingStatusBadge({ status }: { status?: string | null }) {
  const label = useListingStatus();
  return <StatusBadge tone={statusTone("listing", status ?? "draft")} label={label(status)} />;
}

export function RiskBadge({ level }: { level?: string | null }) {
  const t = useTranslations("admin.listings.risk");
  if (!level || !t.has(level)) return <span className="text-sm text-subtle">—</span>;
  return <StatusBadge tone={level === "high" ? "danger" : level === "medium" ? "warning" : "neutral"} label={t(level as "low")} />;
}

const href = (p: Pick<PropertyList, "id">) => `/admin/properties/${encodeURIComponent(p.id)}`;

export function ListingsAdminPage() {
  const t = useTranslations("admin.listings");
  const tv = useTranslations("listings.verification");
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const { data: session } = useSession();
  const timeZone = session?.timeZone ?? undefined;
  const statusLabel = useListingStatus();
  const filters = readListingFilters(search);
  const listings = useAdminListings(filters);
  const [text, setText] = useState(filters.q);
  const [bulk, setBulk] = useState<{ action: BulkAction; rows: PropertyList[]; clear: () => void } | null>(null);
  const [rescoring, setRescoring] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const rescoreAll = useRescoreAll();

  function update(next: Partial<ListingFilters>) {
    router.replace(`${pathname}${listingFilterQuery({ ...filters, page: 1, ...next })}`);
  }

  useEffect(() => {
    if (text.trim() === filters.q) return;
    const id = setTimeout(() => router.replace(`${pathname}${listingFilterQuery({ ...filters, q: text.trim(), page: 1 })}`), 350);
    return () => clearTimeout(id);
  }, [text, filters, pathname, router]);

  const columns = useMemo<ColumnDef<PropertyList>[]>(
    () => [
      {
        id: "listing",
        header: t("col.listing"),
        enableSorting: false,
        cell: ({ row }) => (
          <Link href={href(row.original)} className="block min-w-0 font-medium text-default hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
            <bdi className="block truncate">{row.original.title || t("untitled")}</bdi>
            <span className="block text-xs font-normal text-subtle" dir="ltr">
              {row.original.ref_no}
            </span>
          </Link>
        ),
      },
      { id: "status", header: t("col.status"), enableSorting: false, cell: ({ row }) => <ListingStatusBadge status={row.original.status} /> },
      {
        id: "place",
        header: t("col.place"),
        enableSorting: false,
        cell: ({ row }) => (
          <span className="text-sm text-muted">
            {row.original.country || "—"}
            {row.original.city ? <bdi> · {row.original.city}</bdi> : null}
          </span>
        ),
      },
      {
        id: "checks",
        header: t("col.checks"),
        enableSorting: false,
        cell: ({ row }) => (
          <span className="flex flex-wrap items-center gap-1">
            <RiskBadge level={row.original.risk_level as string | null} />
            {row.original.legal_status && row.original.legal_status !== "unverified" && (
              <StatusBadge
                tone={row.original.legal_status === "verified" ? "success" : row.original.legal_status === "disputed" ? "danger" : "info"}
                label={tv.has(row.original.legal_status) ? tv(row.original.legal_status as "verified") : row.original.legal_status}
              />
            )}
          </span>
        ),
      },
      {
        id: "score",
        header: t("col.score"),
        enableSorting: false,
        meta: { align: "end" },
        cell: ({ row }) => <span className="text-sm tabular-nums">{row.original.ai_score == null ? "—" : formatNumber(row.original.ai_score, { locale })}</span>,
      },
      {
        id: "created",
        header: t("col.created"),
        enableSorting: false,
        cell: ({ row }) => <span className="text-sm text-muted">{formatRelative(row.original.created_at, { locale, timeZone })}</span>,
      },
    ],
    [t, tv, locale, timeZone],
  );

  const data = listings.data;
  const pages = data ? Math.max(1, Math.ceil(data.count / ADMIN_PAGE_SIZE)) : 1;

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-default">{t("title")}</h1>
          <p className="mt-1 text-sm text-muted">{t("subtitle")}</p>
        </div>
        <Button variant="secondary" onClick={() => setRescoring(true)}>
          {t("rescoreAll.label")}
        </Button>
      </div>

      {notice && (
        <p role="status" className="rounded-card border border-default bg-surface px-4 py-3 text-sm text-default">
          {notice}
        </p>
      )}

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("search")} helper={t("searchHelp")}>
          <Input type="search" value={text} onChange={(e) => setText(e.target.value)} maxLength={100} />
        </Field>
        <Field label={t("filter.status")}>
          <Select
            value={filters.status || ALL}
            onValueChange={(v) => update({ status: v === ALL ? "" : v })}
            options={[{ value: ALL, label: t("filter.any") }, ...LISTING_STATUSES.map((s) => ({ value: s, label: statusLabel(s) }))]}
          />
        </Field>
      </div>

      {data && (
        <p className="text-sm text-muted" aria-live="polite">
          {t("count", { count: data.count, shown: formatNumber(data.count, { locale }) })}
        </p>
      )}

      <DataTable
        caption={t("caption")}
        data={data?.results ?? []}
        columns={columns}
        getRowId={(p) => p.id}
        loading={listings.isPending}
        error={listings.error}
        onRetry={() => void listings.refetch()}
        empty={<EmptyState title={filters.q || filters.status ? t("emptyFiltered") : t("empty")} />}
        selectable
        rowLabel={(p) => p.title || p.ref_no || p.id}
        bulkActions={(rows, clear) => (
          <>
            {(["publish", "suspend", "archive"] as const).map((action) => (
              <Button key={action} size="sm" variant={action === "publish" ? "primary" : "secondary"} onClick={() => setBulk({ action, rows, clear })}>
                {t(`bulk.${action}.label`)}
              </Button>
            ))}
          </>
        )}
        renderCard={(p) => (
          <Link href={href(p)} className="block space-y-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
            <bdi className="block font-medium text-default">{p.title || t("untitled")}</bdi>
            <span className="block text-xs text-subtle">
              <span dir="ltr">{p.ref_no}</span> · {p.country || "—"}
              {p.city ? <bdi> · {p.city}</bdi> : null}
            </span>
            <span className="flex flex-wrap gap-1">
              <ListingStatusBadge status={p.status} />
              {p.risk_level && <RiskBadge level={p.risk_level as string} />}
            </span>
          </Link>
        )}
      />

      {data && <Pager page={filters.page} pages={pages} onPage={(p) => update({ page: p })} />}

      <ConfirmDialog
        open={rescoring}
        onOpenChange={setRescoring}
        title={t("rescoreAll.title")}
        description={t("rescoreAll.body")}
        confirmLabel={t("rescoreAll.label")}
        onConfirm={() => rescoreAll.mutateAsync().then(() => setNotice(t("rescoreAll.done")))}
      />

      {bulk && <BulkDialog action={bulk.action} rows={bulk.rows} onClose={(done) => (done && bulk.clear(), setBulk(null))} />}
    </div>
  );
}

function BulkDialog({ action, rows, onClose }: { action: BulkAction; rows: PropertyList[]; onClose: (done: boolean) => void }) {
  const t = useTranslations("admin.listings.bulk");
  const tu = useTranslations("ui");
  const run = useBulkTransition();
  const [reason, setReason] = useState("");
  const [missing, setMissing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const result = run.data;
  const names = new Map(rows.map((r) => [r.id, r.title || r.ref_no || r.id]));
  const needsReason = action !== "publish";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (needsReason && !reason.trim()) return setMissing(true);
    setError(null);
    try {
      await run.mutateAsync({ ids: rows.map((r) => r.id), to: BULK_TARGET[action], reason: reason.trim() });
    } catch (err) {
      setError(ownMessage(err) ?? tu(`error.message.${toApiError(err).kind}`));
    }
  }

  const failed = result?.results.filter((r) => !r.ok) ?? [];
  return (
    <Dialog open onOpenChange={(open) => !open && !run.isPending && onClose(Boolean(result))}>
      <DialogContent
        size="sm"
        title={t(`${action}.title`, { count: rows.length })}
        description={t(`${action}.body`)}
        footer={
          result ? (
            <Button onClick={() => onClose(true)}>{t("done")}</Button>
          ) : (
            <>
              <Button variant="secondary" onClick={() => onClose(false)} disabled={run.isPending}>
                {t("cancel")}
              </Button>
              <Button type="submit" form="bulk-form" variant={action === "publish" ? "primary" : "danger"} loading={run.isPending}>
                {t(`${action}.label`)}
              </Button>
            </>
          )
        }
      >
        {result ? (
          <div className="space-y-3" role="status">
            <p className="text-sm text-default">{t("result", { succeeded: result.succeeded, failed: result.failed })}</p>
            {failed.length > 0 && (
              <ul className="list-disc space-y-1 ps-5 text-sm text-muted">
                {failed.map((r) => (
                  <li key={String(r.id)}>
                    <bdi>{names.get(String(r.id)) ?? String(r.id)}</bdi>: {String(r.detail ?? r.code ?? "")}
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <form id="bulk-form" onSubmit={submit} noValidate className="space-y-4">
            <Field
              label={needsReason ? t("reason") : t("reasonOptional")}
              helper={t("reasonHelp")}
              error={missing ? t("reasonRequired") : undefined}
              required={needsReason}
            >
              <Textarea value={reason} maxLength={MAX_NOTE} rows={2} onChange={(e) => (setReason(e.target.value), setMissing(false))} />
            </Field>
            {error && <Alert tone="danger" title={error} />}
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
