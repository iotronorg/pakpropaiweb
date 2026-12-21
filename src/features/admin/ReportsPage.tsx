"use client";

/**
 * FE-ADMIN-017 reports (SCR-ADM-043, `/admin/reports`, `admin.reports`). Replaces the legacy page: generating a
 * report (property analysis, tax advisory, loan eligibility, fraud check) and the list of generated reports with
 * their state and the PDF when ready are kept; the platform figures that page repeated now live on
 * `/admin/analytics` (linked). Generating is asynchronous: the list refreshes every 15 s while a report is made.
 */
import type { ColumnDef } from "@tanstack/react-table";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { DataTable } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusBadge, type Tone } from "@/components/ui/StatusBadge";
import { GenerateReportForm } from "@/features/reports/GenerateReportForm";
import { ReportFile, useReportTypeName } from "@/features/reports/ReportFile";
import type { ReportHistoryItem } from "@/lib/api/generated/model/reportHistoryItem";
import { formatDateTime, type AppLocale } from "@/lib/format";
import { useSession } from "@/lib/session/use-session";
import { Header, Notice } from "./AiPages";
import { reportKeys, useMyReports } from "./reports-api";

const STATE_TONE: Record<string, Tone> = { pending: "warning", generating: "info", ready: "success", failed: "danger" };
const KNOWN_STATES = ["pending", "generating", "ready", "failed"];

export function ReportsPage() {
  const t = useTranslations("admin.reports");
  const locale = useLocale() as AppLocale;
  const { data: session } = useSession();
  const timeZone = session?.timeZone ?? undefined;
  const mine = useMyReports();
  const typeName = useReportTypeName();
  const [notice, setNotice] = useState<string | null>(null);

  const columns = useMemo<ColumnDef<ReportHistoryItem>[]>(
    () => [
      { id: "type", header: t("col.type"), enableSorting: false, cell: ({ row }) => <span className="font-medium text-default">{typeName(row.original.report_type)}</span> },
      {
        id: "state",
        header: t("col.state"),
        enableSorting: false,
        cell: ({ row }) => {
          const s = row.original.status;
          return <StatusBadge tone={STATE_TONE[s] ?? "neutral"} label={KNOWN_STATES.includes(s) ? t(`state.${s}`) : s} />;
        },
      },
      { id: "created", header: t("col.created"), enableSorting: false, cell: ({ row }) => <span className="text-sm text-muted">{formatDateTime(row.original.created_at, { locale, timeZone })}</span> },
      {
        id: "file",
        header: t("col.file"),
        enableSorting: false,
        cell: ({ row }) => <ReportFile r={row.original} />,
      },
    ],
    [t, locale, timeZone, typeName],
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Header title={t("title")} subtitle={t("subtitle")} />
      <p className="text-sm text-muted">
        <Link href="/admin/analytics" className="underline">
          {t("toAnalytics")}
        </Link>
      </p>
      <GenerateReportForm onQueued={setNotice} mineKey={reportKeys.mine()} />
      {notice && <Notice>{notice}</Notice>}
      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-default">{t("listTitle")}</h2>
        <p className="text-sm text-muted">{t("listHelp")}</p>
        <DataTable
          caption={t("listTitle")}
          data={mine.data ?? []}
          columns={columns}
          getRowId={(r) => r.id}
          loading={mine.isPending}
          error={mine.error}
          onRetry={() => void mine.refetch()}
          empty={<EmptyState title={t("empty")} description={t("emptyHelp")} />}
          renderCard={(r) => (
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium text-default">{typeName(r.report_type)}</span>
                <StatusBadge tone={STATE_TONE[r.status] ?? "neutral"} label={KNOWN_STATES.includes(r.status) ? t(`state.${r.status}`) : r.status} />
              </div>
              <span className="block text-xs text-muted">{formatDateTime(r.created_at, { locale, timeZone })}</span>
              <ReportFile r={r} />
            </div>
          )}
        />
      </section>
    </div>
  );
}
