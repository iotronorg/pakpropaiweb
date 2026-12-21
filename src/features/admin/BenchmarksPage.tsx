"use client";

/**
 * FE-ADMIN-020 audit benchmarks (SCR-ADM-045, `/admin/audit/benchmarks`, `admin.system`). Replaces the legacy page,
 * which sent `ppm_min`/`ppm_max` (the backend wants `price_per_unit_min`/`max`, so adding always failed), read
 * prices from fields that don't exist, and never showed the country, size unit or currency. Lists every benchmark
 * (filter by country and city), adds one, edits what the backend lets change (only changed fields sent) and deletes
 * with a confirmation. Explains how the audit picks a benchmark (`apps/audit/services._get_benchmark`).
 */
import type { ColumnDef } from "@tanstack/react-table";
import { ArrowLeft, Pencil, Plus, SlidersHorizontal, Trash2 } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Switch } from "@/components/ui/Choice";
import { DataTable } from "@/components/ui/DataTable";
import { ConfirmDialog, Dialog, DialogContent } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Alert, IconButton } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { ownMessage, toApiError } from "@/lib/api/errors";
import { formatDate, formatNumber, type AppLocale } from "@/lib/format";
import { DEFAULT_MARKET, getMarketConventions } from "@/lib/market/fallback";
import type { MarketOption } from "./ai-api";
import { useSession } from "@/lib/session/use-session";
import { Header, useSetParams } from "./AiPages";
import { useMarketOptions } from "./ai-api";
import {
  APPROVED,
  SIZE_UNITS,
  benchmarkBody,
  benchmarkChanges,
  checkBenchmark,
  toApproved,
  useBenchmarks,
  useCreateBenchmark,
  useDeleteBenchmark,
  useUpdateBenchmark,
  type Approved,
  type AuditBenchmark,
  type BenchmarkField,
  type BenchmarkInput,
} from "./audit-api";

const ALL = "all";
const titleCase = (s: string) => s.replace(/_/g, " ").replace(/^\p{L}/u, (c) => c.toUpperCase());

export function BenchmarksPage() {
  const t = useTranslations("admin.benchmarks");
  const locale = useLocale() as AppLocale;
  const timeZone = useSession().data?.timeZone ?? undefined;
  const search = useSearchParams();
  const setParams = useSetParams();
  const toast = useToast();
  const q = useBenchmarks();
  const remove = useDeleteBenchmark();
  const [editing, setEditing] = useState<AuditBenchmark | "new" | null>(null);
  const [deleting, setDeleting] = useState<AuditBenchmark | null>(null);
  const country = search.get("country");
  const cityText = (search.get("city") ?? "").trim().toLowerCase();

  const all = useMemo(() => q.data ?? [], [q.data]);
  const countries = [...new Set(all.map((b) => b.country))].sort();
  const rows = all
    .filter((b) => (!country || b.country === country) && (!cityText || b.city.includes(cityText)))
    .sort((a, b) => a.country.localeCompare(b.country) || a.city.localeCompare(b.city) || a.location_key.localeCompare(b.location_key));
  const price = (b: AuditBenchmark, n: number) => formatNumber(n, { locale });
  const unit = (u: string) => (t.has(`unit.${u}`) ? t(`unit.${u}`) : u);

  const columns = useMemo<ColumnDef<AuditBenchmark>[]>(
    () => [
      {
        id: "place",
        header: t("col.place"),
        enableSorting: false,
        meta: { label: t("col.place") },
        cell: ({ row: { original: b } }) => (
          <div className="min-w-0">
            <p className="font-medium text-default">
              <bdi>{b.city === "default" ? t("anyCity") : titleCase(b.city)}</bdi>
              <span className="ms-1 text-xs font-normal text-muted">{b.country}</span>
            </p>
            <p className="text-xs text-muted">{b.location_key === "default" ? t("wholeCity") : <bdi>{b.location_key}</bdi>}</p>
            <p className="text-xs text-subtle">{t("updatedOn", { date: formatDate(b.updated_at, { locale, timeZone }) })}</p>
          </div>
        ),
      },
      {
        id: "price",
        header: t("col.price"),
        enableSorting: false,
        meta: { label: t("col.price") },
        cell: ({ row: { original: b } }) => (
          <span className="block min-w-40 text-sm tabular-nums">
            {t("priceRange", { currency: b.currency, min: price(b, b.price_per_unit_min), max: price(b, b.price_per_unit_max), unit: unit(b.size_unit) })}
          </span>
        ),
      },
      {
        id: "yield",
        header: t("col.yield"),
        enableSorting: false,
        meta: { label: t("col.yield"), align: "end" },
        cell: ({ row }) => <span className="tabular-nums">{t("pct", { n: formatNumber(row.original.yield_pct, { locale, maximumFractionDigits: 2 }) })}</span>,
      },
      {
        id: "appr",
        header: t("col.appr"),
        enableSorting: false,
        meta: { label: t("col.appr"), align: "end" },
        cell: ({ row }) => <span className="tabular-nums">{t("pct", { n: formatNumber(row.original.appr_pct, { locale, maximumFractionDigits: 2 }) })}</span>,
      },
      {
        id: "months",
        header: t("col.months"),
        enableSorting: false,
        meta: { label: t("col.months"), align: "end" },
        cell: ({ row }) => <span className="tabular-nums">{formatNumber(row.original.liq_months, { locale })}</span>,
      },
      {
        id: "status",
        header: t("col.status"),
        enableSorting: false,
        meta: { label: t("col.status") },
        cell: ({ row: { original: b } }) => {
          const a = toApproved(b.approved);
          return (
            <span className="flex flex-col items-start gap-1">
              <StatusBadge tone={b.is_active ? "success" : "neutral"} label={b.is_active ? t("active") : t("inactive")} />
              <StatusBadge tone={a === "yes" ? "success" : a === "no" ? "danger" : "neutral"} label={t(`approvedShort.${a}`)} />
            </span>
          );
        },
      },
      {
        id: "actions",
        header: () => <span className="sr-only">{t("col.actions")}</span>,
        enableSorting: false,
        meta: { label: t("col.actions") },
        cell: ({ row: { original: b } }) => <Actions b={b} onEdit={() => setEditing(b)} onDelete={() => setDeleting(b)} />,
      },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `price`/`unit` only read t and locale
    [t, locale, timeZone],
  );

  const placeName = (b: AuditBenchmark) => t("placeName", { city: b.city === "default" ? t("anyCity") : titleCase(b.city), area: b.location_key === "default" ? t("wholeCity") : b.location_key, country: b.country });

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <Link href="/admin/audit" className="inline-flex min-h-6 items-center gap-1 text-sm text-muted hover:text-default hover:underline">
        <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
        {t("back")}
      </Link>
      <Header title={t("title")} subtitle={t("subtitle")}>
        <Button icon={<Plus aria-hidden className="size-4" />} onClick={() => setEditing("new")}>
          {t("add")}
        </Button>
      </Header>

      <Alert tone="info" title={t("how.title")}>
        {t("how.body")}
      </Alert>

      <div className="grid gap-3 sm:grid-cols-2">
        <Field label={t("filter.country")}>
          <Select
            value={country && countries.includes(country) ? country : ALL}
            onValueChange={(v) => setParams({ country: v === ALL ? null : v })}
            options={[{ value: ALL, label: t("filter.allCountries") }, ...countries.map((c) => ({ value: c, label: c }))]}
          />
        </Field>
        <Field label={t("filter.city")}>
          <Input type="search" defaultValue={cityText} maxLength={100} onChange={(e) => setParams({ city: e.target.value.trim() || null })} />
        </Field>
      </div>

      <DataTable
        caption={t("caption")}
        data={rows}
        columns={columns}
        getRowId={(b) => String(b.id)}
        loading={q.isPending}
        error={q.error}
        onRetry={() => void q.refetch()}
        empty={<EmptyState icon={<SlidersHorizontal />} title={all.length ? t("emptyFiltered") : t("empty.title")} description={all.length ? undefined : t("empty.body")} />}
        renderCard={(b) => (
          <div className="flex items-start justify-between gap-2">
            <div className="min-w-0 space-y-1">
              <p className="font-medium text-default">{placeName(b)}</p>
              <p className="text-sm tabular-nums">{t("priceRange", { currency: b.currency, min: price(b, b.price_per_unit_min), max: price(b, b.price_per_unit_max), unit: unit(b.size_unit) })}</p>
              <p className="text-xs text-muted">
                {t("cardFigures", {
                  yield: formatNumber(b.yield_pct, { locale, maximumFractionDigits: 2 }),
                  appr: formatNumber(b.appr_pct, { locale, maximumFractionDigits: 2 }),
                  months: formatNumber(b.liq_months, { locale }),
                })}
              </p>
              {!b.is_active && <StatusBadge tone="neutral" label={t("inactive")} />}
            </div>
            <Actions b={b} onEdit={() => setEditing(b)} onDelete={() => setDeleting(b)} />
          </div>
        )}
      />

      {editing && (
        <BenchmarkDialog
          benchmark={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onDone={(message) => toast({ tone: "success", title: message })}
        />
      )}
      {deleting && (
        <ConfirmDialog
          open
          onOpenChange={(o) => !o && setDeleting(null)}
          title={t("delete.title")}
          description={t("delete.body", { place: placeName(deleting) })}
          confirmLabel={t("delete.confirm")}
          destructive
          onConfirm={async () => {
            await remove.mutateAsync(deleting.id);
            toast({ tone: "success", title: t("delete.done", { place: placeName(deleting) }) });
          }}
        />
      )}
    </div>
  );
}

function Actions({ b, onEdit, onDelete }: { b: AuditBenchmark; onEdit: () => void; onDelete: () => void }) {
  const t = useTranslations("admin.benchmarks");
  const name = `${b.city} ${b.location_key}`;
  return (
    <span className="flex justify-end gap-1">
      <IconButton aria-label={t("editFor", { name })} onClick={onEdit}>
        <Pencil aria-hidden className="size-4" />
      </IconButton>
      <IconButton aria-label={t("deleteFor", { name })} onClick={onDelete}>
        <Trash2 aria-hidden className="size-4" />
      </IconButton>
    </span>
  );
}

const FIELDS: BenchmarkField[] = ["country", "city", "location_key", "size_unit", "currency", "price_per_unit_min", "price_per_unit_max", "yield_pct", "appr_pct", "liq_months"];

function BenchmarkDialog({ benchmark, onClose, onDone }: { benchmark: AuditBenchmark | null; onClose: () => void; onDone: (message: string) => void }) {
  const t = useTranslations("admin.benchmarks.form");
  const tb = useTranslations("admin.benchmarks");
  const tu = useTranslations("ui");
  const markets = useMarketOptions();
  const create = useCreateBenchmark();
  const update = useUpdateBenchmark();
  const creating = benchmark === null;
  const busy = create.isPending || update.isPending;
  const [v, setV] = useState<BenchmarkInput>(() =>
    benchmark
      ? {
          country: benchmark.country,
          city: benchmark.city,
          location_key: benchmark.location_key,
          size_unit: benchmark.size_unit,
          currency: benchmark.currency,
          price_per_unit_min: String(benchmark.price_per_unit_min),
          price_per_unit_max: String(benchmark.price_per_unit_max),
          yield_pct: String(benchmark.yield_pct),
          appr_pct: String(benchmark.appr_pct),
          liq_months: String(benchmark.liq_months),
          approved: toApproved(benchmark.approved),
          is_active: benchmark.is_active,
        }
      : (() => {
          const m = getMarketConventions(DEFAULT_MARKET);
          return { country: DEFAULT_MARKET, city: "", location_key: "default", size_unit: (SIZE_UNITS as readonly string[]).includes(m.defaultAreaUnit) ? m.defaultAreaUnit : "sqft", currency: m.currency, price_per_unit_min: "", price_per_unit_max: "", yield_pct: "", appr_pct: "", liq_months: "", approved: "unknown", is_active: true };
        })(),
  );
  const [errors, setErrors] = useState<Partial<Record<BenchmarkField, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const set = (k: BenchmarkField) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setV((x) => ({ ...x, [k]: e.target.value }));
    setErrors((x) => ({ ...x, [k]: undefined }));
  };
  const pick = (k: "country" | "size_unit") => (value: string) => {
    setV((x) => {
      if (k !== "country") return { ...x, [k]: value };
      // A new country brings its own currency and area unit (still editable).
      const m: MarketOption | undefined = markets.data?.find((o) => o.code === value);
      const currency = m?.currency || getMarketConventions(value).currency;
      const area = m?.areaUnit || getMarketConventions(value).defaultAreaUnit;
      return { ...x, country: value, currency, size_unit: (SIZE_UNITS as readonly string[]).includes(area) ? area : x.size_unit };
    });
    setErrors((x) => ({ ...x, [k]: undefined }));
  };
  const place = `${v.city.trim().toLowerCase() || "—"} · ${v.location_key.trim().toLowerCase() || "—"}`;

  async function submit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const local = checkBenchmark(v, creating);
    if (Object.keys(local).length > 0) return setErrors(Object.fromEntries(Object.entries(local).map(([k, m]) => [k, t(`error.${m}`)])));
    try {
      if (creating) {
        await create.mutateAsync(benchmarkBody(v));
        onDone(t("added", { place }));
      } else {
        const body = benchmarkChanges(benchmark, v);
        if (Object.keys(body).length > 0) await update.mutateAsync({ id: benchmark.id, body });
        onDone(t("saved", { place }));
      }
      onClose();
    } catch (err) {
      const apiErr = toApiError(err);
      if (apiErr.status === 409) return setErrors({ location_key: t("error.exists") });
      if (apiErr.status === 404) return setFormError(t("error.gone"));
      const byField: Partial<Record<BenchmarkField, string>> = {};
      for (const f of FIELDS) {
        const m = apiErr.fieldError(f);
        if (m) byField[f] = m;
      }
      if (Object.keys(byField).length > 0) return setErrors(byField);
      setFormError(apiErr.status === 403 ? t("error.forbidden") : (ownMessage(err) ?? tu(`error.message.${apiErr.kind}`)));
    }
  }

  const marketOptions = (markets.data ?? []).map((m) => ({ value: m.code, label: `${m.name} (${m.code})` }));
  if (!marketOptions.some((o) => o.value === v.country)) marketOptions.unshift({ value: v.country, label: v.country });

  return (
    <Dialog open onOpenChange={(o) => !o && !busy && onClose()}>
      <DialogContent
        title={creating ? t("addTitle") : t("editTitle")}
        description={creating ? t("addBody") : t("editBody", { place })}
        footer={
          <>
            <Button variant="secondary" onClick={onClose} disabled={busy}>
              {t("cancel")}
            </Button>
            <Button type="submit" form="benchmark-form" loading={busy}>
              {creating ? t("submitAdd") : t("submitSave")}
            </Button>
          </>
        }
      >
        <form id="benchmark-form" onSubmit={submit} noValidate className="grid gap-3 sm:grid-cols-2">
          {creating ? (
            <>
              <Field label={t("country")} error={errors.country} required>
                <Select value={v.country} onValueChange={pick("country")} options={marketOptions} />
              </Field>
              <Field label={t("city")} helper={t("cityHelp")} error={errors.city} required>
                <Input dir="ltr" maxLength={100} autoComplete="off" value={v.city} onChange={set("city")} />
              </Field>
              <div className="sm:col-span-2">
                <Field label={t("area")} helper={t("areaHelp")} error={errors.location_key} required>
                  <Input dir="ltr" maxLength={100} autoComplete="off" value={v.location_key} onChange={set("location_key")} />
                </Field>
              </div>
            </>
          ) : (
            <p className="text-sm text-muted sm:col-span-2">{t("fixed")}</p>
          )}
          <Field label={t("unit")} error={errors.size_unit} required>
            <Select value={v.size_unit} onValueChange={pick("size_unit")} options={SIZE_UNITS.map((u) => ({ value: u, label: tb(`unit.${u}`) }))} />
          </Field>
          <Field label={t("currency")} helper={t("currencyHelp")} error={errors.currency} required>
            <Input dir="ltr" maxLength={3} autoComplete="off" value={v.currency} onChange={set("currency")} />
          </Field>
          <Field label={t("min")} helper={t("perUnitHelp")} error={errors.price_per_unit_min} required>
            <Input dir="ltr" inputMode="numeric" autoComplete="off" value={v.price_per_unit_min} onChange={set("price_per_unit_min")} />
          </Field>
          <Field label={t("max")} helper={t("perUnitHelp")} error={errors.price_per_unit_max} required>
            <Input dir="ltr" inputMode="numeric" autoComplete="off" value={v.price_per_unit_max} onChange={set("price_per_unit_max")} />
          </Field>
          <Field label={t("yield")} helper={t("pctHelp")} error={errors.yield_pct} required>
            <Input dir="ltr" inputMode="decimal" autoComplete="off" value={v.yield_pct} onChange={set("yield_pct")} />
          </Field>
          <Field label={t("appr")} helper={t("pctHelp")} error={errors.appr_pct} required>
            <Input dir="ltr" inputMode="decimal" autoComplete="off" value={v.appr_pct} onChange={set("appr_pct")} />
          </Field>
          <Field label={t("months")} helper={t("monthsHelp")} error={errors.liq_months} required>
            <Input dir="ltr" inputMode="numeric" autoComplete="off" value={v.liq_months} onChange={set("liq_months")} />
          </Field>
          <Field label={t("approved")} helper={t("approvedHelp")}>
            <Select value={v.approved} onValueChange={(a) => setV((x) => ({ ...x, approved: a as Approved }))} options={APPROVED.map((a) => ({ value: a, label: tb(`approved.${a}`) }))} />
          </Field>
          <div className="sm:col-span-2">
            <Switch label={t("activeLabel")} description={t("activeHelp")} checked={v.is_active} onCheckedChange={(c) => setV((x) => ({ ...x, is_active: c }))} />
          </div>
          {formError && (
            <div className="sm:col-span-2">
              <Alert tone="danger" title={formError} />
            </div>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}
