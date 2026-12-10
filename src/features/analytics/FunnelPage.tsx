"use client";

/**
 * FE-ANL-003 Funnel (SCR-ORG-081, `/w/[orgId]/analytics/funnel`), for report readers (`reports.view_org`).
 *
 *  - The backend's six-stage funnel (`reports/funnel/`): **all time**, refreshed every few minutes, each stage's
 *    count and its share of all leads. The stages are the backend's fixed definitions — statuses, routing and
 *    token deals — not the organization's pipeline, and they are not nested (a later stage can be larger), so
 *    no step-to-step rate is shown; each stage says in words what it counts (FBG-137).
 *  - The organization's leads by status, intent and source (`reports/leads/`, all time) and its token deals
 *    (`reports/deals/`) — moved here from the legacy `/organization/analytics` (KI-FE-146).
 */
import { Filter, Lock } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatTile } from "@/components/ui/StatTile";
import { Card } from "@/components/ui/Surface";
import { useCapabilities } from "@/lib/permissions/react";
import type { UseQueryResult } from "@tanstack/react-query";
import { AnalyticsNav } from "./AnalyticsNav";
import {
  DEAL_STATUSES,
  LEAD_INTENTS,
  LEAD_SOURCES,
  LEAD_STATUSES,
  isFunnelStage,
  ordered,
  useDealTotals,
  useFunnel,
  useLeadTotals,
  type Funnel,
} from "./api";
import { Breakdown } from "./Chart";
import { useFigures } from "./figures";

export function FunnelPage({ orgId }: { orgId: string }) {
  const t = useTranslations("analytics.funnel");
  const caps = useCapabilities();
  if (!caps.has("reports.view_org")) {
    return (
      <div className="mx-auto max-w-4xl p-4 md:p-6">
        <EmptyState icon={<Lock />} title={t("noAccess.title")} description={t("noAccess.body")} headingLevel={1} />
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 md:p-6">
      <header className="space-y-4">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-semibold text-default">
            <Filter aria-hidden className="size-6 text-muted" />
            {t("title")}
          </h1>
          <p className="mt-1 text-sm text-muted">{t("subtitle")}</p>
        </div>
        <AnalyticsNav orgId={orgId} />
      </header>
      <Stages orgId={orgId} />
      <Leads orgId={orgId} />
      <Deals orgId={orgId} />
    </div>
  );
}

/** Loading, refusal or the content. */
function Loaded<T>({ q, children, tall = false }: { q: UseQueryResult<T>; children: (d: T) => ReactNode; tall?: boolean }) {
  if (q.isPending) return <Skeleton className={tall ? "h-80 w-full" : "h-40 w-full"} />;
  if (q.isError) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  return <>{children(q.data)}</>;
}

function Stages({ orgId }: { orgId: string }) {
  const t = useTranslations("analytics.funnel");
  const q = useFunnel(orgId);
  const f = useFigures();
  return (
    <section aria-labelledby="funnel-heading" className="space-y-3">
      <div>
        <h2 id="funnel-heading" className="text-lg font-semibold text-default">{t("stages.title")}</h2>
        <p className="text-sm text-muted">{t("stages.help")}</p>
      </div>
      <Loaded q={q} tall>
        {(d) => (
          <>
            <div className="grid grid-cols-2 gap-3 sm:max-w-lg">
              <StatTile label={t("stages.total")} value={f.n(d.total)} />
              <StatTile label={t("stages.overall")} value={f.pct(d.overall)} hint={t("stages.overallHint")} />
            </div>
            {d.total === 0 && d.stages.every((s) => s.count === 0) ? (
              <Card className="p-4">
                <p className="py-4 text-center text-sm text-muted">{t("stages.empty")}</p>
              </Card>
            ) : (
              <StageTable funnel={d} />
            )}
          </>
        )}
      </Loaded>
    </section>
  );
}

function StageTable({ funnel }: { funnel: Funnel }) {
  const t = useTranslations("analytics.funnel.stages");
  const f = useFigures();
  const max = Math.max(1, funnel.total, ...funnel.stages.map((s) => s.count));
  return (
    <Card className="min-w-0">
      {/* Fits a phone: the bar column only from `sm` up, no sideways scrolling. */}
      <div>
        <table className="w-full text-sm">
          <caption className="sr-only">{t("caption")}</caption>
          <thead>
            <tr className="border-b border-default text-xs text-muted">
              <th scope="col" className="px-4 py-2 text-start font-medium">{t("col.stage")}</th>
              <th scope="col" className="px-3 py-2 text-end font-medium">{t("col.count")}</th>
              <th scope="col" className="px-3 py-2 text-end font-medium">{t("col.share")}</th>
              <th scope="col" className="hidden w-1/3 px-4 py-2 sm:table-cell"><span className="sr-only">{t("col.bar")}</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-default">
            {funnel.stages.map((s) => {
              const known = isFunnelStage(s.stage);
              return (
                <tr key={s.stage}>
                  <th scope="row" className="px-4 py-2.5 text-start font-normal">
                    <span className="block font-medium text-default">{known ? t(`name.${s.stage}`) : s.stage}</span>
                    {known && <span className="block text-xs text-muted">{t(`about.${s.stage}`)}</span>}
                  </th>
                  <td className="px-3 py-2.5 text-end tabular-nums">{f.n(s.count)}</td>
                  <td className="px-3 py-2.5 text-end tabular-nums text-muted">{f.pct(s.pct)}</td>
                  <td className="hidden px-4 py-2.5 sm:table-cell" aria-hidden>
                    <span className="block h-2.5 rounded-full bg-subtle">
                      <span className="block h-2.5 rounded-full bg-brand-solid" style={{ width: `${s.count === 0 ? 0 : Math.max(2, (s.count / max) * 100)}%` }} />
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

function Leads({ orgId }: { orgId: string }) {
  const t = useTranslations("analytics.funnel.leads");
  const tStatus = useTranslations("lead.status");
  const tIntent = useTranslations("lead.intents");
  const tSource = useTranslations("leadList.source");
  const f = useFigures();
  const q = useLeadTotals(orgId);
  const label = (tr: typeof tStatus, key: string) => (!key ? t("unset") : tr.has(key) ? tr(key) : key.replace(/_/g, " "));
  return (
    <section aria-labelledby="funnel-leads" className="space-y-3">
      <div>
        <h2 id="funnel-leads" className="text-lg font-semibold text-default">{t("title")}</h2>
        <p className="text-sm text-muted">{t("help")}</p>
      </div>
      <Loaded q={q}>
        {(d) => (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              <StatTile label={t("total")} value={f.n(d.total)} />
              <StatTile label={t("hot")} value={f.n(d.hot_leads)} hint={t("hotHint")} />
              <StatTile label={t("score")} value={f.n(d.avg_score, 1)} hint={t("scoreHint")} />
            </div>
            <div className="grid gap-3 lg:grid-cols-3">
              <Card className="min-w-0 p-4">
                <Breakdown caption={t("byStatus")} rows={ordered(d.by_status as Record<string, number>, LEAD_STATUSES).map((r) => ({ ...r, label: label(tStatus, r.key) }))} empty={t("none")} />
              </Card>
              <Card className="min-w-0 p-4">
                <Breakdown caption={t("byIntent")} rows={ordered(d.by_intent as Record<string, number>, LEAD_INTENTS).map((r) => ({ ...r, label: label(tIntent, r.key) }))} empty={t("none")} />
              </Card>
              <Card className="min-w-0 p-4">
                <Breakdown caption={t("bySource")} rows={ordered(d.by_source as Record<string, number>, LEAD_SOURCES).map((r) => ({ ...r, label: label(tSource, r.key) }))} empty={t("none")} />
              </Card>
            </div>
          </>
        )}
      </Loaded>
    </section>
  );
}

function Deals({ orgId }: { orgId: string }) {
  const t = useTranslations("analytics.funnel.deals");
  const f = useFigures();
  const q = useDealTotals(orgId);
  return (
    <section aria-labelledby="funnel-deals" className="space-y-3">
      <div>
        <h2 id="funnel-deals" className="text-lg font-semibold text-default">{t("title")}</h2>
        <p className="text-sm text-muted">{t("help")}</p>
      </div>
      <Loaded q={q}>
        {(d) => (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <StatTile label={t("total")} value={f.n(d.total_locks)} />
              <StatTile label={t("completed")} value={f.n(d.completed)} hint={t("completedHint")} />
              <StatTile label={t("expired")} value={f.n(d.expired)} />
              <StatTile label={t("disputed")} value={f.n(d.disputed)} />
            </div>
            <Card className="min-w-0 space-y-3 p-4">
              <p className="text-sm text-muted">{t("confirm", { time: f.hours(d.avg_confirm_hours) })}</p>
              <div>
                <Breakdown
                  caption={t("byStatus")}
                  rows={ordered(d.by_status as Record<string, number>, DEAL_STATUSES).map((r) => ({ ...r, label: t.has(`status.${r.key}`) ? t(`status.${r.key}`) : r.key.replace(/_/g, " ") }))}
                  empty={t("none")}
                />
              </div>
            </Card>
          </>
        )}
      </Loaded>
    </section>
  );
}
