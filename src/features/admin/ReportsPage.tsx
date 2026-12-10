"use client";

/**
 * FE-ADMIN-017 reports (SCR-ADM-043, `/admin/reports`, `admin.reports`). Replaces the legacy page: generating a
 * report (property analysis, tax advisory, loan eligibility, fraud check) and the list of generated reports with
 * their state and the PDF when ready are kept; the platform figures that page repeated now live on
 * `/admin/analytics` (linked). Generating is asynchronous: the list refreshes every 15 s while a report is made.
 */
import type { ColumnDef } from "@tanstack/react-table";
import { Download } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { DataTable } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { StatusBadge, type Tone } from "@/components/ui/StatusBadge";
import { Alert, Card } from "@/components/ui/Surface";
import { ownMessage, toApiError } from "@/lib/api/errors";
import type { ReportHistoryItem } from "@/lib/api/generated/model/reportHistoryItem";
import { formatDateTime, type AppLocale } from "@/lib/format";
import { useSession } from "@/lib/session/use-session";
import { Header, Notice } from "./AiPages";
import {
  NEEDS_PROPERTY,
  OWNERSHIP_TYPES,
  REPORT_TYPES,
  checkGenerate,
  useGenerateReport,
  useMyReports,
  type GenerateInput,
  type OwnershipType,
  type ReportType,
} from "./reports-api";

const STATE_TONE: Record<string, Tone> = { pending: "warning", generating: "info", ready: "success", failed: "danger" };
const KNOWN_STATES = ["pending", "generating", "ready", "failed"];

function useTypeName() {
  const t = useTranslations("admin.reports.type");
  return (k: string) => (t.has(`${k}.name`) ? t(`${k}.name`) : k.replace(/_/g, " "));
}

export function ReportsPage() {
  const t = useTranslations("admin.reports");
  const locale = useLocale() as AppLocale;
  const { data: session } = useSession();
  const timeZone = session?.timeZone ?? undefined;
  const mine = useMyReports();
  const typeName = useTypeName();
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
        cell: ({ row }) => <FileLink r={row.original} />,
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
      <GenerateCard onQueued={setNotice} />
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
              <FileLink r={r} />
            </div>
          )}
        />
      </section>
    </div>
  );
}

/** The PDF opens from its stored address (the backend's download endpoint only redirects there). */
function FileLink({ r }: { r: ReportHistoryItem }) {
  const t = useTranslations("admin.reports");
  const typeName = useTypeName();
  if (r.status !== "ready" || !r.file_url || !/^https?:\/\//i.test(r.file_url)) return <span className="text-sm text-subtle">—</span>;
  return (
    <a href={r.file_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm text-default underline">
      <Download aria-hidden className="size-4" />
      {t("download")}
      <span className="sr-only">{t("downloadOf", { type: typeName(r.report_type) })}</span>
    </a>
  );
}

const EMPTY: Omit<GenerateInput, "report_type"> = {
  property_id: "",
  monthly_income: "",
  existing_emis: "",
  property_value: "",
  ownership_type: "filer",
  holding_years: "",
  purchase_price: "",
};

function GenerateCard({ onQueued }: { onQueued: (m: string) => void }) {
  const t = useTranslations("admin.reports.generate");
  const tt = useTranslations("admin.reports.type");
  const tu = useTranslations("ui");
  const gen = useGenerateReport();
  const [v, setV] = useState<GenerateInput>({ report_type: "property_analysis", ...EMPTY });
  const [errors, setErrors] = useState<Partial<Record<keyof GenerateInput, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const need = NEEDS_PROPERTY[v.report_type];
  const set = (k: Exclude<keyof typeof EMPTY, "ownership_type">) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setV((x) => ({ ...x, [k]: e.target.value }));
    setErrors((x) => ({ ...x, [k]: undefined }));
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const local = checkGenerate(v);
    if (Object.keys(local).length > 0) return setErrors(Object.fromEntries(Object.entries(local).map(([k, m]) => [k, t(`error.${m}`)])));
    try {
      await gen.mutateAsync(v);
      onQueued(t("queued", { type: tt(`${v.report_type}.name`) }));
      setV((x) => ({ report_type: x.report_type, ...EMPTY }));
      setErrors({});
    } catch (err) {
      const apiErr = toApiError(err);
      if (apiErr.status === 404) return setErrors({ property_id: t("error.notFound") });
      if (apiErr.status === 429) return setFormError(t("error.throttled"));
      setFormError(ownMessage(err) ?? tu(`error.message.${apiErr.kind}`));
    }
  }

  return (
    <Card className="p-4">
      <form onSubmit={submit} noValidate className="space-y-4" aria-labelledby="generate-title">
        <div>
          <h2 id="generate-title" className="text-lg font-semibold text-default">
            {t("title")}
          </h2>
          <p className="text-sm text-muted">{t("help")}</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label={t("type")} helper={tt(`${v.report_type}.help`)}>
            <Select
              value={v.report_type}
              onValueChange={(k) => {
                setV({ report_type: k as ReportType, ...EMPTY });
                setErrors({});
                setFormError(null);
              }}
              options={REPORT_TYPES.map((k) => ({ value: k, label: tt(`${k}.name`) }))}
            />
          </Field>
          {need !== "none" && (
            <Field label={t("property")} helper={need === "required" ? t("propertyHelp") : t("propertyOptional")} error={errors.property_id} required={need === "required"}>
              <Input dir="ltr" autoComplete="off" maxLength={36} value={v.property_id} onChange={set("property_id")} />
            </Field>
          )}
          {v.report_type === "loan_eligibility" && (
            <>
              <Field label={t("income")} helper={t("amountHelp")} error={errors.monthly_income} required>
                <Input dir="ltr" inputMode="decimal" autoComplete="off" value={v.monthly_income} onChange={set("monthly_income")} />
              </Field>
              <Field label={t("value")} helper={t("amountHelp")} error={errors.property_value} required>
                <Input dir="ltr" inputMode="decimal" autoComplete="off" value={v.property_value} onChange={set("property_value")} />
              </Field>
              <Field label={t("emis")} helper={t("emisHelp")} error={errors.existing_emis}>
                <Input dir="ltr" inputMode="decimal" autoComplete="off" value={v.existing_emis} onChange={set("existing_emis")} />
              </Field>
            </>
          )}
          {v.report_type === "tax_advisory" && (
            <>
              <Field label={t("ownership")} helper={t("ownershipHelp")}>
                <Select
                  value={v.ownership_type}
                  onValueChange={(k) => setV((x) => ({ ...x, ownership_type: k as OwnershipType }))}
                  options={OWNERSHIP_TYPES.map((k) => ({ value: k, label: t(`ownershipType.${k}`) }))}
                />
              </Field>
              <Field label={t("value")} helper={t("valueOptional")} error={errors.property_value}>
                <Input dir="ltr" inputMode="decimal" autoComplete="off" value={v.property_value} onChange={set("property_value")} />
              </Field>
              <Field label={t("purchase")} helper={t("purchaseHelp")} error={errors.purchase_price}>
                <Input dir="ltr" inputMode="decimal" autoComplete="off" value={v.purchase_price} onChange={set("purchase_price")} />
              </Field>
              <Field label={t("years")} helper={t("yearsHelp")} error={errors.holding_years}>
                <Input dir="ltr" inputMode="numeric" autoComplete="off" maxLength={3} value={v.holding_years} onChange={set("holding_years")} />
              </Field>
            </>
          )}
          <div className="flex items-end">
            <Button type="submit" loading={gen.isPending}>
              {t("submit")}
            </Button>
          </div>
        </div>
        {formError && <Alert tone="danger" title={formError} />}
      </form>
    </Card>
  );
}
