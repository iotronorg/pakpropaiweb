"use client";

/** SCR-MOD-006 Thread reports (list): reported enquiry threads, highest priority then deadline. */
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
import { useSession } from "@/lib/session/use-session";
import { THREAD_STATUSES, useThreadReports, type ThreadFilters, type ThreadReport } from "./api-global";
import { startOver } from "./api";
import { GlobalOnly } from "./GlobalOnly";
import { Pager, readPage } from "./Pager";

export function readThreadFilters(search: URLSearchParams): ThreadFilters {
  const status = search.get("status") ?? "open";
  return { status: (THREAD_STATUSES as readonly string[]).includes(status) ? status : "open", page: readPage(search) };
}

export function ThreadsPage() {
  return (
    <GlobalOnly>
      <Threads />
    </GlobalOnly>
  );
}

function Threads() {
  const t = useTranslations("moderation");
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const filters = readThreadFilters(search);
  const reports = useThreadReports(filters);
  useEffect(startOver, []);

  function update(next: Partial<ThreadFilters>) {
    const f = { ...filters, page: 1, ...next };
    const q = new URLSearchParams();
    if (f.status !== "open") q.set("status", f.status);
    if (f.page > 1) q.set("page", String(f.page));
    const s = q.toString();
    router.replace(s ? `${pathname}?${s}` : pathname);
  }

  const columns = useMemo<ColumnDef<ThreadReport>[]>(
    () => [
      { id: "subject", header: t("threads.col.subject"), enableSorting: false, cell: ({ row }) => <ReportLink report={row.original} /> },
      { id: "category", header: t("threads.col.category"), enableSorting: false, cell: ({ row }) => t(`threads.category.${row.original.category}`) },
      { id: "side", header: t("threads.col.side"), enableSorting: false, cell: ({ row }) => t(`threads.side.${row.original.side === "user" ? "user" : "responder"}`) },
      { id: "due", header: t("threads.col.due"), enableSorting: false, cell: ({ row }) => <Due report={row.original} locale={locale} /> },
    ],
    [t, locale],
  );

  const page = reports.data;
  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold text-default">{t("threads.title")}</h1>
        <p className="mt-1 text-sm text-muted">{t("threads.subtitle")}</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label={t("items.filter.status")}>
          <Select
            value={filters.status}
            onValueChange={(v) => update({ status: v })}
            options={THREAD_STATUSES.map((s) => ({ value: s, label: t(`threads.status.${s}`) }))}
          />
        </Field>
      </div>
      <DataTable
        caption={t("threads.caption")}
        data={page?.items ?? []}
        columns={columns}
        getRowId={(r) => r.id}
        loading={reports.isPending}
        error={reports.error}
        onRetry={() => void reports.refetch()}
        empty={<EmptyState title={filters.status === "open" ? t("threads.emptyOpen") : t("items.empty")} />}
        renderCard={(r) => (
          <div className="space-y-1">
            <ReportLink report={r} />
            <span className="flex flex-wrap items-center gap-2 text-sm text-muted">
              {t(`threads.category.${r.category}`)} · {t(`threads.side.${r.side === "user" ? "user" : "responder"}`)}
              <Due report={r} locale={locale} />
            </span>
          </div>
        )}
      />
      {page && <Pager page={filters.page} total={page.total ?? 0} hasMore={page.hasMore} onPage={(p) => update({ page: p })} />}
    </div>
  );
}

function ReportLink({ report }: { report: ThreadReport }) {
  const t = useTranslations("moderation");
  return (
    <Link
      href={`/moderation/threads/${encodeURIComponent(report.id)}`}
      className="block min-w-0 font-medium text-default hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      <bdi className="block truncate">{report.subject || t("threads.noSubject")}</bdi>
      <span className="block text-xs font-normal text-subtle">{t(`threads.kind.${knownKind(report.thread_kind)}`)}</span>
    </Link>
  );
}

export function knownKind(kind: string): string {
  return ["organization", "agent", "owner", "platform"].includes(kind) ? kind : "other";
}

function Due({ report, locale }: { report: ThreadReport; locale: AppLocale }) {
  const timeZone = useSession().data?.timeZone ?? undefined;
  const t = useTranslations("moderation");
  if (report.status !== "open") return <span className="text-sm text-muted">{formatRelative(report.decided_at, { locale, timeZone })}</span>;
  return (
    <span className="flex flex-wrap gap-1">
      {report.priority > 0 && <StatusBadge tone="danger" label={t("items.priority")} />}
      {report.overdue ? (
        <StatusBadge tone="danger" label={t("items.overdue", { when: formatRelative(report.due_at, { locale, timeZone }) })} />
      ) : (
        <span className="text-sm text-muted">{formatRelative(report.due_at, { locale, timeZone })}</span>
      )}
    </span>
  );
}
