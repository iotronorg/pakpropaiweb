"use client";

/**
 * FE-ANL-005 Reports (SCR-ORG-084, `/w/[orgId]/reports`, `reports.generate`: owner, org admin, team and sales
 * managers, viewer). Replaces `organization/reports`. Contracts in `features/reports/api.ts`.
 *
 *  - Ask for an AI report (property analysis, tax advisory, loan eligibility, fraud check), the listing picked from
 *    the organization's listings; the form is the console's (`features/reports`).
 *  - Export the organization's leads or listings as CSV (owners and org admins — the backend's rule, `org.settings`
 *    here): the file is made when downloaded and goes straight to the person; every download is recorded.
 *  - The person's reports (all their organizations: the list carries no organization — FBG-142), refreshed while
 *    one is being made; PDFs open from their address, CSV files download again.
 *  - The organization's monthly reports (a PDF made at the start of each month for the month before).
 */
import type { ColumnDef } from "@tanstack/react-table";
import { FileText, Lock } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useCallback, useMemo, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Combobox } from "@/components/ui/Combobox";
import { DataTable } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { StatusBadge, type Tone } from "@/components/ui/StatusBadge";
import { Alert, Card, CardHeader } from "@/components/ui/Surface";
import { useListingOptions } from "@/features/calendar/api";
import { LEAD_STATUSES } from "@/features/leads/api";
import { LISTING_STATUSES } from "@/features/admin/listings-api";
import { CSV_TYPES, REPORT_STATES, checkExport, safeFileUrl, useExport, useMonthlyReports, useMyReports, type CsvType, type ExportInput } from "@/features/reports/api";
import { GenerateReportForm, type PropertyControl } from "@/features/reports/GenerateReportForm";
import { ReportFile, useReportTypeName } from "@/features/reports/ReportFile";
import { ownMessage, toApiError } from "@/lib/api/errors";
import type { MonthlyReportItem } from "@/lib/api/generated/model/monthlyReportItem";
import type { ReportHistoryItem } from "@/lib/api/generated/model/reportHistoryItem";
import { orgKey } from "@/lib/api/query-keys";
import { formatDateTime, formatZoneName, type AppLocale } from "@/lib/format";
import { useCapabilities } from "@/lib/permissions/react";
import { useSession } from "@/lib/session/use-session";
import type { WorkspaceOrgId } from "@/lib/session/types";
import { AnalyticsNav } from "./AnalyticsNav";

const STATE_TONE: Record<string, Tone> = { pending: "warning", generating: "info", ready: "success", failed: "danger" };

function StateBadge({ s }: { s: string }) {
  const t = useTranslations("admin.reports.state");
  return <StatusBadge tone={STATE_TONE[s] ?? "neutral"} label={(REPORT_STATES as readonly string[]).includes(s) ? t(s) : s} />;
}

export function ReportsPage({ orgId }: { orgId: string }) {
  const t = useTranslations("analytics.reports");
  const caps = useCapabilities();
  const [notice, setNotice] = useState<string | null>(null);
  const mineKey = orgKey(orgId as WorkspaceOrgId, "reports", "mine");
  if (!caps.has("reports.generate")) {
    return (
      <div className="mx-auto max-w-4xl p-4 md:p-6">
        <EmptyState icon={<Lock />} title={t("noAccess.title")} description={t("noAccess.body")} headingLevel={1} />
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 md:p-6">
      <header className="space-y-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold text-default">
            <FileText aria-hidden className="size-6 text-muted" />
            {t("title")}
          </h1>
          <p className="mt-1 text-sm text-muted">{t("subtitle")}</p>
        </div>
        <AnalyticsNav orgId={orgId} />
      </header>
      <GenerateReportForm onQueued={setNotice} mineKey={mineKey} propertyControl={(p) => <ListingPicker orgId={orgId} {...p} />} />
      {notice && (
        <p role="status" className="text-sm text-default">
          {notice}
        </p>
      )}
      {caps.has("org.settings") && <ExportCard mineKey={mineKey} />}
      <MyReports mineKey={mineKey} orgId={orgId} />
      <MonthlyReports orgId={orgId} />
    </div>
  );
}

/** One of the organization's listings, searched on the server (title, reference, place). */
function ListingPicker({ orgId, value, onChange, invalid }: { orgId: string } & Parameters<PropertyControl>[0]) {
  const t = useTranslations("analytics.reports.listing");
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState<{ value: string; label: string } | null>(null);
  const listings = useListingOptions(orgId as WorkspaceOrgId, search.trim(), true);
  const options = (listings.data ?? []).map((p) => ({ value: p.id, label: p.title || p.ref_no, description: [p.ref_no, p.location, p.city].filter(Boolean).join(" · ") }));
  return (
    <Combobox
      value={value || null}
      selectedOptions={picked && picked.value === value ? [picked] : []}
      onChange={(v) => {
        const o = options.find((x) => x.value === v);
        setPicked(o ? { value: o.value, label: o.label } : null);
        onChange(v ?? "");
      }}
      options={options}
      onSearchChange={setSearch}
      loading={listings.isFetching}
      invalid={invalid}
      placeholder={t("placeholder")}
      searchPlaceholder={t("search")}
      emptyText={t("none")}
      clearLabel={t("clear")}
    />
  );
}

/* ── CSV exports (owners and org admins) ─────────────────────────────────── */

function ExportCard({ mineKey }: { mineKey: readonly unknown[] }) {
  const t = useTranslations("analytics.reports.export");
  const zone = useSession().data?.timeZone ?? undefined;
  const locale = useLocale() as AppLocale;
  const tLead = useTranslations("lead.status");
  const tListing = useTranslations("listings.status");
  const tu = useTranslations("ui");
  const run = useExport(mineKey);
  const [v, setV] = useState<ExportInput>({ type: "leads_csv", status: "", from: "", to: "" });
  const [errors, setErrors] = useState<Partial<Record<"from" | "to", string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const statuses: readonly string[] = v.type === "leads_csv" ? LEAD_STATUSES : LISTING_STATUSES;
  const statusName = (s: string) => (v.type === "leads_csv" ? (tLead.has(s) ? tLead(s) : s) : tListing.has(s) ? tListing(s) : s);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    setDone(null);
    const local = checkExport(v);
    if (Object.keys(local).length > 0) return setErrors(Object.fromEntries(Object.entries(local).map(([k, m]) => [k, t(`error.${m}`)])));
    setErrors({});
    try {
      await run.mutateAsync({ ...v, timeZone: zone });
      setDone(t("done", { type: t(`type.${v.type}`) }));
    } catch (err) {
      const apiErr = toApiError(err);
      if (apiErr.status === 403) return setFormError(t("error.refused"));
      if (apiErr.status === 429) return setFormError(t("error.throttled"));
      // Backend session 51 (FBG-143): a bad day or status is refused at once, by field.
      if (apiErr.kind === "validation") {
        const byField = {
          ...(apiErr.fields.created_after && { from: t("error.day") }),
          ...(apiErr.fields.created_before && { to: t("error.day") }),
        };
        if (Object.keys(byField).length > 0) return setErrors(byField);
        if (apiErr.fields.status) return setFormError(t("error.status"));
      }
      setFormError(ownMessage(err) ?? tu(`error.message.${apiErr.kind}`));
    }
  }

  return (
    <Card>
      <CardHeader title={t("title")} description={t("help")} level={2} />
      <form onSubmit={submit} noValidate className="space-y-4 p-4" aria-label={t("title")}>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label={t("what")}>
            <Select
              value={v.type}
              onValueChange={(k) => {
                setV({ type: k as CsvType, status: "", from: "", to: "" });
                setErrors({});
                setFormError(null);
                setDone(null);
              }}
              options={CSV_TYPES.map((k) => ({ value: k, label: t(`type.${k}`) }))}
            />
          </Field>
          <Field label={t("status")}>
            <Select
              value={v.status || "all"}
              onValueChange={(k) => setV((x) => ({ ...x, status: k === "all" ? "" : k }))}
              options={[{ value: "all", label: t("allStatuses") }, ...statuses.map((s) => ({ value: s, label: statusName(s) }))]}
            />
          </Field>
          {v.type === "leads_csv" && (
            <>
              <Field label={t("from")} helper={zone ? t("daysHelpZone", { zone: formatZoneName(zone, locale) }) : t("daysHelp")} error={errors.from}>
                <Input type="date" value={v.from} max={v.to || undefined} onChange={(e) => setV((x) => ({ ...x, from: e.target.value }))} />
              </Field>
              <Field label={t("to")} helper={zone ? t("daysHelpZone", { zone: formatZoneName(zone, locale) }) : t("daysHelp")} error={errors.to}>
                <Input type="date" value={v.to} min={v.from || undefined} onChange={(e) => setV((x) => ({ ...x, to: e.target.value }))} />
              </Field>
            </>
          )}
        </div>
        <p className="text-sm text-muted">{t(v.type === "leads_csv" ? "privacyLeads" : "privacyListings")}</p>
        <div className="flex flex-wrap items-center gap-3">
          <Button type="submit" loading={run.isPending}>
            {t("submit")}
          </Button>
          {done && (
            <span role="status" className="text-sm text-default">
              {done}
            </span>
          )}
        </div>
        {formError && <Alert tone="danger" title={formError} />}
      </form>
    </Card>
  );
}

/* ── The person's reports ────────────────────────────────────────────────── */

function MyReports({ mineKey, orgId }: { mineKey: readonly unknown[]; orgId: string }) {
  const t = useTranslations("analytics.reports.mine");
  const tc = useTranslations("admin.reports.col");
  const locale = useLocale() as AppLocale;
  const { data: session } = useSession();
  const timeZone = session?.timeZone ?? undefined;
  // Only the reports made in this organization (FBG-142).
  const mine = useMyReports(mineKey, orgId);
  const typeName = useReportTypeName();
  const columns = useMemo<ColumnDef<ReportHistoryItem>[]>(
    () => [
      { id: "type", header: tc("type"), enableSorting: false, cell: ({ row }) => <span className="font-medium text-default">{typeName(row.original.report_type)}</span> },
      { id: "state", header: tc("state"), enableSorting: false, cell: ({ row }) => <StateBadge s={row.original.status} /> },
      { id: "created", header: tc("created"), enableSorting: false, cell: ({ row }) => <span className="text-sm text-muted">{formatDateTime(row.original.created_at, { locale, timeZone })}</span> },
      { id: "file", header: tc("file"), enableSorting: false, cell: ({ row }) => <ReportFile r={row.original} /> },
    ],
    [tc, typeName, locale, timeZone],
  );
  return (
    <section aria-labelledby="my-reports" className="space-y-2">
      <h2 id="my-reports" className="text-lg font-semibold text-default">
        {t("title")}
      </h2>
      <p className="text-sm text-muted">{t("help")}</p>
      <DataTable
        caption={t("title")}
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
              <StateBadge s={r.status} />
            </div>
            <span className="block text-xs text-muted">{formatDateTime(r.created_at, { locale, timeZone })}</span>
            <ReportFile r={r} />
          </div>
        )}
      />
    </section>
  );
}

/* ── Monthly reports ─────────────────────────────────────────────────────── */

function MonthlyReports({ orgId }: { orgId: string }) {
  const t = useTranslations("analytics.reports.monthly");
  const locale = useLocale() as AppLocale;
  const monthly = useMonthlyReports(orgKey(orgId as WorkspaceOrgId, "reports", "monthly"), true);
  // The month is a calendar month of the organization's market: shown as written, never moved by a time zone.
  const month = useCallback(
    (d: string) => (/^\d{4}-\d{2}-\d{2}$/.test(d) ? new Intl.DateTimeFormat(locale, { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${d}T00:00:00Z`)) : d),
    [locale],
  );
  const columns = useMemo<ColumnDef<MonthlyReportItem>[]>(
    () => [
      { id: "month", header: t("col.month"), enableSorting: false, cell: ({ row }) => <span className="font-medium text-default">{month(row.original.period_start)}</span> },
      { id: "state", header: t("col.state"), enableSorting: false, cell: ({ row }) => <StateBadge s={row.original.status} /> },
      { id: "file", header: t("col.file"), enableSorting: false, cell: ({ row }) => <MonthlyFile r={row.original} label={month(row.original.period_start)} /> },
    ],
    [t, month],
  );
  return (
    <section aria-labelledby="monthly-reports" className="space-y-2">
      <h2 id="monthly-reports" className="text-lg font-semibold text-default">
        {t("title")}
      </h2>
      <p className="text-sm text-muted">{t("help")}</p>
      <DataTable
        caption={t("title")}
        data={monthly.data ?? []}
        columns={columns}
        getRowId={(r) => r.id}
        loading={monthly.isPending}
        error={monthly.error}
        onRetry={() => void monthly.refetch()}
        empty={<EmptyState title={t("empty")} description={t("emptyHelp")} />}
        renderCard={(r) => (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="font-medium text-default">{month(r.period_start)}</span>
            <StateBadge s={r.status} />
            <MonthlyFile r={r} label={month(r.period_start)} />
          </div>
        )}
      />
    </section>
  );
}

function MonthlyFile({ r, label }: { r: MonthlyReportItem; label: string }) {
  const t = useTranslations("analytics.reports.monthly");
  const url = r.status === "ready" ? safeFileUrl(r.pdf_url) : null;
  if (!url) return <span className="text-sm text-subtle">—</span>;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="text-sm text-default underline">
      {t("open")}
      <span className="sr-only"> {t("openOf", { month: label })}</span>
    </a>
  );
}
