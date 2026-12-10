"use client";

/**
 * FE-ANL-002 Performance (SCR-ORG-080, `/w/[orgId]/analytics`), with the shared period control and chart parts
 * (FE-ANL-006). Who sees what follows `reports/agent-performance/`:
 *
 *  - `reports.view_org` (owner, org admin, team and sales managers, viewer): the team's figures for a period —
 *    replies to enquiries, viewings, leads — per agent (sortable; an agent's name opens their figures, `?agent=`),
 *    the organization's new leads over time and the fastest‑to‑reply ranking (all time).
 *  - `reports.view_self` (agents): their own figures for a period, and their all‑time figures from
 *    `reports/my-stats/` (leads by status and source, listings, closed deals, rating, average reply).
 *
 * Period and "compare with the period before" are in the address (`range`/`from`/`to`, `compare=1`); the
 * period shown is the one the backend answered for, in the organization's time zone. Replaces the legacy
 * `/agent/analytics`; `/organization/analytics` stays linked until its funnel, inventory and WhatsApp figures
 * move here (FE-ANL-003/004).
 */
import type { ColumnDef } from "@tanstack/react-table";
import { ArrowLeft, BarChart3, Lock } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { DataTable } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatTile, type StatDelta } from "@/components/ui/StatTile";
import { Alert, Card, CardHeader } from "@/components/ui/Surface";
import { toApiError } from "@/lib/api/errors";
import { formatNumber, type AppLocale } from "@/lib/format";
import { useCapabilities } from "@/lib/permissions/react";
import { useSession } from "@/lib/session/use-session";
import {
  LEAD_SOURCES,
  LEAD_STATUSES,
  TREND_PERIODS,
  ordered,
  useLeadTrend,
  useLeaderboard,
  useMyStats,
  usePerformance,
  type PerfFigures,
  type PerfRow,
  type TrendPeriod,
} from "./api";
import { Breakdown, TrendChart, type ChartPoint } from "./Chart";
import { RangeBar, useFormatRange, useRangeState, useSetParams } from "./RangeBar";
import { change, rangeDays } from "./range";

export function PerformancePage({ orgId }: { orgId: string }) {
  const t = useTranslations("analytics");
  const caps = useCapabilities();
  const team = caps.has("reports.view_org");
  const self = caps.has("reports.view_self");
  if (!team && !self) {
    return (
      <div className="mx-auto max-w-4xl p-4 md:p-6">
        <EmptyState icon={<Lock />} title={t("noAccess.title")} description={t("noAccess.body")} headingLevel={1} />
      </div>
    );
  }
  return <PerformanceScreen orgId={orgId} team={team} />;
}

/* ── formatting ───────────────────────────────────────────────────────────── */

function useFigures() {
  const t = useTranslations("analytics");
  const locale = useLocale() as AppLocale;
  const n = (v: number | null | undefined, digits = 0) => (v == null ? "—" : formatNumber(v, { locale, maximumFractionDigits: digits }));
  return {
    n,
    pct: (v: number | null | undefined) => (v == null ? "—" : t("unit.pct", { n: n(v, 1) })),
    /** Minutes as "45 min", "2.5 h" or "3 days". */
    minutes: (v: number | null | undefined) =>
      v == null ? "—" : v < 60 ? t("unit.minutes", { n: n(v) }) : v < 48 * 60 ? t("unit.hours", { n: n(v / 60, 1) }) : t("unit.days", { n: n(v / 1440, 1) }),
    hours: (v: number | null | undefined) => (v == null ? "—" : v < 1 ? t("unit.minutes", { n: n(v * 60) }) : t("unit.hours", { n: n(v, 1) })),
    rating: (v: number | null | undefined) => (v == null ? "—" : t("unit.rating", { n: n(v, 2) })),
  };
}

/* ── screen ───────────────────────────────────────────────────────────────── */

function PerformanceScreen({ orgId, team }: { orgId: string; team: boolean }) {
  const t = useTranslations("analytics");
  const search = useSearchParams();
  const setParams = useSetParams();
  const { data: session } = useSession();
  const state = useRangeState();
  const formatRange = useFormatRange();
  const rawAgent = search.get("agent");
  const agent = team && rawAgent && /^\d+$/.test(rawAgent) ? Number(rawAgent) : null;
  const personal = orgId === "me";

  const perf = usePerformance(orgId, state.range, agent, !personal);
  const prev = usePerformance(orgId, state.previous, agent, !personal && state.compare);
  const comparison = t("vsPrevious", { days: rangeDays(state.range) });
  const drilled = agent != null ? perf.data?.agents.find((a) => a.agent_id === agent) : undefined;

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 md:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold text-default">
            <BarChart3 aria-hidden className="size-6 text-muted" />
            {t("title")}
          </h1>
          <p className="mt-1 text-sm text-muted">{team ? t("subtitle.team") : t("subtitle.self")}</p>
        </div>
        {team && session?.user.accountType === "developer" && (
          <Link href="/organization/analytics" className="text-sm font-medium text-brand-fg underline-offset-2 hover:underline">
            {t("legacy")}
          </Link>
        )}
      </header>

      <RangeBar key={`${state.preset}-${state.range.from}-${state.range.to}`} state={state} />

      {perf.data && (
        <p className="text-sm text-muted" aria-live="polite">
          {t("period", { range: formatRange({ from: perf.data.from, to: perf.data.to }), zone: perf.data.timezone })}
          {state.compare && <> · {t("comparedWith", { range: formatRange(state.previous) })}</>}
        </p>
      )}

      {agent != null && (
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="secondary" size="sm" icon={<ArrowLeft aria-hidden className="size-4 rtl:-scale-x-100" />} onClick={() => setParams({ agent: null })}>
            {t("agent.back")}
          </Button>
          {drilled && <h2 className="text-lg font-semibold text-default">{t("agent.heading", { name: drilled.name })}</h2>}
        </div>
      )}

      {personal ? (
        <Alert tone="info" title={t("personal")} />
      ) : perf.isPending ? (
        <TilesSkeleton />
      ) : perf.isError ? (
        <PerfError error={perf.error} onRetry={() => void perf.refetch()} />
      ) : agent != null && !drilled ? (
        <EmptyState title={t("agent.notFound.title")} description={t("agent.notFound.body")} />
      ) : (
        <Kpis now={perf.data.totals} before={state.compare ? prev.data?.totals : undefined} comparison={comparison} comparing={state.compare && prev.isPending} />
      )}

      {team && agent == null && !personal && (
        <AgentTable rows={perf.data?.agents} loading={perf.isPending} failed={perf.isError} onOpen={(id) => setParams({ agent: String(id) })} />
      )}

      {agent == null && (team ? <OrgTrend orgId={orgId} /> : <SelfAllTime orgId={orgId} />)}
      {team && agent == null && <Leaderboard orgId={orgId} />}
    </div>
  );
}

function PerfError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const t = useTranslations("analytics");
  const status = toApiError(error).status;
  if (status === 403) return <EmptyState icon={<Lock />} title={t("refused.title")} description={t("refused.body")} />;
  if (status === 400) return <Alert tone="warning" title={t("badPeriod")} />;
  return <ErrorState error={error} onRetry={onRetry} />;
}

function TilesSkeleton() {
  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {Array.from({ length: 8 }, (_, i) => <StatTile key={i} label="" value="" loading />)}
    </div>
  );
}

/* ── KPI tiles ────────────────────────────────────────────────────────────── */

type Kind = "relative" | "points";

function Kpis({ now, before, comparison, comparing }: { now: PerfFigures; before?: PerfFigures; comparison: string; comparing: boolean }) {
  const t = useTranslations("analytics.kpi");
  const ta = useTranslations("analytics");
  const f = useFigures();
  const locale = useLocale() as AppLocale;
  const { enquiries: e, viewings: v, leads: l } = now;
  const delta = (a: number | null, b: number | null | undefined, kind: Kind, goodWhen: "up" | "down" = "up", digits = 1): StatDelta | undefined => {
    if (!before) return undefined;
    const c = change(a, b, kind);
    if (c == null) return undefined;
    const abs = formatNumber(Math.abs(c), { locale, maximumFractionDigits: digits });
    return { value: c, display: kind === "relative" ? ta("unit.pct", { n: abs }) : ta("unit.points", { n: abs }), comparison, goodWhen };
  };
  const tiles: Array<{ key: string; value: ReactNode; hint?: ReactNode; delta?: StatDelta }> = [
    { key: "received", value: f.n(e.received), hint: t("receivedHint", { answered: e.answered, unanswered: e.unanswered }), delta: delta(e.received, before?.enquiries.received, "relative") },
    { key: "within1h", value: f.pct(e.answered_within_1h_pct), hint: t("within1hHint"), delta: delta(e.answered_within_1h_pct, before?.enquiries.answered_within_1h_pct, "points") },
    { key: "medianReply", value: f.minutes(e.median_first_reply_minutes), hint: t("medianReplyHint"), delta: delta(e.median_first_reply_minutes, before?.enquiries.median_first_reply_minutes, "relative", "down") },
    { key: "viewings", value: f.n(v.completed), hint: t("viewingsHint", { scheduled: v.scheduled, cancelled: v.cancelled }), delta: delta(v.completed, before?.viewings.completed, "relative") },
    { key: "noShow", value: f.pct(v.no_show_pct), hint: t("noShowHint", { n: v.no_show }), delta: delta(v.no_show_pct, before?.viewings.no_show_pct, "points", "down") },
    { key: "rating", value: f.rating(v.feedback_avg), hint: t("ratingHint", { n: v.feedback_count }), delta: delta(v.feedback_avg, before?.viewings.feedback_avg, "points", "up", 2) },
    { key: "assigned", value: f.n(l.assigned), hint: t("assignedHint", { n: l.qualified }), delta: delta(l.assigned, before?.leads.assigned, "relative") },
    { key: "conversion", value: f.pct(l.conversion_pct), hint: t("conversionHint", { n: l.closed }), delta: delta(l.conversion_pct, before?.leads.conversion_pct, "points") },
  ];
  return (
    <section aria-labelledby="kpi-heading" aria-busy={comparing || undefined}>
      <h2 id="kpi-heading" className="sr-only">{ta("kpiHeading")}</h2>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((x) => <StatTile key={x.key} label={t(x.key)} value={x.value} hint={x.hint} delta={x.delta} />)}
      </div>
    </section>
  );
}

/* ── per-agent table ──────────────────────────────────────────────────────── */

function AgentTable({ rows, loading, failed, onOpen }: { rows?: PerfRow[]; loading: boolean; failed: boolean; onOpen: (id: number) => void }) {
  const t = useTranslations("analytics.table");
  const f = useFigures();
  if (failed) return null;
  const num = (id: string, header: string, get: (r: PerfRow) => number | null, show: (r: PerfRow) => ReactNode, sortDescFirst = true): ColumnDef<PerfRow> => ({
    id,
    header,
    accessorFn: (r) => get(r) ?? -1,
    cell: ({ row }) => show(row.original),
    sortDescFirst,
    meta: { align: "end" },
  });
  const columns: ColumnDef<PerfRow>[] = [
    {
      id: "name",
      header: t("agent"),
      accessorFn: (r) => r.name,
      cell: ({ row }) => (
        <button type="button" className="text-start font-medium text-brand-fg underline-offset-2 hover:underline" onClick={() => onOpen(row.original.agent_id)}>
          {row.original.name}
        </button>
      ),
    },
    num("received", t("received"), (r) => r.enquiries.received, (r) => f.n(r.enquiries.received)),
    num("within1h", t("within1h"), (r) => r.enquiries.answered_within_1h_pct, (r) => f.pct(r.enquiries.answered_within_1h_pct)),
    num("medianReply", t("medianReply"), (r) => r.enquiries.median_first_reply_minutes, (r) => f.minutes(r.enquiries.median_first_reply_minutes), false),
    num("viewings", t("viewings"), (r) => r.viewings.completed, (r) => t("ofScheduled", { done: r.viewings.completed, all: r.viewings.scheduled })),
    num("noShow", t("noShow"), (r) => r.viewings.no_show_pct, (r) => f.pct(r.viewings.no_show_pct), false),
    num("rating", t("rating"), (r) => r.viewings.feedback_avg, (r) => f.rating(r.viewings.feedback_avg)),
    num("assigned", t("assigned"), (r) => r.leads.assigned, (r) => f.n(r.leads.assigned)),
    num("conversion", t("conversion"), (r) => r.leads.conversion_pct, (r) => f.pct(r.leads.conversion_pct)),
  ];
  return (
    <Card>
      <CardHeader title={t("title")} description={t("description")} level={2} />
      <DataTable
        data={rows ?? []}
        columns={columns}
        getRowId={(r) => String(r.agent_id)}
        caption={t("title")}
        loading={loading}
        density="compact"
        empty={<p className="p-4 text-sm text-muted">{t("empty")}</p>}
        className="rounded-none border-0"
        renderCard={(r) => (
          <div className="space-y-1 p-3 text-sm">
            <button type="button" className="font-medium text-brand-fg underline-offset-2 hover:underline" onClick={() => onOpen(r.agent_id)}>{r.name}</button>
            <p className="text-muted">
              {t("card", {
                received: r.enquiries.received,
                reply: f.minutes(r.enquiries.median_first_reply_minutes),
                viewings: r.viewings.completed,
                assigned: r.leads.assigned,
                conversion: f.pct(r.leads.conversion_pct),
              })}
            </p>
          </div>
        )}
      />
    </Card>
  );
}

/* ── trends ───────────────────────────────────────────────────────────────── */

/** Week starts (YYYY-MM-DD) or months (YYYY-MM) in the reader's language. */
function usePeriodLabel() {
  const t = useTranslations("analytics.trend");
  const locale = useLocale();
  return (p: string, kind: TrendPeriod) => {
    const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(p);
    if (!m) return p;
    const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3] ?? 1)));
    if (kind === "monthly") return new Intl.DateTimeFormat(locale, { month: "short", year: "numeric", timeZone: "UTC" }).format(d);
    return t("weekOf", { day: new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" }).format(d) });
  };
}

function useTrendPeriod(): [TrendPeriod, (p: string) => void] {
  const search = useSearchParams();
  const setParams = useSetParams();
  const period: TrendPeriod = search.get("trend") === "monthly" ? "monthly" : "weekly";
  return [period, (p) => setParams({ trend: p === "monthly" ? "monthly" : null })];
}

function TrendPicker({ value, onChange }: { value: TrendPeriod; onChange: (p: string) => void }) {
  const t = useTranslations("analytics.trend");
  return (
    <Select
      aria-label={t("by")}
      value={value}
      onValueChange={onChange}
      options={TREND_PERIODS.map((p) => ({ value: p, label: t(`period.${p}`) }))}
      className="w-36"
    />
  );
}

function LeadTrendCard({ title, description, points, kind, loading, error, onRetry, picker, level }: {
  title: string; description: string; points?: Array<{ period: string; count: number }>; kind: TrendPeriod; loading: boolean; error: unknown; onRetry: () => void; picker: ReactNode; level?: 2 | 3;
}) {
  const t = useTranslations("analytics.trend");
  const label = usePeriodLabel();
  if (loading) return <Skeleton className="h-64 w-full" />;
  if (error) return <ErrorState error={error} onRetry={onRetry} />;
  const rows: ChartPoint[] = (points ?? []).map((p) => ({ key: p.period, label: label(p.period, kind), value: p.count }));
  return (
    <TrendChart title={title} description={description} valueLabel={t("newLeads")} periodLabel={t(`column.${kind}`)} points={rows} empty={t("empty")} actions={picker} level={level} />
  );
}

function OrgTrend({ orgId }: { orgId: string }) {
  const t = useTranslations("analytics.trend");
  const [period, setPeriod] = useTrendPeriod();
  const q = useLeadTrend(orgId, period, orgId !== "me");
  if (orgId === "me") return null;
  return (
    <LeadTrendCard
      title={t("orgTitle")}
      description={t(`window.${period}`)}
      points={q.data?.trend}
      kind={period}
      loading={q.isPending}
      error={q.error}
      onRetry={() => void q.refetch()}
      picker={<TrendPicker value={period} onChange={setPeriod} />}
    />
  );
}

/* ── an agent's all-time figures (my-stats) ───────────────────────────────── */

function SelfAllTime({ orgId }: { orgId: string }) {
  const t = useTranslations("analytics.self");
  const tt = useTranslations("analytics.trend");
  const tStatus = useTranslations("lead.status");
  const tSource = useTranslations("leadList.source");
  const f = useFigures();
  const [period, setPeriod] = useTrendPeriod();
  const { data: session } = useSession();
  const q = useMyStats(orgId, period, !!session?.hasAgentProfile);
  if (!session?.hasAgentProfile) return null;
  const label = (group: "status" | "source", key: string) => {
    const tr = group === "status" ? tStatus : tSource;
    return tr.has(key) ? tr(key) : key.replace(/_/g, " ");
  };
  return (
    <section aria-labelledby="self-heading" className="space-y-3">
      <div>
        <h2 id="self-heading" className="text-lg font-semibold text-default">{t("title")}</h2>
        <p className="text-sm text-muted">{t("description")}</p>
      </div>
      {q.isPending ? (
        <TilesSkeleton />
      ) : q.isError ? (
        toApiError(q.error).status === 404 ? <Alert tone="info" title={t("noProfile")} /> : <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <>
          {q.data.is_verified === false && <Alert tone="warning" title={t("unverified")} />}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <StatTile label={t("totalLeads")} value={f.n(q.data.total_leads)} hint={t("hotHint", { n: q.data.hot_leads, score: f.n(q.data.avg_score, 1) })} />
            <StatTile label={t("closedLeads")} value={f.n(q.data.closed_leads)} />
            <StatTile label={t("avgResponse")} value={f.hours(q.data.avg_response_time_hours)} hint={t("avgResponseHint")} />
            <StatTile label={t("listings")} value={f.n(q.data.total_listings)} hint={t("dealsHint", { n: q.data.closed_deals, rating: f.n(q.data.rating, 1) })} />
          </div>
          <div className="grid gap-3 lg:grid-cols-2">
            <LeadTrendCard
              title={tt("selfTitle")}
              description={tt(`window.${period}`)}
              points={q.data.trend}
              kind={period}
              loading={false}
              error={null}
              onRetry={() => void q.refetch()}
              picker={<TrendPicker value={period} onChange={setPeriod} />}
              level={3}
            />
            <Card className="min-w-0 space-y-4 p-4">
              <Breakdown
                caption={t("byStatus")}
                rows={ordered(q.data.by_status as Record<string, number>, LEAD_STATUSES).map((r) => ({ ...r, label: label("status", r.key) }))}
                empty={t("none")}
              />
              <Breakdown
                caption={t("bySource")}
                rows={ordered(q.data.by_source as Record<string, number>, LEAD_SOURCES).map((r) => ({ ...r, label: label("source", r.key) }))}
                empty={t("none")}
              />
            </Card>
          </div>
        </>
      )}
    </section>
  );
}

/* ── leaderboard ──────────────────────────────────────────────────────────── */

function Leaderboard({ orgId }: { orgId: string }) {
  const t = useTranslations("analytics.leaderboard");
  const f = useFigures();
  const q = useLeaderboard(orgId, orgId !== "me");
  if (orgId === "me") return null;
  return (
    <Card>
      <CardHeader title={t("title")} description={t("description")} level={2} />
      {q.isPending ? (
        <div className="p-4"><Skeleton className="h-32 w-full" /></div>
      ) : q.isError ? (
        <div className="p-4"><ErrorState error={q.error} onRetry={() => void q.refetch()} /></div>
      ) : q.data.length === 0 ? (
        <p className="p-4 text-sm text-muted">{t("empty")}</p>
      ) : (
        <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={t("title")}>
          <table className="w-full text-sm">
            <caption className="sr-only">{t("title")}</caption>
            <thead>
              <tr className="border-b border-default text-xs text-muted">
                <th scope="col" className="px-4 py-2 text-start font-medium">{t("rank")}</th>
                <th scope="col" className="px-4 py-2 text-start font-medium">{t("agent")}</th>
                <th scope="col" className="px-4 py-2 text-end font-medium">{t("reply")}</th>
                <th scope="col" className="px-4 py-2 text-end font-medium">{t("deals")}</th>
                <th scope="col" className="px-4 py-2 text-end font-medium">{t("rating")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-default">
              {q.data.map((r) => (
                <tr key={r.agent_id}>
                  <td className="px-4 py-2 tabular-nums text-muted">{f.n(r.rank)}</td>
                  <th scope="row" className="px-4 py-2 text-start font-medium text-default">{r.name}</th>
                  <td className="px-4 py-2 text-end tabular-nums">{f.hours(r.avg_response_time_hours)}</td>
                  <td className="px-4 py-2 text-end tabular-nums">{f.n(r.closed_deals)}</td>
                  <td className="px-4 py-2 text-end tabular-nums">{f.n(r.rating, 1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  );
}
