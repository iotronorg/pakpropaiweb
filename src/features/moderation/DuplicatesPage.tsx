"use client";

/** SCR-MOD-005 Duplicate clusters (list): largest first; filters status and evidence in the URL. */
import type { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";
import { DataTable } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { Select } from "@/components/ui/Select";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatNumber, formatRelative, type AppLocale } from "@/lib/format";
import { useSession } from "@/lib/session/use-session";
import { CLUSTER_STATUSES, EVIDENCE, useClusters, type Cluster, type ClusterFilters } from "./api-global";
import { GlobalOnly } from "./GlobalOnly";
import { Pager, readPage } from "./Pager";

const ALL = "all";

export function readClusterFilters(search: URLSearchParams): ClusterFilters {
  const status = search.get("status") ?? "auto";
  const evidence = search.get("evidence") ?? "";
  return {
    status: status === ALL ? "" : (CLUSTER_STATUSES as readonly string[]).includes(status) ? status : "auto",
    evidence: (EVIDENCE as readonly string[]).includes(evidence) ? evidence : "",
    page: readPage(search),
  };
}

export function DuplicatesPage() {
  return (
    <GlobalOnly>
      <Duplicates />
    </GlobalOnly>
  );
}

function Duplicates() {
  const timeZone = useSession().data?.timeZone ?? undefined;
  const t = useTranslations("moderation");
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const filters = readClusterFilters(search);
  const clusters = useClusters(filters);

  function update(next: Partial<ClusterFilters>) {
    const f = { ...filters, page: 1, ...next };
    const q = new URLSearchParams();
    if (f.status !== "auto") q.set("status", f.status || ALL);
    if (f.evidence) q.set("evidence", f.evidence);
    if (f.page > 1) q.set("page", String(f.page));
    const s = q.toString();
    router.replace(s ? `${pathname}?${s}` : pathname);
  }

  const columns = useMemo<ColumnDef<Cluster>[]>(
    () => [
      {
        id: "listings",
        header: t("dup.col.listings"),
        enableSorting: false,
        cell: ({ row }) => <ClusterLink cluster={row.original} />,
      },
      { id: "count", header: t("dup.col.count"), enableSorting: false, cell: ({ row }) => formatNumber(row.original.listings.length, { locale }) },
      { id: "evidence", header: t("dup.col.evidence"), enableSorting: false, cell: ({ row }) => <Evidence cluster={row.original} /> },
      {
        id: "listers",
        header: t("dup.col.listers"),
        enableSorting: false,
        cell: ({ row }) => <Listers cluster={row.original} />,
      },
      { id: "status", header: t("dup.col.status"), enableSorting: false, cell: ({ row }) => t(`dup.status.${row.original.status}`) },
      { id: "updated", header: t("dup.col.updated"), enableSorting: false, cell: ({ row }) => formatRelative(row.original.updated_at, { locale, timeZone }) },
    ],
    [t, locale, timeZone],
  );

  const page = clusters.data;
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-default">{t("dup.title")}</h1>
        <p className="mt-1 text-sm text-muted">{t("dup.subtitle")}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("dup.filter.status")}>
          <Select
            value={filters.status || ALL}
            onValueChange={(v) => update({ status: v === ALL ? "" : v })}
            options={[{ value: ALL, label: t("dup.filter.allStatuses") }, ...CLUSTER_STATUSES.map((s) => ({ value: s, label: t(`dup.status.${s}`) }))]}
          />
        </Field>
        <Field label={t("dup.filter.evidence")}>
          <Select
            value={filters.evidence || ALL}
            onValueChange={(v) => update({ evidence: v === ALL ? "" : v })}
            options={[{ value: ALL, label: t("dup.filter.anyEvidence") }, ...EVIDENCE.map((e) => ({ value: e, label: t(`dup.evidence.${e}`) }))]}
          />
        </Field>
      </div>
      <DataTable
        caption={t("dup.caption")}
        data={page?.items ?? []}
        columns={columns}
        getRowId={(r) => r.id}
        loading={clusters.isPending}
        error={clusters.error}
        onRetry={() => void clusters.refetch()}
        empty={<EmptyState title={t("dup.empty")} />}
        renderCard={(c) => (
          <div className="space-y-2">
            <ClusterLink cluster={c} />
            <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
              <span>{t("dup.listingCount", { count: c.listings.length })}</span>
              <Evidence cluster={c} />
              <Listers cluster={c} />
            </div>
          </div>
        )}
      />
      {page && <Pager page={filters.page} total={page.total ?? 0} hasMore={page.hasMore} onPage={(p) => update({ page: p })} />}
    </div>
  );
}

function ClusterLink({ cluster }: { cluster: Cluster }) {
  const t = useTranslations("moderation");
  const first = cluster.listings.find((l) => l.canonical) ?? cluster.listings[0];
  return (
    <Link
      href={`/moderation/duplicates/${encodeURIComponent(cluster.id)}`}
      className="block min-w-0 font-medium text-default hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      <bdi className="block truncate">{first?.title || t("items.untitled")}</bdi>
      <span className="block text-xs font-normal text-subtle">
        <bdi>{[first?.location, first?.city].filter(Boolean).join(", ")}</bdi>
      </span>
    </Link>
  );
}

export function Evidence({ cluster }: { cluster: Cluster }) {
  const t = useTranslations("moderation");
  const image = cluster.evidence?.image ?? 0;
  const fingerprint = cluster.evidence?.fingerprint ?? 0;
  return (
    <span className="flex flex-wrap gap-1">
      {image > 0 && <StatusBadge tone="warning" label={t("dup.evidenceCount.image", { count: image })} />}
      {fingerprint > 0 && <StatusBadge tone="info" label={t("dup.evidenceCount.fingerprint", { count: fingerprint })} />}
    </span>
  );
}

function Listers({ cluster }: { cluster: Cluster }) {
  const t = useTranslations("moderation");
  return cluster.distinct_listers > 1 ? (
    <StatusBadge tone="danger" label={t("dup.listers", { count: cluster.distinct_listers })} />
  ) : (
    <span className="text-sm text-muted">{t("dup.sameLister")}</span>
  );
}
