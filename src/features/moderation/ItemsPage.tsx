"use client";

/**
 * SCR-MOD-002 Items (and SCR-MOD-004 Appeals = `reason=appeal`): the queue in the backend's order
 * (priority, then deadline). Filters and page live in the URL; rows open the review page, which keeps
 * the filters for "Next".
 */
import type { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo } from "react";
import { DataTable } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { Select } from "@/components/ui/Select";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatRelative, type AppLocale } from "@/lib/format";
import { FALLBACK_MARKETS } from "@/lib/market/fallback";
import { moderationScope } from "@/lib/permissions/capabilities";
import { useSession } from "@/lib/session/use-session";
import { cn } from "@/lib/utils";
import { REASONS, STATUSES, startOver, useModerationItems, type ItemFilters, type ModerationItem } from "./api";

import { Pager, readPage } from "./Pager";

const ALL = "all";
/** Backend `moderation.services.HIGH`: suspected fraud or several reporters. 1 only means "has a flag or is an appeal". */
const HIGH = 2;

export function readFilters(search: URLSearchParams): ItemFilters {
  const status = search.get("status") ?? "open";
  const reason = search.get("reason") ?? "";
  const market = (search.get("market") ?? "").toUpperCase().slice(0, 2);
  const page = readPage(search);
  return {
    status: (STATUSES as readonly string[]).includes(status) ? status : "open",
    reason: (REASONS as readonly string[]).includes(reason) ? reason : "",
    market: /^[A-Z]{2}$/.test(market) ? market : "",
    page,
    overdue: status === "open" && search.get("overdue") === "1",
  };
}

/** Query string for the review page link, so "Next" stays in the same queue. */
export function queueQuery(f: Pick<ItemFilters, "reason" | "market" | "overdue">): string {
  const q = new URLSearchParams();
  if (f.reason) q.set("reason", f.reason);
  if (f.market) q.set("market", f.market);
  if (f.overdue) q.set("overdue", "1");
  const s = q.toString();
  return s ? `?${s}` : "";
}

export function ItemsPage() {
  const t = useTranslations("moderation");
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const { data: session } = useSession();
  const filters = readFilters(search);
  const items = useModerationItems(filters);
  useEffect(startOver, []);
  const scope = session ? moderationScope(session) : [];
  const markets = scope === "*" ? (Object.keys(FALLBACK_MARKETS) as string[]) : scope;

  function update(next: Partial<ItemFilters>) {
    const f = { ...filters, page: 1, ...next };
    const q = new URLSearchParams();
    if (f.status !== "open") q.set("status", f.status);
    if (f.reason) q.set("reason", f.reason);
    if (f.market) q.set("market", f.market);
    if (f.overdue && f.status === "open") q.set("overdue", "1");
    if (f.page > 1) q.set("page", String(f.page));
    const s = q.toString();
    router.replace(s ? `${pathname}?${s}` : pathname);
  }

  const back = queueQuery(filters);
  const columns = useMemo<ColumnDef<ModerationItem>[]>(
    () => [
      {
        id: "listing",
        header: t("items.col.listing"),
        enableSorting: false,
        cell: ({ row }) => (
          <Link
            href={`/moderation/items/${encodeURIComponent(row.original.id)}${back}`}
            className="block min-w-0 font-medium text-default hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            <bdi className="block truncate">{row.original.title || t("items.untitled")}</bdi>
            <span className="block text-xs font-normal text-subtle">{row.original.ref_no}</span>
          </Link>
        ),
      },
      { id: "reason", header: t("items.col.reason"), enableSorting: false, cell: ({ row }) => t(`reason.${row.original.reason}`) },
      { id: "market", header: t("items.col.market"), enableSorting: false, cell: ({ row }) => row.original.market ?? "—" },
      {
        id: "signals",
        header: t("items.col.signals"),
        enableSorting: false,
        cell: ({ row }) => <Signals item={row.original} />,
      },
      {
        id: "due",
        header: t("items.col.due"),
        enableSorting: false,
        cell: ({ row }) => <Due item={row.original} locale={locale} />,
      },
      ...(filters.status === "open"
        ? []
        : [{ id: "status", header: t("items.col.status"), enableSorting: false, cell: ({ row }: { row: { original: ModerationItem } }) => t(`status.${row.original.status}`) }]),
    ],
    [t, locale, back, filters.status],
  );

  const page = items.data;
  const total = page?.total ?? 0;
  const appeals = filters.reason === "appeal";

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-default">{appeals ? t("appeals.title") : t("items.title")}</h1>
        <p className="mt-1 text-sm text-muted">{appeals ? t("appeals.subtitle") : t("items.subtitle")}</p>
      </div>

      <div className={cn("grid gap-3 sm:grid-cols-2", filters.status === "open" ? "lg:grid-cols-4" : "lg:grid-cols-3")}>
        <Field label={t("items.filter.status")}>
          <Select
            value={filters.status}
            onValueChange={(v) => update({ status: v })}
            options={STATUSES.map((s) => ({ value: s, label: t(`status.${s}`) }))}
          />
        </Field>
        <Field label={t("items.filter.reason")}>
          <Select
            value={filters.reason || ALL}
            onValueChange={(v) => update({ reason: v === ALL ? "" : v })}
            options={[{ value: ALL, label: t("items.filter.allReasons") }, ...REASONS.map((r) => ({ value: r, label: t(`reason.${r}`) }))]}
          />
        </Field>
        <Field label={t("items.filter.market")}>
          <Select
            value={filters.market || ALL}
            onValueChange={(v) => update({ market: v === ALL ? "" : v })}
            options={[{ value: ALL, label: t("items.filter.allMarkets") }, ...markets.map((m) => ({ value: m, label: m }))]}
          />
        </Field>
        {filters.status === "open" && (
          <Field label={t("items.filter.deadline")}>
            <Select
              value={filters.overdue ? "overdue" : ALL}
              onValueChange={(v) => update({ overdue: v === "overdue" })}
              options={[{ value: ALL, label: t("items.filter.anyDeadline") }, { value: "overdue", label: t("items.filter.pastDeadline") }]}
            />
          </Field>
        )}
      </div>

      <DataTable
        caption={t("items.caption")}
        data={page?.items ?? []}
        columns={columns}
        getRowId={(r) => r.id}
        loading={items.isPending}
        error={items.error}
        onRetry={() => void items.refetch()}
        empty={<EmptyState title={filters.overdue ? t("items.emptyOverdue") : filters.status === "open" ? t("items.emptyOpen") : t("items.empty")} />}
        renderCard={(r) => (
          <Link
            href={`/moderation/items/${encodeURIComponent(r.id)}${back}`}
            className="block space-y-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            <bdi className="block font-medium text-default">{r.title || t("items.untitled")}</bdi>
            <span className="block text-xs text-subtle">
              {r.ref_no} · {t(`reason.${r.reason}`)} · {r.market ?? "—"}
            </span>
            <span className="flex flex-wrap items-center gap-2">
              <Signals item={r} />
              <Due item={r} locale={locale} />
            </span>
          </Link>
        )}
      />

      {page && <Pager page={filters.page} total={total} hasMore={page.hasMore} onPage={(p) => update({ page: p })} />}
    </div>
  );
}

function Signals({ item }: { item: ModerationItem }) {
  const t = useTranslations("moderation");
  const flags = Array.isArray(item.flags) ? (item.flags as unknown[]).filter((f): f is string => typeof f === "string") : [];
  return (
    <span className="flex flex-wrap gap-1">
      {item.priority >= HIGH && <StatusBadge tone="danger" label={t("items.priority")} />}
      {flags.length > 0 && <StatusBadge tone="warning" label={t("items.flags", { count: flags.length })} />}
      {item.report_count > 0 && <StatusBadge tone="info" label={t("items.reports", { count: item.report_count })} />}
      {item.priority < HIGH && flags.length === 0 && item.report_count === 0 && <span className="text-sm text-subtle">—</span>}
    </span>
  );
}

function Due({ item, locale }: { item: ModerationItem; locale: AppLocale }) {
  const timeZone = useSession().data?.timeZone ?? undefined;
  const t = useTranslations("moderation");
  if (item.status !== "open") return <span className="text-sm text-muted">{formatRelative(item.decided_at, { locale, timeZone })}</span>;
  return item.overdue ? (
    <StatusBadge tone="danger" label={t("items.overdue", { when: formatRelative(item.due_at, { locale, timeZone }) })} />
  ) : (
    <span className="text-sm text-muted">{formatRelative(item.due_at, { locale, timeZone })}</span>
  );
}
