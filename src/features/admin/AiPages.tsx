"use client";

/**
 * FE-ADMIN-005 AI console: SCR-ADM-020 overview and SCR-ADM-021 traces (`admin.ai.ops`: super and AI
 * admins), SCR-ADM-026 costs (`admin.ai.costs`: super, ops, AI and billing admins) and SCR-ADM-027 kill
 * switches (`admin.ai.kill_switch`: super, ops and AI admins). Replaces the legacy cost page, whose figures
 * were 24-hour token estimates and whose "Save limits" saved nothing.
 *
 * Traces hold no message text and no person (the conversation is a keyed hash), so nothing here shows
 * what anybody wrote. Periods are UTC days ending today, like the backend's. Model, prompt and error
 * names are the backend's identifiers and are shown as sent.
 */
import type { ColumnDef } from "@tanstack/react-table";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Checkbox, RadioGroup } from "@/components/ui/Choice";
import { DataTable } from "@/components/ui/DataTable";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Input, Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatTile } from "@/components/ui/StatTile";
import { StatusBadge, type Tone } from "@/components/ui/StatusBadge";
import { Alert, Card } from "@/components/ui/Surface";
import { Tabs, TabsContent, TabsList, TabsTrigger, useTabParam } from "@/components/ui/Tabs";
import { toApiError } from "@/lib/api/errors";
import { formatDate, formatDateTime, formatNumber, formatRelative, formatZoneName, type AppLocale } from "@/lib/format";
import { useCan } from "@/lib/permissions/react";
import { useSession } from "@/lib/session/use-session";
import { cn } from "@/lib/utils";
import {
  COST_DAYS,
  GROUNDING,
  KILL_PAGE,
  MAX_KILL_REASON,
  OPS_DAYS,
  ROUTES,
  TRACE_PAGE,
  costDays,
  formatCost,
  percent,
  readDays,
  readTraceFilters,
  traceFilterQuery,
  useAiCosts,
  useKillSwitches,
  useMarketOptions,
  useOpsOverview,
  useReleaseStop,
  useStopAi,
  useTrace,
  useTraces,
  type ActiveStop,
  type AiTrace,
  type Breakdown,
  type KillSwitch,
  type ScopeEnum,
  type TraceFilters,
} from "./ai-api";
import { OrgPicker } from "./OrgPicker";
import { Pager } from "./Pager";

/* ── Shared ───────────────────────────────────────────────────────────────── */

export function Header({ title, subtitle, children }: { title: string; subtitle: string; children?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold text-default">{title}</h1>
        <p className="mt-1 text-sm text-muted">{subtitle}</p>
      </div>
      {children}
    </div>
  );
}

export function Notice({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="rounded-card border border-default bg-surface px-4 py-3 text-sm text-default">
      {children}
    </p>
  );
}

/** Period choice kept in `?days=`. */
export function PeriodSelect({ value, choices, onChange }: { value: number; choices: readonly number[]; onChange: (days: number) => void }) {
  const t = useTranslations("admin.ai.period");
  return (
    <div className="w-48">
      <Field label={t("label")}>
        <Select
          value={String(value)}
          onValueChange={(v) => onChange(Number(v))}
          options={choices.map((d) => ({
            value: String(d),
            label: d === 1 ? t("today") : t("last", { count: d }),
          }))}
        />
      </Field>
    </div>
  );
}

/** Replace some address parameters, dropping empty ones. */
export function useSetParams() {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  return (next: Record<string, string | null>) => {
    const q = new URLSearchParams(search.toString());
    for (const [k, v] of Object.entries(next)) {
      if (v) q.set(k, v);
      else q.delete(k);
    }
    const s = q.toString();
    router.replace(`${pathname}${s ? `?${s}` : ""}`);
  };
}

/** Milliseconds as "850 ms" or "1.2 s". */
export function useDuration() {
  const t = useTranslations("admin.ai.unit");
  const locale = useLocale() as AppLocale;
  return (ms: number | null | undefined) =>
    ms == null
      ? "—"
      : ms < 1000
        ? t("ms", { n: formatNumber(ms, { locale }) })
        : t("s", {
            n: formatNumber(ms / 1000, { locale, maximumFractionDigits: 1 }),
          });
}

const ROUTE_TONE: Record<string, Tone> = {
  llm: "ai",
  direct: "neutral",
  confirmation: "info",
  cache: "success",
  guard_blocked: "danger",
  throttled: "warning",
  stopped: "danger",
};
const GROUNDING_TONE: Record<string, Tone> = {
  passed: "success",
  corrected: "info",
  fallback: "warning",
  error: "danger",
  blocked: "danger",
  skipped: "neutral",
};

function RouteBadge({ route }: { route: string }) {
  const t = useTranslations("admin.ai.route");
  return <StatusBadge tone={ROUTE_TONE[route] ?? "neutral"} label={t.has(route) ? t(route as "llm") : route || "—"} />;
}

function GroundingBadge({ result }: { result: string }) {
  const t = useTranslations("admin.ai.grounding");
  if (!result) return null;
  return <StatusBadge tone={GROUNDING_TONE[result] ?? "neutral"} label={t.has(result) ? t(result as "passed") : result} />;
}

/**
 * An identifier from the backend (model, prompt, error code), kept left-to-right. It breaks inside a word only
 * when it can't fit at all (UX-AUD-075). No `<wbr>`: browsers put a space there in the accessible name.
 */
export function Code({ children }: { children: ReactNode }) {
  return (
    <span dir="ltr" className="break-words font-mono text-xs">
      {children}
    </span>
  );
}

/* ── SCR-ADM-020 Overview ─────────────────────────────────────────────────── */

export function AiOverviewPage() {
  const t = useTranslations("admin.ai.overview");
  const locale = useLocale() as AppLocale;
  const search = useSearchParams();
  const setParams = useSetParams();
  const days = readDays(search.get("days"), OPS_DAYS, 7);
  const q = useOpsOverview(days);
  const duration = useDuration();
  const n = (v: number) => formatNumber(v, { locale });
  const d = q.data;
  const share = (part: number) => {
    const p = d ? percent(part, d.turns) : null;
    return p === null ? undefined : t("ofTurns", { percent: n(p) });
  };
  /** The share, and a way to the turns counted (UX-AUD-074). */
  const turnsHint = (part: number, filter: Partial<TraceFilters>, name: string) =>
    part === 0 ? (
      share(part)
    ) : (
      <>
        {share(part)} ·{" "}
        <Link
          href={`/admin/ai/traces${traceFilterQuery({ days, ...filter })}`}
          aria-label={`${t("seeTurns")}: ${name}`}
          className="font-medium text-brand-fg underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          {t("seeTurns")}
        </Link>
      </>
    );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Header title={t("title")} subtitle={t("subtitle")}>
        <PeriodSelect value={days} choices={OPS_DAYS} onChange={(v) => setParams({ days: v === 7 ? null : String(v) })} />
      </Header>

      {q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <>
          {d && d.active_kill_switches.length > 0 && <ActiveStops stops={d.active_kill_switches} />}

          <section aria-label={t("figures")}>
            <ul className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              <li>
                <StatTile
                  className="h-full"
                  loading={!d}
                  label={t("turns")}
                  value={d ? n(d.turns) : ""}
                  hint={
                    d
                      ? t("modelTurns", {
                          count: d.model_turns,
                          shown: n(d.model_turns),
                        })
                      : undefined
                  }
                />
              </li>
              <li>
                <StatTile
                  className={cn("h-full", d && d.failed_turns > 0 && "border-warning-border")}
                  loading={!d}
                  label={t("failed")}
                  value={d ? n(d.failed_turns) : ""}
                  hint={d ? turnsHint(d.failed_turns, { failed: true }, t("failed")) : undefined}
                />
              </li>
              <li>
                <StatTile className="h-full" loading={!d} label={t("fallback")} value={d ? n(d.fallback_turns) : ""} hint={d ? turnsHint(d.fallback_turns, { fallback: true }, t("fallback")) : undefined} />
              </li>
              <li>
                <StatTile
                  className="h-full"
                  loading={!d}
                  label={t("latency")}
                  value={d ? duration(d.latency_ms.p50) : ""}
                  hint={
                    d
                      ? t("latencyHint", {
                          p95: duration(d.latency_ms.p95),
                          max: duration(d.latency_ms.max),
                        })
                      : undefined
                  }
                />
              </li>
              <li>
                <StatTile
                  className="h-full"
                  loading={!d}
                  label={t("tokens")}
                  value={d ? n(d.tokens_in + d.tokens_out) : ""}
                  hint={
                    d
                      ? t("tokensHint", {
                          in: n(d.tokens_in),
                          out: n(d.tokens_out),
                        })
                      : undefined
                  }
                />
              </li>
              <li className="col-span-2 xl:col-span-3">
                <StatTile
                  className={cn("h-full", d && d.unpriced_turns > 0 && "border-warning-border")}
                  loading={!d}
                  label={t("cost")}
                  value={d ? (d.cost.length === 0 ? t("noCost") : d.cost.map((c) => formatCost(c.total, c.currency, locale)).join(" · ")) : ""}
                  hint={
                    d
                      ? d.unpriced_turns > 0
                        ? t("unpriced", {
                            count: d.unpriced_turns,
                            shown: n(d.unpriced_turns),
                          })
                        : t("costHint")
                      : undefined
                  }
                />
              </li>
            </ul>
          </section>

          <div className="grid gap-4 md:grid-cols-2">
            <BreakdownCard title={t("byRoute")} data={d?.by_route} total={d?.turns ?? 0} param="route" days={days} label={(k) => <RouteBadge route={k} />} />
            <BreakdownCard
              title={t("byGrounding")}
              data={d?.grounding}
              total={d?.turns ?? 0}
              param="grounding"
              days={days}
              label={(k) => (k ? <GroundingBadge result={k} /> : t("notChecked"))}
            />
            <BreakdownCard title={t("byModel")} data={d?.by_model} total={d?.turns ?? 0} param="model" days={days} label={(k) => (k ? <Code>{k}</Code> : t("noModel"))} />
            <BreakdownCard title={t("byPrompt")} data={d?.by_prompt} total={d?.turns ?? 0} param="prompt" days={days} label={(k) => (k ? <Code>{k}</Code> : t("noPrompt"))} />
            <BreakdownCard
              title={t("byError")}
              data={d ? Object.fromEntries(Object.entries(d.errors).filter(([k]) => k !== "")) : undefined}
              total={d?.turns ?? 0}
              param="error"
              days={days}
              label={(k) => <Code>{k}</Code>}
              empty={t("noErrors")}
            />
          </div>
        </>
      )}
    </div>
  );
}

function useStopTarget() {
  const t = useTranslations("admin.ai.stops");
  return (s: { scope: string; market?: string | null; market_id?: string | null; organization?: string | null; organization_id?: string | null; organization_name?: string | null }) => {
    const market = s.market ?? s.market_id;
    const org = s.organization ?? s.organization_id;
    if (s.scope === "platform") return t("target.platform");
    if (s.scope === "market") return t("target.market", { market: market ?? "—" });
    return t("target.organization", { id: s.organization_name || org || "—" });
  };
}

function ActiveStops({ stops }: { stops: ActiveStop[] }) {
  const t = useTranslations("admin.ai.overview");
  const canKill = useCan("admin.ai.kill_switch");
  const target = useStopTarget();
  return (
    <Alert tone="danger" title={t("stopped", { count: stops.length })}>
      <ul className="mt-1 space-y-1">
        {stops.map((s) => (
          <li key={s.id}>
            <span className="font-medium">{target(s)}</span>
            {s.reason && (
              <>
                {" — "}
                <bdi>{s.reason}</bdi>
              </>
            )}
          </li>
        ))}
      </ul>
      {canKill && (
        <Link href="/admin/ai/kill-switches" className="mt-2 inline-block font-medium underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
          {t("manageStops")}
        </Link>
      )}
    </Alert>
  );
}

function BreakdownCard({
  title,
  data,
  total,
  param,
  days,
  label,
  empty,
}: {
  title: string;
  data: Breakdown | undefined;
  total: number;
  param: "route" | "grounding" | "model" | "prompt" | "error";
  days: number;
  label: (key: string) => ReactNode;
  empty?: string;
}) {
  const t = useTranslations("admin.ai.overview");
  const locale = useLocale() as AppLocale;
  const rows = data ? Object.entries(data).sort((a, b) => b[1] - a[1]) : [];
  const id = `ai-${param}`;
  return (
    <Card className="p-4">
      <h2 id={id} className="text-base font-semibold text-default">
        {title}
      </h2>
      {!data ? (
        <Skeleton className="mt-3 h-24 w-full" />
      ) : rows.length === 0 ? (
        <p className="mt-3 text-sm text-muted">{empty ?? t("none")}</p>
      ) : (
        <ul aria-labelledby={id} className="mt-3 space-y-2">
          {rows.map(([key, count]) => {
            const p = percent(count, total) ?? 0;
            const text = (
              <span className="flex items-center justify-between gap-3 text-sm">
                <span className="min-w-0 text-default">{label(key)}</span>
                <span className="shrink-0 tabular-nums text-muted">
                  {formatNumber(count, { locale })} · {formatNumber(p, { locale })}%
                </span>
              </span>
            );
            return (
              <li key={key || "(none)"}>
                {key ? (
                  <Link
                    href={`/admin/ai/traces${traceFilterQuery({ days: days as TraceFilters["days"], [param]: key })}`}
                    className="block rounded hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                  >
                    {text}
                  </Link>
                ) : (
                  text
                )}
                <div aria-hidden className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-brand-solid" style={{ width: `${Math.max(p, count > 0 ? 1 : 0)}%` }} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

/* ── SCR-ADM-021 Traces ───────────────────────────────────────────────────── */

export function AiTracesPage() {
  const t = useTranslations("admin.ai.traces");
  const locale = useLocale() as AppLocale;
  const { data: session } = useSession();
  const timeZone = session?.timeZone ?? undefined;
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const filters = readTraceFilters(search);
  const traces = useTraces(filters);
  const duration = useDuration();
  const update = (next: Partial<TraceFilters>) => router.replace(`${pathname}${traceFilterQuery({ ...filters, page: 1, ...next })}`);
  // The filters go along, so "Back to traces" returns to the same list.
  const query = traceFilterQuery(filters);
  const href = (tr: AiTrace) => `/admin/ai/traces/${encodeURIComponent(tr.id)}${query}`;
  const cost = (tr: AiTrace) => (tr.pricing === "priced" ? formatCost(tr.cost, tr.currency, locale) : tr.pricing === "unpriced" ? t("unpriced") : "—");

  const columns = useMemo<ColumnDef<AiTrace>[]>(
    () => [
      {
        id: "time",
        header: t("col.time"),
        enableSorting: false,
        cell: ({ row }) => (
          <Link href={href(row.original)} className="font-medium text-default hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
            <time
              dateTime={row.original.created_at}
              title={formatDateTime(row.original.created_at, {
                locale,
                timeZone,
              })}
            >
              {formatRelative(row.original.created_at, { locale, timeZone })}
            </time>
          </Link>
        ),
      },
      {
        id: "route",
        header: t("col.route"),
        enableSorting: false,
        cell: ({ row }) => <RouteBadge route={row.original.route} />,
      },
      {
        id: "model",
        header: t("col.model"),
        enableSorting: false,
        cell: ({ row }) => (
          <span className="block text-sm">
            {row.original.model ? <Code>{row.original.model}</Code> : <span className="text-subtle">—</span>}
            {row.original.prompt_name && (
              <span className="block text-xs text-muted">
                <Code>
                  {row.original.prompt_name}
                  {row.original.prompt_version != null ? ` v${row.original.prompt_version}` : ""}
                </Code>
              </span>
            )}
          </span>
        ),
      },
      {
        id: "tokens",
        header: t("col.tokens"),
        enableSorting: false,
        meta: { align: "end" },
        cell: ({ row }) => (
          <span className="text-sm tabular-nums">
            {formatNumber(row.original.tokens_in + row.original.tokens_out, {
              locale,
            })}
          </span>
        ),
      },
      {
        id: "cost",
        header: t("col.cost"),
        enableSorting: false,
        meta: { align: "end" },
        cell: ({ row }) => <span className="text-sm tabular-nums">{cost(row.original)}</span>,
      },
      {
        id: "latency",
        header: t("col.latency"),
        enableSorting: false,
        meta: { align: "end" },
        cell: ({ row }) => <span className="text-sm tabular-nums">{duration(row.original.latency_ms)}</span>,
      },
      {
        id: "checks",
        header: t("col.checks"),
        enableSorting: false,
        cell: ({ row }) => <Checks trace={row.original} />,
      },
    ],
    // href, cost and duration only read the values listed here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, locale, timeZone, query],
  );

  const pages = traces.data ? Math.max(1, Math.ceil(traces.data.count / TRACE_PAGE)) : 1;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Header title={t("title")} subtitle={t("subtitle")} />

      <Card className="p-4">
        <TraceFilterForm key={`${filters.model}|${filters.prompt}|${filters.error}`} filters={filters} organizationName={traces.data?.results.find((r) => r.organization_id === filters.organization)?.organization_name} update={update} onClear={() => router.replace(pathname)} />
      </Card>

      <p className="text-sm text-muted" aria-live="polite">
        {traces.data
          ? t("count", {
              count: traces.data.count,
              shown: formatNumber(traces.data.count, { locale }),
            })
          : " "}
      </p>
      <DataTable
        caption={t("title")}
        data={traces.data?.results ?? []}
        columns={columns}
        getRowId={(r) => r.id}
        loading={traces.isPending}
        error={traces.error}
        onRetry={() => void traces.refetch()}
        empty={<EmptyState title={t("empty")} description={t("emptyHelp")} />}
        renderCard={(r) => (
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <Link href={href(r)} className="font-medium text-default hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                {formatRelative(r.created_at, { locale, timeZone })}
              </Link>
              <RouteBadge route={r.route} />
            </div>
            {r.model && (
              <p className="text-sm text-muted">
                <Code>{r.model}</Code>
              </p>
            )}
            <p className="text-xs text-muted">
              {t("cardFigures", {
                tokens: formatNumber(r.tokens_in + r.tokens_out, { locale }),
                cost: cost(r),
                latency: duration(r.latency_ms),
              })}
            </p>
            <Checks trace={r} />
          </div>
        )}
      />
      <Pager page={filters.page} pages={pages} onPage={(page) => router.replace(`${pathname}${traceFilterQuery({ ...filters, page })}`)} />
    </div>
  );
}

function TraceFilterForm({ filters, organizationName, update, onClear }: { filters: TraceFilters; organizationName?: string | null; update: (next: Partial<TraceFilters>) => void; onClear: () => void }) {
  const t = useTranslations("admin.ai.traces");
  const tr = useTranslations("admin.ai.route");
  const tg = useTranslations("admin.ai.grounding");
  // Typed text applies on "Apply"; the key on this form resets it when the address changes.
  const [text, setText] = useState({
    model: filters.model,
    prompt: filters.prompt,
    error: filters.error,
  });
  const apply = (e: FormEvent) => {
    e.preventDefault();
    update({
      model: text.model.trim(),
      prompt: text.prompt.trim(),
      error: text.error.trim(),
    });
  };
  return (
    <form onSubmit={apply} className="space-y-3" aria-label={t("filters")}>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label={t("period")}>
          <Select
            value={String(filters.days)}
            onValueChange={(v) => update({ days: Number(v) as TraceFilters["days"] })}
            options={OPS_DAYS.map((d) => ({
              value: String(d),
              label: d === 1 ? t("today") : t("last", { count: d }),
            }))}
          />
        </Field>
        <Field label={t("route")}>
          <Select
            value={filters.route || "all"}
            onValueChange={(v) => update({ route: v === "all" ? "" : v })}
            options={[{ value: "all", label: t("all") }, ...ROUTES.map((r) => ({ value: r, label: tr(r) }))]}
          />
        </Field>
        <Field label={t("groundingLabel")}>
          <Select
            value={filters.grounding || "all"}
            onValueChange={(v) => update({ grounding: v === "all" ? "" : v })}
            options={[{ value: "all", label: t("all") }, ...GROUNDING.map((g) => ({ value: g, label: tg(g) }))]}
          />
        </Field>
        <div className="flex flex-col justify-end gap-1 pb-1">
          <Checkbox label={t("failedOnly")} checked={filters.failed} onChange={(e) => update({ failed: e.target.checked })} />
          <Checkbox label={t("fallbackOnly")} checked={filters.fallback} onChange={(e) => update({ fallback: e.target.checked })} />
        </div>
        <Field label={t("model")}>
          <Input dir="ltr" maxLength={80} value={text.model} onChange={(e) => setText({ ...text, model: e.target.value })} />
        </Field>
        <Field label={t("prompt")}>
          <Input dir="ltr" maxLength={80} value={text.prompt} onChange={(e) => setText({ ...text, prompt: e.target.value })} />
        </Field>
        <Field label={t("error")}>
          <Input dir="ltr" maxLength={80} value={text.error} onChange={(e) => setText({ ...text, error: e.target.value })} />
        </Field>
        <div className="flex items-end gap-2 pb-0.5">
          <Button type="submit" variant="secondary">
            {t("apply")}
          </Button>
          <Button type="button" variant="ghost" onClick={onClear}>
            {t("clear")}
          </Button>
        </div>
      </div>
      {(["organization", "conversation"] as const).map(
        (k) =>
          filters[k] && (
            <p key={k} className="text-sm text-muted">
              {t(`${k}Filter`)} {k === "organization" && organizationName ? <bdi className="text-default">{organizationName}</bdi> : <Code>{filters[k]}</Code>}{" "}
              <button type="button" className="underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus" onClick={() => update({ [k]: "" })}>
                {t("removeFilter")}
              </button>
            </p>
          ),
      )}
    </form>
  );
}

function Checks({ trace }: { trace: AiTrace }) {
  const t = useTranslations("admin.ai.traces");
  return (
    <span className="flex flex-wrap items-center gap-1">
      <GroundingBadge result={trace.grounding_result} />
      {trace.fallback_used && <StatusBadge tone="warning" label={t("fallback")} />}
      {trace.guard_results.length > 0 && <StatusBadge tone="danger" label={t("guarded")} />}
      {trace.error && <StatusBadge tone="danger" label={t("failed")} />}
    </span>
  );
}

/* ── SCR-ADM-021 Trace detail ─────────────────────────────────────────────── */

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 py-2 sm:grid-cols-3 sm:gap-4">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="min-w-0 text-sm text-default sm:col-span-2">{children}</dd>
    </div>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Card className="p-4">
      <h2 className="text-base font-semibold text-default">{title}</h2>
      <dl className="mt-2 divide-y divide-default">{children}</dl>
    </Card>
  );
}

export function AiTraceDetailPage({ id }: { id: string }) {
  const t = useTranslations("admin.ai.trace");
  const locale = useLocale() as AppLocale;
  const { data: session } = useSession();
  const timeZone = session?.timeZone ?? undefined;
  const search = useSearchParams();
  const q = useTrace(id);
  const duration = useDuration();
  const canOrgs = useCan("admin.orgs.read");
  const canListings = useCan("admin.listings.lifecycle");
  const n = (v: number) => formatNumber(v, { locale });
  const dash = <span className="text-subtle">—</span>;

  const back = (
    <Link
      href={`/admin/ai/traces${traceFilterQuery(readTraceFilters(search))}`}
      className="inline-flex min-h-6 items-center gap-1 text-sm text-muted hover:text-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
      {t("back")}
    </Link>
  );
  if (q.isPending) return <Skeleton className="mx-auto h-96 max-w-4xl" />;
  if (q.isError)
    return (
      <div className="mx-auto max-w-4xl space-y-4">
        {back}
        <ErrorState headingLevel={1} error={q.error} onRetry={() => void q.refetch()} />
      </div>
    );
  const tr = q.data;

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      {back}
      <div>
        <h1 className="text-2xl font-semibold text-default">{t("title")}</h1>
        <p className="mt-1 text-sm text-muted">
          <time dateTime={tr.created_at}>{formatDateTime(tr.created_at, { locale, timeZone })}</time> · {t("noText")}
        </p>
      </div>

      <Section title={t("turn")}>
        <Row label={t("route")}>
          <RouteBadge route={tr.route} />
        </Row>
        <Row label={t("intent")}>{tr.intent ? <Code>{tr.intent}</Code> : dash}</Row>
        <Row label={t("interactive")}>{tr.interactive ? t("yes") : t("no")}</Row>
        <Row label={t("conversation")}>
          {tr.conversation_ref ? (
            <Link href={`/admin/ai/traces${traceFilterQuery({ conversation: tr.conversation_ref, days: 30 })}`} className="hover:underline">
              <Code>{tr.conversation_ref}</Code>
            </Link>
          ) : (
            dash
          )}
        </Row>
        <Row label={t("organization")}>
          {tr.organization_id ? (
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
              {canOrgs ? (
                <Link href={`/admin/organizations/${encodeURIComponent(tr.organization_id)}`} className="underline underline-offset-2">
                  <bdi>{tr.organization_name || tr.organization_id}</bdi>
                </Link>
              ) : (
                <bdi>{tr.organization_name || tr.organization_id}</bdi>
              )}
              <Link href={`/admin/ai/traces${traceFilterQuery({ organization: tr.organization_id, days: 30 })}`} className="text-xs text-muted underline">
                {t("orgTraces")}
              </Link>
            </span>
          ) : (
            t("noOrganization")
          )}
        </Row>
      </Section>

      <Section title={t("model")}>
        <Row label={t("prompt")}>
          {tr.prompt_name ? (
            <Code>
              {tr.prompt_name}
              {tr.prompt_version != null ? ` v${tr.prompt_version}` : ""}
              {tr.prompt_digest ? ` · ${tr.prompt_digest}` : ""}
            </Code>
          ) : (
            dash
          )}
        </Row>
        <Row label={t("provider")}>{tr.provider || tr.model ? <Code>{[tr.provider, tr.model].filter(Boolean).join(" · ")}</Code> : dash}</Row>
        <Row label={t("calls")}>{n(tr.llm_calls)}</Row>
        <Row label={t("fallback")}>{tr.fallback_used ? <StatusBadge tone="warning" label={t("fallbackUsed")} /> : t("no")}</Row>
      </Section>

      <Section title={t("usage")}>
        <Row label={t("tokens")}>
          {t("tokensValue", {
            in: n(tr.tokens_in),
            out: n(tr.tokens_out),
            cached: n(tr.cached_tokens),
          })}
        </Row>
        <Row label={t("cost")}>{tr.pricing === "priced" ? formatCost(tr.cost, tr.currency, locale) : tr.pricing === "unpriced" ? t("unpriced") : t("noCalls")}</Row>
        <Row label={t("latency")}>{duration(tr.latency_ms)}</Row>
      </Section>

      <Section title={t("checks")}>
        <Row label={t("grounding")}>
          {tr.grounding_result ? (
            <span className="flex flex-wrap items-center gap-2">
              <GroundingBadge result={tr.grounding_result} />
              {tr.grounding_codes.map((c) => (
                <Code key={c}>{c}</Code>
              ))}
            </span>
          ) : (
            t("notChecked")
          )}
        </Row>
        <Row label={t("guards")}>
          {tr.guard_results.length === 0 ? (
            t("noGuards")
          ) : (
            <ul className="space-y-1">
              {tr.guard_results.map((g, i) => (
                <li key={i}>
                  <Code>
                    {g.stage ?? "?"}: {g.reason ?? ""}
                  </Code>
                </li>
              ))}
            </ul>
          )}
        </Row>
        <Row label={t("error")}>{tr.error ? <Code>{tr.error}</Code> : t("noError")}</Row>
        <Row label={t("citations")}>
          {tr.citations.length === 0 ? (
            t("noCitations")
          ) : (
            <ul className="flex flex-wrap gap-2">
              {tr.citations.map((c) => (
                <li key={String(c)}>
                  {canListings ? (
                    <Link href={`/admin/properties/${encodeURIComponent(String(c))}`} className="hover:underline">
                      <Code>{String(c)}</Code>
                    </Link>
                  ) : (
                    <Code>{String(c)}</Code>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Row>
      </Section>

      <Card className="p-4">
        <h2 className="text-base font-semibold text-default">{t("tools")}</h2>
        {tr.tool_calls.length === 0 ? (
          <p className="mt-2 text-sm text-muted">{t("noTools")}</p>
        ) : (
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">{t("tools")}</caption>
              <thead>
                <tr className="text-start text-muted">
                  <th scope="col" className="py-1 pe-3 text-start font-medium">
                    {t("tool")}
                  </th>
                  <th scope="col" className="py-1 pe-3 text-start font-medium">
                    {t("status")}
                  </th>
                  <th scope="col" className="py-1 pe-3 text-start font-medium">
                    {t("sideEffect")}
                  </th>
                  <th scope="col" className="py-1 text-end font-medium">
                    {t("time")}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-default">
                {tr.tool_calls.map((c, i) => (
                  <tr key={i}>
                    <td className="py-1.5 pe-3">
                      <Code>{c.name ?? "?"}</Code>
                    </td>
                    <td className="py-1.5 pe-3">
                      <Code>{[c.status, c.reason].filter(Boolean).join(" · ") || "—"}</Code>
                    </td>
                    <td className="py-1.5 pe-3">{c.side_effect ? <Code>{c.side_effect}</Code> : "—"}</td>
                    <td className="py-1.5 text-end tabular-nums">{duration(c.ms)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-2 text-xs text-subtle">{t("noArguments")}</p>
          </div>
        )}
      </Card>
    </div>
  );
}

/* ── SCR-ADM-026 Costs ────────────────────────────────────────────────────── */

export function AiCostsPage() {
  const t = useTranslations("admin.ai.costs");
  const locale = useLocale() as AppLocale;
  const search = useSearchParams();
  const setParams = useSetParams();
  const days = readDays(search.get("days"), COST_DAYS, 30);
  const org = (search.get("org") ?? "").trim();
  const q = useAiCosts(days, org);
  const canOps = useCan("admin.ai.ops");
  const n = (v: number) => formatNumber(v, { locale });
  const r = q.data;
  const [currency, setCurrency] = useState<string | null>(null);
  const shown = r ? (currency && r.costs.some((c) => c.currency === currency) ? currency : (r.costs[0]?.currency ?? "USD")) : "USD";
  const row = r?.costs.find((c) => c.currency === shown);
  const daysList = r ? costDays(r, shown) : [];
  const top = Math.max(0, ...daysList.map((d) => d.cost ?? 0));

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Header title={t("title")} subtitle={t("subtitle")} />

      <Card className="flex flex-wrap items-start gap-4 p-4">
        <PeriodSelect value={days} choices={COST_DAYS} onChange={(v) => setParams({ days: v === 30 ? null : String(v) })} />
        <div className="w-full max-w-sm">
          <OrgPicker value={org} label={t("organization")} helper={t("organizationHelp")} onChange={(id) => setParams({ org: id || null })} />
        </div>
        {r && r.costs.length > 1 && (
          <div className="w-40">
            <Field label={t("currency")}>
              <Select
                value={shown}
                onValueChange={setCurrency}
                options={r.costs.map((c) => ({
                  value: c.currency,
                  label: c.currency,
                }))}
              />
            </Field>
          </div>
        )}
      </Card>

      {q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <>
          {r && r.unpriced_turns > 0 && (
            <Alert
              tone="warning"
              title={t("incomplete", {
                count: r.unpriced_turns,
                shown: n(r.unpriced_turns),
              })}
            >
              {t("incompleteHelp")}
            </Alert>
          )}
          <section aria-label={t("figures")}>
            <ul className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              <li className="col-span-2 xl:col-span-1">
                <StatTile
                  className="h-full"
                  loading={!r}
                  label={t("total")}
                  value={r ? (r.costs.length === 0 ? formatCost(0, "USD", locale) : r.costs.map((c) => formatCost(c.total, c.currency, locale)).join(" · ")) : ""}
                  hint={
                    r
                      ? t("period", {
                          start: formatDate(`${r.start}T00:00:00Z`, {
                            locale,
                            timeZone: "UTC",
                          }),
                          end: formatDate(`${r.end}T00:00:00Z`, {
                            locale,
                            timeZone: "UTC",
                          }),
                          zone: formatZoneName(r.timezone || "UTC", locale),
                        })
                      : undefined
                  }
                />
              </li>
              <li>
                <StatTile
                  className="h-full"
                  loading={!r}
                  label={t("perConversation")}
                  value={row?.per_conversation != null ? formatCost(row.per_conversation, shown, locale) : "—"}
                  hint={
                    r
                      ? t("conversations", {
                          count: r.conversations,
                          shown: n(r.conversations),
                        })
                      : undefined
                  }
                />
              </li>
              <li>
                <StatTile
                  className="h-full"
                  loading={!r}
                  label={t("perLead")}
                  value={row?.per_qualified_lead != null ? formatCost(row.per_qualified_lead, shown, locale) : "—"}
                  hint={
                    r
                      ? t("leads", {
                          count: r.qualified_leads,
                          shown: n(r.qualified_leads),
                        })
                      : undefined
                  }
                />
              </li>
              <li>
                <StatTile
                  className="h-full"
                  loading={!r}
                  label={t("tokens")}
                  value={r ? n(r.tokens_in + r.tokens_out) : ""}
                  hint={
                    r
                      ? t("tokensHint", {
                          in: n(r.tokens_in),
                          out: n(r.tokens_out),
                          cached: n(r.cached_tokens),
                        })
                      : undefined
                  }
                />
              </li>
            </ul>
          </section>

          <section aria-labelledby="ai-cost-quality" className="space-y-3">
            <h2 id="ai-cost-quality" className="text-lg font-semibold text-default">
              {t("quality")}
            </h2>
            <ul className="grid grid-cols-2 gap-3 lg:grid-cols-5">
              {(
                [
                  ["turns", r?.turns, null],
                  ["failed", r?.failed_turns, "error"],
                  ["fallback", r?.fallback_turns, "fallback"],
                  ["guardBlocked", r?.guard_blocked_turns, null],
                  ["groundingBlocked", r?.grounding_blocked_turns, null],
                ] as const
              ).map(([key, value]) => (
                <li key={key}>
                  <StatTile
                    className="h-full"
                    loading={!r}
                    label={t(`q.${key}`)}
                    value={value == null ? "" : n(value)}
                    hint={key === "turns" && r ? t("modelTurns", { shown: n(r.model_turns) }) : undefined}
                  />
                </li>
              ))}
            </ul>
            {canOps && !org && (
              <Link href="/admin/ai" className="inline-block text-sm text-muted underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                {t("seeOverview")}
              </Link>
            )}
          </section>

          <section aria-labelledby="ai-cost-days" className="space-y-3">
            <h2 id="ai-cost-days" className="text-lg font-semibold text-default">
              {t("byDay", { currency: shown })}
            </h2>
            {!r ? (
              <Skeleton className="h-64 w-full" />
            ) : r.turns === 0 ? (
              <Card>
                <EmptyState title={t("empty")} description={t("emptyHelp")} />
              </Card>
            ) : (
              <Card className="overflow-x-auto p-0">
                <table className="w-full text-sm">
                  <caption className="sr-only">{t("byDay", { currency: shown })}</caption>
                  <thead>
                    <tr className="border-b border-default text-muted">
                      <th scope="col" className="px-4 py-2 text-start font-medium">
                        {t("col.day")}
                      </th>
                      <th scope="col" className="px-4 py-2 text-end font-medium">
                        {t("col.turns")}
                      </th>
                      <th scope="col" className="px-4 py-2 text-end font-medium">
                        {t("col.cost")}
                      </th>
                      <th scope="col" className="w-1/3 px-4 py-2">
                        <span className="sr-only">{t("col.bar")}</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-default">
                    {[...daysList].reverse().map((d) => (
                      <tr key={d.date}>
                        <th scope="row" className="whitespace-nowrap px-4 py-1.5 text-start font-normal text-default">
                          {formatDate(`${d.date}T00:00:00Z`, {
                            locale,
                            timeZone: "UTC",
                          })}
                        </th>
                        <td className="px-4 py-1.5 text-end tabular-nums text-muted">{n(d.turns)}</td>
                        <td className="whitespace-nowrap px-4 py-1.5 text-end tabular-nums text-default">{d.cost == null ? "—" : formatCost(d.cost, shown, locale)}</td>
                        <td className="px-4 py-1.5" aria-hidden>
                          <div className="h-2 overflow-hidden rounded-full bg-muted">
                            {top > 0 && (d.cost ?? 0) > 0 && (
                              <div
                                className="h-full rounded-full bg-brand-solid"
                                style={{
                                  width: `${Math.max(1, ((d.cost ?? 0) / top) * 100)}%`,
                                }}
                              />
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                {/* UX-AUD-086: one organization's report is in its local days; across every organization, UTC. */}
                <p className="px-4 py-2 text-xs text-subtle">{r && r.timezone && r.timezone !== "UTC" ? t("localDays", { zone: formatZoneName(r.timezone, locale) }) : t("utc")}</p>
              </Card>
            )}
          </section>
        </>
      )}
    </div>
  );
}

/* ── SCR-ADM-027 Kill switches ────────────────────────────────────────────── */

const TABS = ["active", "history"] as const;

export function AiKillSwitchesPage() {
  const t = useTranslations("admin.ai.stops");
  const search = useSearchParams();
  const setParams = useSetParams();
  const [tab, setTab] = useTabParam(TABS);
  const page = Math.max(1, Number(search.get("page")) || 1);
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Header title={t("title")} subtitle={t("subtitle")} />
      <StopForm onDone={setNotice} />
      {notice && <Notice>{notice}</Notice>}
      <Tabs
        value={tab}
        onValueChange={(v) => {
          setParams({ page: null });
          setTab(v);
        }}
      >
        <TabsList aria-label={t("listLabel")}>
          <TabsTrigger value="active">{t("tab.active")}</TabsTrigger>
          <TabsTrigger value="history">{t("tab.history")}</TabsTrigger>
        </TabsList>
        {TABS.map((k) => (
          <TabsContent key={k} value={k} className="pt-4">
            {tab === k && <StopList active={k === "active"} page={page} onPage={(p) => setParams({ page: p > 1 ? String(p) : null })} onNotice={setNotice} />}
          </TabsContent>
        ))}
      </Tabs>
    </div>
  );
}

function StopForm({ onDone }: { onDone: (message: string) => void }) {
  const t = useTranslations("admin.ai.stops.form");
  const target = useStopTarget();
  const stop = useStopAi();
  const markets = useMarketOptions();
  const [scope, setScope] = useState<ScopeEnum>("platform");
  const [market, setMarket] = useState("");
  const [org, setOrg] = useState({ id: "", name: "" });
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<{
    market?: string;
    organization?: string;
    reason?: string;
  }>({});
  const [confirming, setConfirming] = useState(false);

  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const marketName = markets.data?.find((m) => m.code === market)?.name ?? market;
  const where = scope === "platform" ? target({ scope }) : scope === "market" ? target({ scope, market: marketName }) : t("orgNamed", { name: org.name || org.id });

  function submit(e: FormEvent) {
    e.preventDefault();
    const next = {
      market: scope === "market" && !market ? t("marketRequired") : undefined,
      organization: scope === "organization" && !UUID.test(org.id) ? t("organizationRequired") : undefined,
      reason: !reason.trim() ? t("reasonRequired") : undefined,
    };
    setErrors(next);
    if (!next.market && !next.organization && !next.reason) setConfirming(true);
  }

  return (
    <Card className="border-danger-border p-4">
      <form onSubmit={submit} noValidate className="space-y-4">
        <div>
          <h2 className="text-lg font-semibold text-default">{t("title")}</h2>
          <p className="mt-1 text-sm text-muted">{t("help")}</p>
        </div>
        <Field label={t("scope")} group>
          <RadioGroup
            name="scope"
            value={scope}
            onValueChange={(v) => setScope(v as ScopeEnum)}
            orientation="horizontal"
            options={(["platform", "market", "organization"] as const).map((s) => ({
              value: s,
              label: t(`scopes.${s}`),
              description: t(`scopes.${s}Help`),
            }))}
          />
        </Field>
        {scope !== "platform" && (
          <div className="grid gap-3 md:grid-cols-2">
            {scope === "market" && (
              <Field label={t("market")} required error={errors.market}>
                <Select
                  value={market}
                  onValueChange={setMarket}
                  placeholder={t("chooseMarket")}
                  options={(markets.data ?? []).map((m) => ({
                    value: m.code,
                    label: `${m.name} (${m.code})`,
                  }))}
                />
              </Field>
            )}
            {scope === "organization" && <OrgPicker value={org.id} label={t("organization")} invalid={errors.organization} onChange={(id, name) => setOrg({ id, name })} />}
          </div>
        )}
        <Field label={t("reason")} required helper={t("reasonHelp")} error={errors.reason}>
          <Textarea dir="auto" rows={2} maxLength={MAX_KILL_REASON} value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
        <Button type="submit" variant="danger">
          {t("submit")}
        </Button>
      </form>

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title={t("confirmTitle", { where })}
        description={t("confirmBody")}
        confirmLabel={t("submit")}
        destructive
        onConfirm={async () => {
          try {
            await stop.mutateAsync({
              scope,
              market,
              organization: org.id,
              reason: reason.trim(),
            });
            onDone(t("stopped", { where }));
          } catch (e) {
            if (toApiError(e).status !== 409) throw e;
            onDone(t("already", { where }));
          }
          setReason("");
        }}
      />
    </Card>
  );
}

function StopList({ active, page, onPage, onNotice }: { active: boolean; page: number; onPage: (page: number) => void; onNotice: (m: string) => void }) {
  const t = useTranslations("admin.ai.stops");
  const tu = useTranslations("ui");
  const locale = useLocale() as AppLocale;
  const { data: session } = useSession();
  const timeZone = session?.timeZone ?? undefined;
  const list = useKillSwitches(active, page);
  const release = useReleaseStop();
  const target = useStopTarget();
  const canOrgs = useCan("admin.orgs.read");
  const [releasing, setReleasing] = useState<KillSwitch | null>(null);

  const where = (s: KillSwitch) =>
    s.scope === "organization" && s.organization && canOrgs ? (
      <Link href={`/admin/organizations/${encodeURIComponent(s.organization)}`} className="font-medium text-default hover:underline">
        {target(s)}
      </Link>
    ) : (
      <span className="font-medium text-default">{target(s)}</span>
    );
  const state = (s: KillSwitch) =>
    s.released_at ? (
      <StatusBadge
        tone="neutral"
        label={t("released", {
          when: formatRelative(s.released_at, { locale, timeZone }),
        })}
      />
    ) : (
      <StatusBadge tone="danger" label={t("inForce")} />
    );
  const action = (s: KillSwitch) =>
    !s.released_at && (
      <Button size="sm" variant="secondary" onClick={() => setReleasing(s)} aria-label={t("releaseNamed", { where: target(s) })}>
        {t("release")}
      </Button>
    );

  const columns = useMemo<ColumnDef<KillSwitch>[]>(
    () => [
      {
        id: "where",
        header: t("col.where"),
        enableSorting: false,
        cell: ({ row }) => where(row.original),
      },
      {
        id: "reason",
        header: t("col.reason"),
        enableSorting: false,
        cell: ({ row }) => <bdi className="text-sm text-default">{row.original.reason}</bdi>,
      },
      {
        id: "since",
        header: t("col.since"),
        enableSorting: false,
        cell: ({ row }) => (
          <time
            className="text-sm text-muted"
            dateTime={row.original.created_at}
            title={formatDateTime(row.original.created_at, {
              locale,
              timeZone,
            })}
          >
            {formatRelative(row.original.created_at, { locale, timeZone })}
          </time>
        ),
      },
      {
        id: "state",
        header: t("col.state"),
        enableSorting: false,
        cell: ({ row }) => state(row.original),
      },
      {
        id: "actions",
        header: () => <span className="sr-only">{t("col.actions")}</span>,
        enableSorting: false,
        cell: ({ row }) => action(row.original),
      },
    ],
    // where, state and action only read the values listed here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, locale, timeZone, canOrgs],
  );

  const pages = list.data ? Math.max(1, Math.ceil(list.data.count / KILL_PAGE)) : 1;

  return (
    <div className="space-y-3">
      <DataTable
        caption={active ? t("tab.active") : t("tab.history")}
        data={list.data?.results ?? []}
        columns={columns}
        getRowId={(s) => s.id}
        loading={list.isPending}
        error={list.error}
        onRetry={() => void list.refetch()}
        empty={<EmptyState title={active ? t("emptyActive") : t("emptyHistory")} description={active ? t("emptyActiveHelp") : undefined} />}
        renderCard={(s) => (
          <div className="space-y-1">
            <div className="flex items-start justify-between gap-2">
              {where(s)}
              {action(s)}
            </div>
            <p className="text-sm text-default">
              <bdi>{s.reason}</bdi>
            </p>
            <p className="flex flex-wrap items-center gap-2 text-xs text-muted">
              {formatRelative(s.created_at, { locale, timeZone })} {state(s)}
            </p>
          </div>
        )}
      />
      <Pager page={page} pages={pages} onPage={onPage} />

      <ConfirmDialog
        open={releasing !== null}
        onOpenChange={(o) => !o && setReleasing(null)}
        title={t("releaseTitle", { where: releasing ? target(releasing) : "" })}
        description={t("releaseBody")}
        confirmLabel={t("release")}
        cancelLabel={tu("cancel")}
        onConfirm={async () => {
          if (!releasing) return;
          try {
            await release.mutateAsync(releasing.id);
            onNotice(t("releasedNotice", { where: target(releasing) }));
          } catch (e) {
            if (toApiError(e).status !== 409) throw e; // the dialog shows it and stays open
            onNotice(t("alreadyReleased"));
          }
        }}
      />
    </div>
  );
}
