"use client";

/**
 * FE-ADMIN-017 platform analytics (SCR-ADM-042, `/admin/analytics`, `admin.reports`). Replaces the legacy page
 * (English only, one spinner for everything, no error states) and keeps everything it showed: headline figures,
 * leads by status/intent/source with their trend, listings by type/legal status/city (+ risk, from the legacy
 * reports page) with their trend, deals, WhatsApp assistant activity, agent performance — plus one organization's
 * funnel. Revenue (token amounts and payments) only for `admin.billing`, as the backend allows. One period for
 * every trend, kept in the address (`?period=monthly`); the funnel's organization too (`?org=`).
 * Figures are tables with proportional bars: no placeholder charts.
 */
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import Link from "next/link";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatTile } from "@/components/ui/StatTile";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Card } from "@/components/ui/Surface";
import type { AgentReportRow } from "@/lib/api/generated/model/agentReportRow";
import type { RevenueDeals } from "@/lib/api/generated/model/revenueDeals";
import type { RevenuePayments } from "@/lib/api/generated/model/revenuePayments";
import { formatMoney, formatNumber, type AppLocale } from "@/lib/format";
import { useCan } from "@/lib/permissions/react";
import { Header, useSetParams } from "./AiPages";
import { OrgPicker } from "./OrgPicker";
import {
  AGENT_ROWS,
  FUNNEL_STAGES,
  PERIODS,
  breakdown,
  isUuid,
  readPeriod,
  useAgentReport,
  useBotReport,
  useDealReport,
  useFunnel,
  useLeadReport,
  usePropertyReport,
  useRevenueReport,
  type Period,
} from "./reports-api";

type Q<T> = { data?: T; isPending: boolean; isError: boolean; error: unknown; refetch: () => unknown };

/** A query's content, its skeleton, or its error with a retry. */
function Loaded<T>({ q, height = "h-40", children }: { q: Q<T>; height?: string; children: (d: T) => ReactNode }) {
  if (q.isPending) return <Skeleton className={`${height} w-full`} />;
  if (q.isError || q.data === undefined) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  return <>{children(q.data)}</>;
}

function Section({ title, help, children }: { title: string; help?: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <div>
        <h2 className="text-lg font-semibold text-default">{title}</h2>
        {help && <p className="text-sm text-muted">{help}</p>}
      </div>
      {children}
    </section>
  );
}

/** A label from the known values, else the raw value made readable. */
function useLabel() {
  const t = useTranslations("admin.analytics.value");
  return (group: string, key: string) => {
    if (!key) return t("unset");
    const k = `${group}.${key}`;
    return t.has(k) ? t(k) : key.replace(/_/g, " ");
  };
}

/** Counts with a bar each, most first. */
function Bars({ caption, rows, empty }: { caption: string; rows: Array<{ key: string; label: ReactNode; count: number }>; empty?: string }) {
  const t = useTranslations("admin.analytics");
  const locale = useLocale() as AppLocale;
  if (rows.length === 0) return <p className="rounded-card border border-default px-4 py-3 text-sm text-muted">{empty ?? t("none")}</p>;
  const max = Math.max(...rows.map((r) => r.count));
  const total = rows.reduce((s, r) => s + r.count, 0);
  return (
    <div className="overflow-x-auto rounded-card border border-default" tabIndex={0} role="region" aria-label={caption}>
      <table className="w-full text-sm">
        <caption className="bg-subtle px-3 py-2 text-start text-xs font-medium text-muted">{caption}</caption>
        <tbody className="divide-y divide-default">
          {rows.map((r) => (
            <tr key={r.key}>
              <th scope="row" className="px-3 py-1.5 text-start font-normal text-default">{r.label}</th>
              <td className="px-3 py-1.5 text-end tabular-nums">{formatNumber(r.count, { locale })}</td>
              <td className="w-12 px-1 py-1.5 text-end text-xs tabular-nums text-muted">{t("pct", { n: formatNumber((r.count / total) * 100, { locale, maximumFractionDigits: 0 }) })}</td>
              <td className="w-2/5 px-3 py-1.5" aria-hidden>
                <span className="block h-2 rounded-full bg-subtle">
                  <span className="block h-2 rounded-full bg-brand-solid" style={{ width: `${Math.max(2, (r.count / max) * 100)}%` }} />
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Week starts (YYYY-MM-DD), months (YYYY-MM) or days, shown in the reader's language; UTC so the day never moves. */
function usePeriodLabel() {
  const t = useTranslations("admin.analytics");
  const locale = useLocale();
  return (p: string, kind: Period | "daily") => {
    const m = /^(\d{4})-(\d{2})(?:-(\d{2}))?$/.exec(p);
    if (!m) return p;
    const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3] ?? 1)));
    if (kind === "monthly") return new Intl.DateTimeFormat(locale, { month: "short", year: "numeric", timeZone: "UTC" }).format(d);
    const day = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", timeZone: "UTC" }).format(d);
    return kind === "weekly" ? t("weekOf", { day }) : day;
  };
}

function Trend({ caption, points, kind }: { caption: string; points: Array<{ period: string; count: number }> | undefined; kind: Period | "daily" }) {
  const t = useTranslations("admin.analytics");
  const label = usePeriodLabel();
  const rows = (points ?? []).map((p) => ({ key: p.period, label: label(p.period, kind), count: p.count }));
  if (rows.every((r) => r.count === 0)) return <p className="rounded-card border border-default px-4 py-3 text-sm text-muted">{t("noTrend")}</p>;
  return <TrendBars caption={caption} rows={rows} />;
}

/** Like Bars but in time order and without shares. */
function TrendBars({ caption, rows }: { caption: string; rows: Array<{ key: string; label: string; count: number }> }) {
  const locale = useLocale() as AppLocale;
  const max = Math.max(1, ...rows.map((r) => r.count));
  return (
    <div className="overflow-x-auto rounded-card border border-default" tabIndex={0} role="region" aria-label={caption}>
      <table className="w-full text-sm">
        <caption className="bg-subtle px-3 py-2 text-start text-xs font-medium text-muted">{caption}</caption>
        <tbody className="divide-y divide-default">
          {rows.map((r) => (
            <tr key={r.key}>
              <th scope="row" className="whitespace-nowrap px-3 py-1.5 text-start font-normal text-default">{r.label}</th>
              <td className="px-3 py-1.5 text-end tabular-nums">{formatNumber(r.count, { locale })}</td>
              <td className="w-1/2 px-3 py-1.5" aria-hidden>
                <span className="block h-2 rounded-full bg-subtle">
                  <span className="block h-2 rounded-full bg-brand-solid" style={{ width: `${r.count > 0 ? Math.max(2, (r.count / max) * 100) : 0}%` }} />
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function AnalyticsPage() {
  const t = useTranslations("admin.analytics");
  const locale = useLocale() as AppLocale;
  const search = useSearchParams();
  const setParams = useSetParams();
  const canRevenue = useCan("admin.billing");
  const period = readPeriod(search.get("period"));
  const leads = useLeadReport(period);
  const props = usePropertyReport(period);
  const agents = useAgentReport();
  const deals = useDealReport();
  const bot = useBotReport(period);
  const label = useLabel();
  const n = (v: number | null | undefined) => (v == null ? "—" : formatNumber(v, { locale }));
  const one = (v: number | null | undefined) => (v == null ? "—" : formatNumber(v, { locale, maximumFractionDigits: 1 }));
  const rows = (group: string, map: Record<string, number> | undefined) => breakdown(map).map((r) => ({ ...r, label: label(group, r.key) }));
  const trendCaption = (what: string) => t("trendCaption", { what, span: t(`span.${period}`) });

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <Header title={t("title")} subtitle={t("subtitle")}>
        <div className="w-48">
          <Field label={t("period")}>
            <Select value={period} onValueChange={(v) => setParams({ period: v === "weekly" ? null : v })} options={PERIODS.map((p) => ({ value: p, label: t(`periods.${p}`) }))} />
          </Field>
        </div>
      </Header>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
        <StatTile label={t("kpi.leads")} value={n(leads.data?.total)} loading={leads.isPending} />
        <StatTile label={t("kpi.hot")} value={n(leads.data?.hot_leads)} hint={leads.data && t("kpi.avgScore", { score: one(leads.data.avg_score) })} loading={leads.isPending} />
        <StatTile label={t("kpi.agents")} value={n(agents.data?.count)} loading={agents.isPending} />
        <StatTile label={t("kpi.listings")} value={n(props.data?.total)} hint={props.data && t("kpi.avgScore", { score: one(props.data.avg_ai_score) })} loading={props.isPending} />
        <StatTile label={t("kpi.deals")} value={n(deals.data?.total_locks)} loading={deals.isPending} />
        <StatTile label={t("kpi.messages")} value={n(bot.data?.total_messages)} hint={bot.data && t("kpi.active7", { count: bot.data.active_users_7d })} loading={bot.isPending} />
      </div>

      <Section title={t("leads.title")} help={t("leads.help")}>
        <Loaded q={leads}>
          {(d) => (
            <div className="grid gap-4 lg:grid-cols-2">
              <Bars caption={t("leads.byStatus")} rows={rows("leadStatus", d.by_status)} />
              <Trend caption={trendCaption(t("leads.new"))} points={d.trend} kind={period} />
              <Bars caption={t("leads.byIntent")} rows={rows("intent", d.by_intent)} />
              <Bars caption={t("leads.bySource")} rows={rows("source", d.by_source)} />
            </div>
          )}
        </Loaded>
      </Section>

      <Section title={t("listings.title")} help={t("listings.help")}>
        <Loaded q={props}>
          {(d) => (
            <div className="space-y-4">
              <p className="text-sm text-muted">{t("listings.installments", { count: d.installment_available, shown: n(d.installment_available) })}</p>
              <div className="grid gap-4 lg:grid-cols-2">
                <Trend caption={trendCaption(t("listings.new"))} points={d.trend} kind={period} />
                <Bars caption={t("listings.byType")} rows={rows("propertyType", d.by_type)} />
                <Bars caption={t("listings.byLegal")} rows={rows("legal", d.by_legal_status)} />
                <Bars caption={t("listings.byRisk")} rows={rows("risk", d.by_risk_level)} />
                <Bars caption={t("listings.byCity")} rows={breakdown(d.by_city).map((r) => ({ ...r, label: r.key || t("value.unset") }))} />
              </div>
            </div>
          )}
        </Loaded>
      </Section>

      <Section title={t("deals.title")} help={t("deals.help")}>
        <Loaded q={deals}>
          {(d) => (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <StatTile label={t("deals.completed")} value={n(d.completed)} />
                <StatTile label={t("deals.expired")} value={n(d.expired)} />
                <StatTile label={t("deals.disputed")} value={n(d.disputed)} />
                <StatTile label={t("deals.confirmHours")} value={d.avg_confirm_hours == null ? "—" : t("hours", { n: one(d.avg_confirm_hours) })} />
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
                <Bars caption={t("deals.byStatus")} rows={rows("dealStatus", d.by_status)} />
                <Bars caption={t("deals.byGateway")} rows={rows("gateway", d.by_gateway)} />
              </div>
            </div>
          )}
        </Loaded>
      </Section>

      {canRevenue && (
        <Section title={t("revenue.title")} help={t("revenue.help")}>
          <RevenueReport period={period} />
        </Section>
      )}

      <Section title={t("bot.title")} help={t("bot.help")}>
        <Loaded q={bot}>
          {(d) => (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                <StatTile label={t("bot.inbound")} value={n(d.inbound)} />
                <StatTile label={t("bot.outbound")} value={n(d.outbound)} />
                <StatTile label={t("bot.sessions")} value={n(d.total_sessions)} />
                <StatTile label={t("bot.active7")} value={n(d.active_users_7d)} />
                <StatTile label={t("bot.active30")} value={n(d.active_users_30d)} />
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
                <Trend caption={t("bot.daily")} points={d.daily_trend} kind="daily" />
                <Trend caption={trendCaption(t("bot.messages"))} points={d.trend} kind={period} />
                <Bars caption={t("bot.byType")} rows={rows("messageType", d.by_message_type)} />
              </div>
            </div>
          )}
        </Loaded>
      </Section>

      <Section title={t("agents.title")} help={t("agents.help")}>
        <Loaded q={agents}>{(d) => <AgentsTable rows={d.results} count={d.count} />}</Loaded>
      </Section>

      <Section title={t("funnel.title")} help={t("funnel.help")}>
        <OrgFunnel />
      </Section>

      <p className="text-sm text-muted">
        <Link href="/admin/reports" className="underline">
          {t("toReports")}
        </Link>
      </p>
    </div>
  );
}

/** Deal tokens and payments (`admin.billing`); also on the billing page. */
export function RevenueReport({ period }: { period: Period }) {
  const t = useTranslations("admin.analytics");
  const locale = useLocale() as AppLocale;
  const label = useLabel();
  const revenue = useRevenueReport(period, true);
  const n = (v: number) => formatNumber(v, { locale });
  const rows = (group: string, map: Record<string, number> | undefined) => breakdown(map).map((r) => ({ ...r, label: label(group, r.key) }));
  const trendCaption = (what: string) => t("trendCaption", { what, span: t(`span.${period}`) });
  return (
    <Loaded q={revenue}>
      {(d) => (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <StatTile label={t("revenue.deals")} value={n(d.deals.total)} hint={t("revenue.lockedReleased", { locked: n(d.deals.locked), released: n(d.deals.released) })} />
            <StatTile label={t("revenue.cancelled")} value={n(d.deals.cancelled)} hint={t("revenue.expired", { count: d.deals.expired, shown: n(d.deals.expired) })} />
          </div>
          <RevenueByCurrency deals={d.deals.by_currency} payments={d.payments.by_currency} />
          <div className="grid gap-4 lg:grid-cols-2">
            <Trend caption={trendCaption(t("revenue.dealTrend"))} points={d.deals.trend} kind={period} />
            <Trend caption={trendCaption(t("revenue.paymentTrend"))} points={d.payments.trend} kind={period} />
            <Bars caption={t("revenue.byChannel")} rows={rows("channel", d.deals.by_channel)} />
            <Bars caption={t("revenue.paymentsByGateway")} rows={rows("gateway", d.payments.by_gateway)} />
          </div>
        </div>
      )}
    </Loaded>
  );
}

/** Token amounts and payments per currency: amounts in different currencies are never added (FBG-130). */
function RevenueByCurrency({ deals, payments }: { deals: RevenueDeals["by_currency"] | undefined; payments: RevenuePayments["by_currency"] | undefined }) {
  const t = useTranslations("admin.analytics.revenue");
  const locale = useLocale() as AppLocale;
  const codes = [...new Set([...Object.keys(deals ?? {}), ...Object.keys(payments ?? {})])].sort();
  if (codes.length === 0) {
    return (
      <Card>
        <EmptyState title={t("noAmounts")} />
      </Card>
    );
  }
  const money = (v: number | undefined, code: string) => (v == null ? "—" : formatMoney(v, code, { locale }));
  const n = (v: number | undefined) => (v == null ? "—" : formatNumber(v, { locale }));
  return (
    <div className="overflow-x-auto rounded-card border border-default" tabIndex={0} role="region" aria-label={t("byCurrency")}>
      <table className="w-full text-sm">
        <caption className="sr-only">{t("byCurrency")}</caption>
        <thead className="bg-subtle text-xs text-muted">
          <tr>
            <th scope="col" className="px-3 py-2 text-start font-medium">{t("col.currency")}</th>
            <th scope="col" className="px-3 py-2 text-end font-medium">{t("col.tokenTotal")}</th>
            <th scope="col" className="px-3 py-2 text-end font-medium">{t("col.tokenAvg")}</th>
            <th scope="col" className="px-3 py-2 text-end font-medium">{t("col.deals")}</th>
            <th scope="col" className="px-3 py-2 text-end font-medium">{t("col.payments")}</th>
            <th scope="col" className="px-3 py-2 text-end font-medium">{t("col.paymentCount")}</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-default">
          {codes.map((code) => {
            const dl = deals?.[code];
            const pm = payments?.[code];
            return (
              <tr key={code}>
                <th scope="row" className="px-3 py-2 text-start font-medium text-default">{code}</th>
                <td className="px-3 py-2 text-end tabular-nums">{money(dl?.total, code)}</td>
                <td className="px-3 py-2 text-end tabular-nums">{money(dl?.avg, code)}</td>
                <td className="px-3 py-2 text-end tabular-nums">{n(dl?.count)}</td>
                <td className="px-3 py-2 text-end tabular-nums">{money(pm?.total, code)}</td>
                <td className="px-3 py-2 text-end tabular-nums">{n(pm?.count)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function AgentsTable({ rows, count }: { rows: AgentReportRow[]; count: number }) {
  const t = useTranslations("admin.analytics.agents");
  const locale = useLocale() as AppLocale;
  if (rows.length === 0) {
    return (
      <Card>
        <EmptyState title={t("empty")} />
      </Card>
    );
  }
  const shown = rows.slice(0, AGENT_ROWS);
  return (
    <div className="space-y-2">
      <div className="overflow-x-auto rounded-card border border-default" tabIndex={0} role="region" aria-label={t("title")}>
        <table className="w-full text-sm">
          <caption className="sr-only">{t("title")}</caption>
          <thead className="bg-subtle text-xs text-muted">
            <tr>
              <th scope="col" className="px-3 py-2 text-start font-medium">{t("col.agent")}</th>
              <th scope="col" className="px-3 py-2 text-start font-medium">{t("col.city")}</th>
              <th scope="col" className="px-3 py-2 text-start font-medium">{t("col.status")}</th>
              <th scope="col" className="px-3 py-2 text-end font-medium">{t("col.leads")}</th>
              <th scope="col" className="px-3 py-2 text-end font-medium">{t("col.qualified")}</th>
              <th scope="col" className="px-3 py-2 text-end font-medium">{t("col.deals")}</th>
              <th scope="col" className="px-3 py-2 text-end font-medium">{t("col.rating")}</th>
              <th scope="col" className="px-3 py-2 text-end font-medium">{t("col.rate")}</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-default">
            {shown.map((a) => (
              <tr key={a.id}>
                <td className="px-3 py-2">
                  <span className="block font-medium text-default">{a.name}</span>
                  {a.phone && (
                    <span className="block text-xs text-muted">
                      <bdi dir="ltr">{a.phone}</bdi>
                    </span>
                  )}
                </td>
                <td className="px-3 py-2 text-muted">{a.primary_city || "—"}</td>
                <td className="px-3 py-2">
                  <StatusBadge tone={a.is_verified ? "success" : "neutral"} label={a.is_verified ? t("verified") : t("unverified")} />
                </td>
                <td className="px-3 py-2 text-end tabular-nums">{formatNumber(a.total_leads, { locale })}</td>
                <td className="px-3 py-2 text-end tabular-nums">{formatNumber(a.closed_leads, { locale })}</td>
                <td className="px-3 py-2 text-end tabular-nums">{formatNumber(a.closed_deals, { locale })}</td>
                <td className="px-3 py-2 text-end tabular-nums">{formatNumber(a.rating, { locale, maximumFractionDigits: 1 })}</td>
                <td className="px-3 py-2 text-end tabular-nums">
                  {a.total_leads > 0 ? t("pct", { n: formatNumber((a.closed_leads / a.total_leads) * 100, { locale, maximumFractionDigits: 0 }) }) : "—"}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {count > shown.length && <p className="text-xs text-muted">{t("more", { shown: formatNumber(shown.length, { locale }), total: formatNumber(count, { locale }) })}</p>}
    </div>
  );
}

function OrgFunnel() {
  const t = useTranslations("admin.analytics.funnel");
  const locale = useLocale() as AppLocale;
  const search = useSearchParams();
  const setParams = useSetParams();
  const raw = search.get("org") ?? "";
  const org = isUuid(raw) ? raw.toLowerCase() : "";
  const funnel = useFunnel(org);
  return (
    <div className="space-y-3">
      <div className="max-w-md">
        <OrgPicker value={raw} label={t("org")} invalid={raw && !org ? t("badOrg") : undefined} onChange={(id) => setParams({ org: id || null })} />
      </div>
      {!org ? (
        <p className="rounded-card border border-default px-4 py-3 text-sm text-muted">{t("pick")}</p>
      ) : (
        <Loaded q={funnel}>
          {(d) =>
            d.total_leads === 0 ? (
              <Card>
                <EmptyState title={t("empty")} />
              </Card>
            ) : (
              <div className="space-y-2">
                <div className="overflow-x-auto rounded-card border border-default" tabIndex={0} role="region" aria-label={t("caption")}>
                  <table className="w-full text-sm">
                    <caption className="sr-only">{t("caption")}</caption>
                    <thead className="bg-subtle text-xs text-muted">
                      <tr>
                        <th scope="col" className="px-3 py-2 text-start font-medium">{t("col.stage")}</th>
                        <th scope="col" className="px-3 py-2 text-end font-medium">{t("col.count")}</th>
                        <th scope="col" className="px-3 py-2 text-end font-medium">{t("col.conversion")}</th>
                        <th scope="col" className="w-2/5 px-3 py-2"><span className="sr-only">{t("col.bar")}</span></th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-default">
                      {d.stages.map((s) => (
                        <tr key={s.stage}>
                          <th scope="row" className="px-3 py-2 text-start font-normal">
                            <span className="block text-default">{(FUNNEL_STAGES as readonly string[]).includes(s.stage) ? t(`stage.${s.stage}`) : s.stage}</span>
                            {(FUNNEL_STAGES as readonly string[]).includes(s.stage) && <span className="block text-xs text-muted">{t(`stageHelp.${s.stage}`)}</span>}
                          </th>
                          <td className="px-3 py-2 text-end tabular-nums">{formatNumber(s.count, { locale })}</td>
                          <td className="px-3 py-2 text-end tabular-nums">{t("pct", { n: formatNumber(s.conversion, { locale, maximumFractionDigits: 1 }) })}</td>
                          <td className="px-3 py-2" aria-hidden>
                            <span className="block h-2 rounded-full bg-subtle">
                              <span className="block h-2 rounded-full bg-brand-solid" style={{ width: `${Math.min(100, Math.max(s.count > 0 ? 2 : 0, s.conversion))}%` }} />
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="text-xs text-muted">{t("overall", { rate: t("pct", { n: formatNumber(d.overall_conversion, { locale, maximumFractionDigits: 1 }) }) })}</p>
              </div>
            )
          }
        </Loaded>
      )}
    </div>
  );
}
