"use client";

/**
 * FE-ADMIN-014 AI console catalogue (`admin.ai.ops`: super and AI admins):
 *   SCR-ADM-022 prompts (`/admin/ai/prompts`, `/[name]`) — every registered prompt with its use in the
 *     period; one prompt's template and the versions seen in use.
 *   SCR-ADM-023 models & prices (`/admin/ai/models`) — providers in failover order with today's price and
 *     use; the price history, and a new price row (prices are never edited: a change starts on a day).
 *   SCR-ADM-024 tools (`/admin/ai/tools`) — what the assistant can do, behind which switch, in which
 *     markets, and how its calls ended.
 * Names, digests and templates are the backend's and are shown as sent, left to right. Calls open the
 * matching traces.
 */
import type { ColumnDef } from "@tanstack/react-table";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { DataTable } from "@/components/ui/DataTable";
import { Dialog, DialogContent } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatusBadge, type Tone } from "@/components/ui/StatusBadge";
import { Alert, Card } from "@/components/ui/Surface";
import { ownMessage, toApiError } from "@/lib/api/errors";
import type { AIOpsModel } from "@/lib/api/generated/model/aIOpsModel";
import type { AIOpsPrice } from "@/lib/api/generated/model/aIOpsPrice";
import type { AIOpsPrompt } from "@/lib/api/generated/model/aIOpsPrompt";
import type { AIOpsTool } from "@/lib/api/generated/model/aIOpsTool";
import { formatDate, formatDateTime, formatNumber, formatRelative, type AppLocale } from "@/lib/format";
import { useSession } from "@/lib/session/use-session";
import {
  MAX_MODEL,
  OPS_DAYS,
  PRICE_FIELDS,
  PROMPT_DAYS,
  SIDE_EFFECTS,
  callOutcomes,
  checkPrice,
  formatCost,
  readDays,
  traceFilterQuery,
  useAddPrice,
  useModels,
  usePrices,
  usePrompt,
  usePrompts,
  useTools,
  utcDay,
  type PriceField,
  type PriceInput,
} from "./ai-api";
import { Code, Header, Notice, PeriodSelect, useSetParams } from "./AiPages";

const tracesFor = (f: { model?: string; prompt?: string; days?: number }) =>
  `/admin/ai/traces${traceFilterQuery({ ...(f.model ? { model: f.model } : {}), ...(f.prompt ? { prompt: f.prompt } : {}), ...(f.days ? { days: f.days as 7 } : {}) })}`;

/** The traces filter only knows the console's own period choices. */
const traceDays = (days: number) => ((OPS_DAYS as readonly number[]).includes(days) ? days : 90);

const linkClass = "text-default hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

/* ── SCR-ADM-022 Prompts ──────────────────────────────────────────────────── */

export function AiPromptsPage() {
  const t = useTranslations("admin.ai.prompts");
  const locale = useLocale() as AppLocale;
  const search = useSearchParams();
  const setParams = useSetParams();
  const { data: session } = useSession();
  const timeZone = session?.timeZone ?? undefined;
  const days = readDays(search.get("days"), PROMPT_DAYS, 30);
  const prompts = usePrompts(days);

  const columns = useMemo<ColumnDef<AIOpsPrompt>[]>(
    () => [
      {
        id: "name",
        header: t("col.name"),
        enableSorting: false,
        cell: ({ row }) => (
          <span className="block min-w-0">
            <Link href={`/admin/ai/prompts/${encodeURIComponent(row.original.name)}`} className={linkClass}>
              <Code>{row.original.name}</Code>
            </Link>
            {row.original.description && <span className="block text-xs text-subtle">{row.original.description}</span>}
          </span>
        ),
      },
      { id: "version", header: t("col.version"), enableSorting: false, cell: ({ row }) => <span className="tabular-nums">{t("version", { v: row.original.version })}</span> },
      { id: "variables", header: t("col.variables"), enableSorting: false, cell: ({ row }) => <span className="tabular-nums text-muted">{formatNumber(row.original.variables.length, { locale })}</span> },
      {
        id: "calls",
        header: t("col.calls"),
        enableSorting: false,
        cell: ({ row }) =>
          row.original.calls > 0 ? (
            <Link href={tracesFor({ prompt: row.original.name, days: traceDays(days) })} className={`${linkClass} tabular-nums underline`} aria-label={t("callsLink", { count: row.original.calls, name: row.original.name })}>
              {formatNumber(row.original.calls, { locale })}
            </Link>
          ) : (
            <span className="text-subtle">{formatNumber(0, { locale })}</span>
          ),
      },
      {
        id: "last",
        header: t("col.lastUsed"),
        enableSorting: false,
        cell: ({ row }) => <span className="text-sm text-muted">{row.original.last_used ? formatRelative(row.original.last_used, { locale, timeZone }) : t("notUsed")}</span>,
      },
    ],
    [t, locale, timeZone, days],
  );

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <Header title={t("title")} subtitle={t("subtitle")}>
        <PeriodSelect value={days} choices={PROMPT_DAYS} onChange={(d) => setParams({ days: d === 30 ? null : String(d) })} />
      </Header>
      <DataTable
        caption={t("caption")}
        data={prompts.data?.results ?? []}
        columns={columns}
        getRowId={(p) => p.name}
        loading={prompts.isPending}
        error={prompts.error}
        onRetry={() => void prompts.refetch()}
        empty={<EmptyState title={t("empty")} />}
        renderCard={(p) => (
          <div className="space-y-1">
            <Link href={`/admin/ai/prompts/${encodeURIComponent(p.name)}`} className={`${linkClass} block font-medium`}>
              <Code>{p.name}</Code>
            </Link>
            {p.description && <span className="block text-xs text-subtle">{p.description}</span>}
            <span className="block text-xs text-muted">
              {t("version", { v: p.version })} · {t("callsCount", { count: p.calls, shown: formatNumber(p.calls, { locale }) })} ·{" "}
              {p.last_used ? formatRelative(p.last_used, { locale, timeZone }) : t("notUsed")}
            </span>
          </div>
        )}
      />
    </div>
  );
}

export function AiPromptDetailPage({ name }: { name: string }) {
  const t = useTranslations("admin.ai.prompts");
  const locale = useLocale() as AppLocale;
  const { data: session } = useSession();
  const timeZone = session?.timeZone ?? undefined;
  const prompt = usePrompt(name);

  const back = (
    <Link href="/admin/ai/prompts" className="inline-flex min-h-6 items-center gap-1 text-sm text-muted hover:text-default">
      <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
      {t("back")}
    </Link>
  );

  if (prompt.isPending) {
    return (
      <div className="mx-auto max-w-5xl space-y-4" aria-busy="true">
        {back}
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }
  if (prompt.isError || !prompt.data) {
    return (
      <div className="mx-auto max-w-5xl space-y-4">
        {back}
        {prompt.isError ? <ErrorState error={prompt.error} onRetry={() => void prompt.refetch()} headingLevel={1} /> : <EmptyState title={t("notFound")} headingLevel={1} />}
      </div>
    );
  }

  const p = prompt.data;
  return (
    <div className="mx-auto max-w-5xl space-y-5">
      {back}
      <header className="space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="break-all text-2xl font-semibold text-default">
            <bdi dir="ltr">{p.name}</bdi>
          </h1>
          <StatusBadge tone="info" label={t("version", { v: p.version })} />
        </div>
        {p.description && <p className="text-sm text-muted">{p.description}</p>}
        <p className="text-sm">
          <Link href={tracesFor({ prompt: p.name, days: 30 })} className="underline">
            {t("openTraces")}
          </Link>
        </p>
      </header>

      <Card className="p-4">
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          <div>
            <dt className="text-muted">{t("digest")}</dt>
            <dd>
              <Code>{p.digest}</Code>
            </dd>
          </div>
          <div>
            <dt className="text-muted">{t("variablesTitle")}</dt>
            <dd>
              {p.variables.length === 0 ? (
                <span className="text-muted">{t("noVariables")}</span>
              ) : (
                <ul className="flex flex-wrap gap-1">
                  {p.variables.map((v) => (
                    <li key={v} className="rounded-control bg-subtle px-1.5 py-0.5">
                      <Code>{v}</Code>
                    </li>
                  ))}
                </ul>
              )}
            </dd>
          </div>
        </dl>
      </Card>

      <section className="space-y-2">
        <h2 id="template-heading" className="text-lg font-semibold text-default">
          {t("template")}
        </h2>
        <p className="text-sm text-muted">{t("templateHelp")}</p>
        <pre
          dir="ltr"
          tabIndex={0}
          aria-labelledby="template-heading"
          className="max-h-[32rem] overflow-auto whitespace-pre-wrap break-words rounded-card border border-default bg-subtle p-4 font-mono text-xs text-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          {p.template}
        </pre>
      </section>

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-default">{t("versionsTitle")}</h2>
        {p.versions_in_use.length === 0 ? (
          <Card>
            <EmptyState title={t("noVersions")} description={t("noVersionsHelp")} />
          </Card>
        ) : (
          <Card className="overflow-x-auto p-0" tabIndex={0} role="region" aria-label={t("versionsTitle")}>
            <table className="w-full text-sm">
              <caption className="sr-only">{t("versionsTitle")}</caption>
              <thead className="bg-subtle text-xs text-muted">
                <tr>
                  <th scope="col" className="px-4 py-2 text-start font-medium">{t("col.version")}</th>
                  <th scope="col" className="px-4 py-2 text-start font-medium">{t("digest")}</th>
                  <th scope="col" className="px-4 py-2 text-end font-medium">{t("col.calls")}</th>
                  <th scope="col" className="px-4 py-2 text-start font-medium">{t("firstUsed")}</th>
                  <th scope="col" className="px-4 py-2 text-start font-medium">{t("col.lastUsed")}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-default">
                {p.versions_in_use.map((v, i) => (
                  <tr key={`${v.version}-${v.digest}-${i}`}>
                    <td className="px-4 py-2">
                      <span className="flex flex-wrap items-center gap-2">
                        {v.version == null ? t("unknownVersion") : t("version", { v: v.version })}
                        {v.current && <StatusBadge tone="success" label={t("current")} />}
                      </span>
                    </td>
                    <td className="px-4 py-2">
                      <Code>{v.digest ? v.digest.slice(0, 12) : "—"}</Code>
                    </td>
                    <td className="px-4 py-2 text-end tabular-nums">{formatNumber(v.calls, { locale })}</td>
                    <td className="px-4 py-2 text-muted">{formatDateTime(v.first_used, { locale, timeZone })}</td>
                    <td className="px-4 py-2 text-muted">{formatDateTime(v.last_used, { locale, timeZone })}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Card>
        )}
      </section>
    </div>
  );
}

/* ── SCR-ADM-023 Models & prices ──────────────────────────────────────────── */

/** A price per million tokens (a JSON number; tolerate strings). The unit is said once per line or column. */
function usePerM() {
  const locale = useLocale() as AppLocale;
  return (value: number | string | null | undefined, currency: string) => (value == null || value === "" ? "—" : formatCost(Number(value), currency, locale));
}

export function AiModelsPage() {
  const t = useTranslations("admin.ai.models");
  const search = useSearchParams();
  const setParams = useSetParams();
  const days = readDays(search.get("days"), OPS_DAYS, 7);
  const models = useModels(days);
  const [notice, setNotice] = useState<string | null>(null);
  const known = useMemo(() => [...new Set((models.data?.results ?? []).map((m) => m.model).filter(Boolean))], [models.data]);

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <Header title={t("title")} subtitle={t("subtitle")}>
        <PeriodSelect value={days} choices={OPS_DAYS} onChange={(d) => setParams({ days: d === 7 ? null : String(d) })} />
      </Header>
      {notice && <Notice>{notice}</Notice>}

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-default">{t("providersTitle")}</h2>
        <p className="text-sm text-muted">{t("providersHelp")}</p>
        {models.isPending ? (
          <Skeleton className="h-40 w-full" />
        ) : models.isError ? (
          <ErrorState error={models.error} onRetry={() => void models.refetch()} />
        ) : models.data.results.length === 0 ? (
          <Card>
            <EmptyState title={t("noProviders")} />
          </Card>
        ) : (
          <ol className="grid gap-3 md:grid-cols-2">
            {models.data.results.map((m) => (
              <li key={m.provider}>
                <ProviderCard m={m} days={days} />
              </li>
            ))}
          </ol>
        )}
      </section>

      <PriceHistory known={known} onAdded={setNotice} />
    </div>
  );
}

function ProviderCard({ m, days }: { m: AIOpsModel; days: number }) {
  const t = useTranslations("admin.ai.models");
  const locale = useLocale() as AppLocale;
  const perM = usePerM();
  const state: { tone: Tone; label: string } = !m.configured
    ? { tone: "neutral", label: t("state.notConfigured") }
    : m.breaker_open
      ? { tone: "danger", label: t("state.breakerOpen") }
      : { tone: "success", label: t("state.ready") };
  return (
    <Card className="h-full space-y-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-xs text-muted">{t("order", { n: m.order })}</p>
          <h3 className="font-medium text-default">
            <Code>{m.provider}</Code>
          </h3>
          <p className="text-sm text-muted">{m.model ? <Code>{m.model}</Code> : t("noModel")}</p>
        </div>
        <StatusBadge tone={state.tone} label={state.label} />
      </div>
      <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-1 text-sm sm:grid-cols-2">
        <dt className="text-muted">{t("price")}</dt>
        <dd className="text-default">
          {m.price ? (
            <span className="block space-y-0.5">
              <span className="block">{t("inOut", { in: perM(m.price.input_per_mtok, m.price.currency), out: perM(m.price.output_per_mtok, m.price.currency) })}</span>
              {m.price.cached_per_mtok != null && <span className="block text-xs text-muted">{t("cached", { price: perM(m.price.cached_per_mtok, m.price.currency) })}</span>}
              <span className="block text-xs text-subtle">{t("since", { date: formatDate(m.price.effective_from, { locale, timeZone: "UTC" }) })}</span>
            </span>
          ) : (
            <StatusBadge tone="warning" label={t("noPrice")} />
          )}
        </dd>
        <dt className="text-muted">{t("turns")}</dt>
        <dd className="tabular-nums text-default">
          {m.usage.turns > 0 && m.model ? (
            <Link className="underline" href={tracesFor({ model: m.model, days })} aria-label={t("turnsLink", { count: m.usage.turns, model: m.model })}>
              {formatNumber(m.usage.turns, { locale })}
            </Link>
          ) : (
            formatNumber(m.usage.turns, { locale })
          )}
        </dd>
        <dt className="text-muted">{t("tokens")}</dt>
        <dd className="tabular-nums text-default">{t("tokensValue", { in: formatNumber(m.usage.tokens_in, { locale }), out: formatNumber(m.usage.tokens_out, { locale }) })}</dd>
        <dt className="text-muted">{t("errors")}</dt>
        <dd className={m.usage.errors > 0 ? "tabular-nums text-danger-fg" : "tabular-nums text-default"}>{formatNumber(m.usage.errors, { locale })}</dd>
      </dl>
    </Card>
  );
}

function PriceHistory({ known, onAdded }: { known: string[]; onAdded: (message: string) => void }) {
  const t = useTranslations("admin.ai.models");
  const locale = useLocale() as AppLocale;
  const perM = usePerM();
  const [model, setModel] = useState("");
  const [adding, setAdding] = useState(false);
  const prices = usePrices(model);
  const today = utcDay(new Date());

  const columns = useMemo<ColumnDef<AIOpsPrice>[]>(
    () => [
      { id: "model", header: t("col.model"), enableSorting: false, cell: ({ row }) => <Code>{row.original.model}</Code> },
      {
        id: "from",
        header: t("col.from"),
        enableSorting: false,
        cell: ({ row }) => (
          <span className="flex flex-wrap items-center gap-2">
            {formatDate(row.original.effective_from, { locale, timeZone: "UTC" })}
            {row.original.effective_from > today && <StatusBadge tone="info" label={t("upcoming")} />}
          </span>
        ),
      },
      { id: "input", header: t("col.input"), enableSorting: false, cell: ({ row }) => <span className="tabular-nums">{perM(row.original.input_per_mtok, row.original.currency)}</span> },
      { id: "cached", header: t("col.cached"), enableSorting: false, cell: ({ row }) => <span className="tabular-nums">{perM(row.original.cached_per_mtok, row.original.currency)}</span> },
      { id: "output", header: t("col.output"), enableSorting: false, cell: ({ row }) => <span className="tabular-nums">{perM(row.original.output_per_mtok, row.original.currency)}</span> },
    ],
    [t, locale, perM, today],
  );

  const choices = useMemo(() => {
    const names = new Set([...known, ...(prices.data ?? []).map((p) => p.model)]);
    if (model) names.add(model);
    return [...names].sort();
  }, [known, prices.data, model]);

  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-default">{t("historyTitle")}</h2>
          <p className="text-sm text-muted">{t("historyHelp")}</p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <div className="w-56">
            <Field label={t("filterModel")}>
              <Select value={model || "all"} onValueChange={(v) => setModel(v === "all" ? "" : v)} options={[{ value: "all", label: t("allModels") }, ...choices.map((m) => ({ value: m, label: m }))]} />
            </Field>
          </div>
          <Button onClick={() => setAdding(true)}>{t("add.label")}</Button>
        </div>
      </div>
      <DataTable
        caption={t("historyTitle")}
        data={prices.data ?? []}
        columns={columns}
        getRowId={(p) => String(p.id)}
        loading={prices.isPending}
        error={prices.error}
        onRetry={() => void prices.refetch()}
        empty={<EmptyState title={t("noPrices")} description={t("noPricesHelp")} />}
        renderCard={(p) => (
          <div className="space-y-1 text-sm">
            <Code>{p.model}</Code>
            <span className="block text-xs text-muted">
              {formatDate(p.effective_from, { locale, timeZone: "UTC" })} · {t("inOut", { in: perM(p.input_per_mtok, p.currency), out: perM(p.output_per_mtok, p.currency) })}
            </span>
          </div>
        )}
      />
      {adding && <AddPriceDialog known={choices} initialModel={model} onClose={() => setAdding(false)} onDone={onAdded} />}
    </section>
  );
}

function AddPriceDialog({ known, initialModel, onClose, onDone }: { known: string[]; initialModel: string; onClose: () => void; onDone: (message: string) => void }) {
  const t = useTranslations("admin.ai.models.add");
  const tu = useTranslations("ui");
  const add = useAddPrice();
  const [v, setV] = useState<PriceInput>({ model: initialModel, effective_from: utcDay(new Date()), currency: "USD", input_per_mtok: "", cached_per_mtok: "", output_per_mtok: "" });
  const [errors, setErrors] = useState<Partial<Record<PriceField, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const set = (k: PriceField) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setV((x) => ({ ...x, [k]: e.target.value }));
    setErrors((x) => ({ ...x, [k]: undefined }));
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const local = checkPrice(v);
    if (Object.keys(local).length > 0) return setErrors(Object.fromEntries(Object.entries(local).map(([k, m]) => [k, t(`error.${m}`)])));
    try {
      const row = await add.mutateAsync(v);
      onDone(t("done", { model: row.model, date: row.effective_from }));
      onClose();
    } catch (err) {
      const apiErr = toApiError(err);
      if (apiErr.status === 409) return setErrors({ effective_from: t("error.exists") });
      const byField: Partial<Record<PriceField, string>> = {};
      for (const f of PRICE_FIELDS) {
        const m = apiErr.fieldError(f);
        if (m) byField[f] = m;
      }
      if (Object.keys(byField).length > 0) return setErrors(byField);
      setFormError(apiErr.status === 403 ? t("error.forbidden") : (ownMessage(err) ?? tu(`error.message.${apiErr.kind}`)));
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && !add.isPending && onClose()}>
      <DialogContent
        title={t("title")}
        description={t("body")}
        footer={
          <>
            <Button variant="secondary" onClick={onClose} disabled={add.isPending}>
              {t("cancel")}
            </Button>
            <Button type="submit" form="add-price" loading={add.isPending}>
              {t("submit")}
            </Button>
          </>
        }
      >
        <form id="add-price" onSubmit={submit} noValidate className="grid gap-3 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Field label={t("model")} helper={t("modelHelp")} error={errors.model} required>
              <Input dir="ltr" list="known-models" maxLength={MAX_MODEL} autoComplete="off" value={v.model} onChange={set("model")} />
            </Field>
            <datalist id="known-models">
              {known.map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
          </div>
          <Field label={t("from")} helper={t("fromHelp")} error={errors.effective_from} required>
            <Input type="date" dir="ltr" value={v.effective_from} onChange={set("effective_from")} />
          </Field>
          <Field label={t("currency")} error={errors.currency} required>
            <Input dir="ltr" maxLength={3} autoComplete="off" value={v.currency} onChange={set("currency")} />
          </Field>
          <Field label={t("input")} helper={t("perMHelp")} error={errors.input_per_mtok} required>
            <Input dir="ltr" inputMode="decimal" autoComplete="off" value={v.input_per_mtok} onChange={set("input_per_mtok")} />
          </Field>
          <Field label={t("output")} helper={t("perMHelp")} error={errors.output_per_mtok} required>
            <Input dir="ltr" inputMode="decimal" autoComplete="off" value={v.output_per_mtok} onChange={set("output_per_mtok")} />
          </Field>
          <Field label={t("cached")} helper={t("cachedHelp")} error={errors.cached_per_mtok}>
            <Input dir="ltr" inputMode="decimal" autoComplete="off" value={v.cached_per_mtok} onChange={set("cached_per_mtok")} />
          </Field>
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

/* ── SCR-ADM-024 Tools ────────────────────────────────────────────────────── */

const EFFECT_TONE: Record<string, Tone> = { none: "neutral", session: "neutral", low: "info", contact_share: "warning", booking: "warning", financial: "danger" };

export function AiToolsPage() {
  const t = useTranslations("admin.ai.tools");
  const locale = useLocale() as AppLocale;
  const search = useSearchParams();
  const setParams = useSetParams();
  const days = readDays(search.get("days"), OPS_DAYS, 7);
  const tools = useTools(days);

  const effect = (s: string) => (SIDE_EFFECTS as readonly string[]).includes(s) ? t(`effect.${s}` as "effect.none") : s;

  const columns = useMemo<ColumnDef<AIOpsTool>[]>(
    () => [
      {
        id: "name",
        header: t("col.name"),
        enableSorting: false,
        cell: ({ row }) => (
          <span className="block min-w-0">
            <Code>{row.original.name}</Code>
            {row.original.parameters.length > 0 && (
              <span className="block text-xs text-subtle">
                {t("params")} <Code>{row.original.parameters.join(", ")}</Code>
              </span>
            )}
          </span>
        ),
      },
      {
        id: "effect",
        header: t("col.effect"),
        enableSorting: false,
        cell: ({ row }) => (
          <span className="flex flex-wrap gap-1">
            <StatusBadge tone={EFFECT_TONE[row.original.side_effect] ?? "neutral"} label={effect(row.original.side_effect)} />
            {row.original.requires_confirmation && <StatusBadge tone="info" label={t("confirms")} />}
          </span>
        ),
      },
      {
        id: "switch",
        header: t("col.switch"),
        enableSorting: false,
        cell: ({ row }) => (
          <span className="flex flex-wrap items-center gap-1">
            <StatusBadge tone={row.original.enabled ? "success" : "neutral"} label={row.original.enabled ? t("on") : t("off")} />
            {row.original.flag ? <Code>{row.original.flag}</Code> : <span className="text-xs text-subtle">{t("always")}</span>}
          </span>
        ),
      },
      {
        id: "markets",
        header: t("col.markets"),
        enableSorting: false,
        cell: ({ row }) => <span className="text-sm text-muted">{row.original.markets.length ? <span dir="ltr">{row.original.markets.join(", ")}</span> : t("allMarkets")}</span>,
      },
      {
        id: "timeout",
        header: t("col.timeout"),
        enableSorting: false,
        cell: ({ row }) => <span className="tabular-nums text-sm text-muted">{t("seconds", { n: formatNumber(row.original.timeout_ms / 1000, { locale, maximumFractionDigits: 1 }) })}</span>,
      },
      { id: "calls", header: t("col.calls"), enableSorting: false, cell: ({ row }) => <Outcomes calls={row.original.calls} /> },
    ],
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `effect` derives from `t`
    [t, locale],
  );

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <Header title={t("title")} subtitle={t("subtitle")}>
        <PeriodSelect value={days} choices={OPS_DAYS} onChange={(d) => setParams({ days: d === 7 ? null : String(d) })} />
      </Header>
      <DataTable
        caption={t("caption")}
        data={tools.data?.results ?? []}
        columns={columns}
        getRowId={(x) => x.name}
        loading={tools.isPending}
        error={tools.error}
        onRetry={() => void tools.refetch()}
        empty={<EmptyState title={t("empty")} />}
        renderCard={(x) => (
          <div className="space-y-1">
            <Code>{x.name}</Code>
            <span className="flex flex-wrap gap-1">
              <StatusBadge tone={EFFECT_TONE[x.side_effect] ?? "neutral"} label={effect(x.side_effect)} />
              <StatusBadge tone={x.enabled ? "success" : "neutral"} label={x.enabled ? t("on") : t("off")} />
              {x.requires_confirmation && <StatusBadge tone="info" label={t("confirms")} />}
            </span>
            <Outcomes calls={x.calls} />
          </div>
        )}
      />
    </div>
  );
}

function Outcomes({ calls }: { calls: Record<string, number> }) {
  const t = useTranslations("admin.ai.tools");
  const locale = useLocale() as AppLocale;
  const list = callOutcomes(calls);
  if (list.length === 0) return <span className="text-sm text-subtle">{t("noCalls")}</span>;
  return (
    <ul className="flex flex-wrap gap-x-3 gap-y-0.5 text-xs">
      {list.map(([outcome, n]) => (
        <li key={outcome}>
          <Code>{outcome}</Code> <span className="tabular-nums text-default">{formatNumber(n, { locale })}</span>
        </li>
      ))}
    </ul>
  );
}
