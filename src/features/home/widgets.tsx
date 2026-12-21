"use client";

/**
 * Home dashboard widgets (SCR-ORG-001). Each widget owns its query, loading,
 * empty and error states. A 403 hides the widget: capabilities already follow
 * the known backend gaps, so a refusal means an account shape the gap list
 * doesn't cover (e.g. an owner on a legacy agent account) — showing "No access"
 * on the home page would only be noise.
 */
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { AlertTriangle, CalendarClock, CheckCircle2, ChevronRight, ClipboardList, MessageCircleReply, UserRoundCheck, UserX } from "lucide-react";
import type { UseQueryResult } from "@tanstack/react-query";
import { useStageName } from "@/lib/labels";
import { toApiError } from "@/lib/api/errors";
import { formatNumber, formatTime, type AppLocale } from "@/lib/format";
import type { WorkspaceOrgId } from "@/lib/session/types";
import { cn } from "@/lib/utils";
import { useChangeCount } from "@/lib/motion";
import { Card, Alert } from "@/components/ui/Surface";
import { Skeleton, SkeletonRows } from "@/components/ui/Skeleton";
import { ErrorState } from "@/components/ui/ErrorState";
import { StatusBadge, statusTone, type Tone } from "@/components/ui/StatusBadge";
import {
  useLeadStats,
  useNeedsReply,
  useOrgAIStats,
  usePerformance,
  usePipelineSnapshot,
  useTasks,
  useTokenBudget,
  useTodaysAppointments,
  useUpcomingAppointments,
  useWhatsAppConfig,
  whatsAppHealth,
  type TokenBudget,
} from "./api";
import type { Scope } from "./layout";

export type Ctx = { orgId: WorkspaceOrgId; timeZone?: string };

export function isForbidden(error: unknown): boolean {
  const kind = toApiError(error).kind;
  return kind === "forbidden" || kind === "not_found";
}

/** Card shell shared by list widgets. */
export function Widget({
  title,
  description,
  scope,
  children,
  className,
  headingId,
}: {
  title: string;
  description?: string;
  scope?: Scope | null;
  children: ReactNode;
  className?: string;
  headingId: string;
}) {
  const t = useTranslations("home");
  return (
    <Card className={cn("flex flex-col overflow-hidden", className)}>
      <section aria-labelledby={headingId} className="flex flex-1 flex-col">
        <div className="flex items-start gap-3 border-b border-default px-4 py-3">
          <div className="min-w-0 flex-1">
            <h2 id={headingId} className="text-base font-semibold text-default">
              {title}
            </h2>
            {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
          </div>
          {scope && <StatusBadge tone="neutral" label={t(scope === "org" ? "scopeOrg" : "scopeMine")} className="shrink-0" />}
        </div>
        <div className="flex-1">{children}</div>
      </section>
    </Card>
  );
}

/** Loading / error / hidden handling for a query; renders `children(data)` on success. */
export function QueryBody<T>({
  query,
  rows = 3,
  children,
}: {
  query: Pick<UseQueryResult<T>, "data" | "error" | "isPending" | "refetch">;
  rows?: number;
  children: (data: T) => ReactNode;
}) {
  if (query.isPending) return <SkeletonRows rows={rows} className="p-4" />;
  if (query.error) return <ErrorState error={query.error} onRetry={() => void query.refetch()} />;
  return <div className="animate-ds-content-in">{children(query.data as T)}</div>;
}

/** A list row that opens the screen where the item is handled. */
export function ItemLink({ href, icon, tone, children }: { href: string; icon: ReactNode; tone: "danger" | "warning" | "info"; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="flex min-h-11 items-center gap-3 px-4 py-3 text-sm text-default hover:bg-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
    >
      <span
        aria-hidden
        className={cn(
          "flex size-8 shrink-0 items-center justify-center rounded-control [&_svg]:size-4",
          { danger: "bg-danger-subtle text-danger-fg", warning: "bg-warning-subtle text-warning-fg", info: "bg-info-subtle text-info-fg" }[tone],
        )}
      >
        {icon}
      </span>
      <span className="min-w-0 flex-1">{children}</span>
      <ChevronRight aria-hidden className="size-4 shrink-0 text-subtle rtl:rotate-180" />
    </Link>
  );
}

/* ── WhatsApp banner ─────────────────────────────────────────────────────── */

export function WhatsAppBanner({ orgId, settingsHref }: Ctx & { settingsHref: string | null }) {
  const t = useTranslations("home.whatsapp");
  const query = useWhatsAppConfig(orgId, true);
  if (!query.data) return null; // loading, refused or failed: the banner is only for a known problem
  const health = whatsAppHealth(query.data);
  if (health === "healthy") return null;
  return (
    <Alert
      tone="danger"
      title={t(health)}
      action={
        settingsHref ? (
          <Link
            href={settingsHref}
            className="inline-flex h-8 items-center rounded-control border border-default bg-surface px-3 text-[13px] font-medium text-default hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            {t("openSettings")}
          </Link>
        ) : undefined
      }
    >
      {t(`${health}Body`)}
    </Alert>
  );
}

/* ── KPI strip ───────────────────────────────────────────────────────────── */

function Kpi({ label, value, hint, loading }: { label: string; value: string; hint?: string; loading: boolean }) {
  // UX-AUD-009: fades in once loaded; when a live update changes it, highlighted for a moment (no counting).
  const changes = useChangeCount(value, !loading);
  return (
    <Card className="px-4 py-3 last:odd:col-span-2 lg:last:odd:col-span-1">
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="mt-1">
        {loading ? (
          <Skeleton className="h-8 w-16" />
        ) : (
          <span
            key={changes}
            className={cn("-mx-1 inline-block rounded-badge px-1 text-2xl font-semibold tabular-nums text-default", changes > 0 ? "animate-ds-flash" : "animate-ds-content-in")}
          >
            {value}
          </span>
        )}
        {hint && <span className="mt-0.5 block text-xs text-subtle">{hint}</span>}
      </dd>
    </Card>
  );
}

/** Minutes as "12 min", "3 h" or "2 d". */
export function useDuration() {
  const t = useTranslations("home.duration");
  const locale = useLocale() as AppLocale;
  return (minutes: number) => {
    const [unit, n] = minutes < 60 ? (["min", minutes] as const) : minutes < 2880 ? (["hour", minutes / 60] as const) : (["day", minutes / 1440] as const);
    return t(unit, { n: formatNumber(n, { locale, maximumFractionDigits: unit === "min" ? 0 : 1 }) });
  };
}

export function KpiStrip({ orgId, timeZone, scope, firstReply }: Ctx & { scope: Scope; firstReply: boolean }) {
  const t = useTranslations("home.kpi");
  const locale = useLocale() as AppLocale;
  const query = useLeadStats(orgId, true);
  const performance = usePerformance(orgId, timeZone, firstReply);
  const duration = useDuration();
  // Refused or failed: the other numbers stay (the team card shows the error).
  const showReply = firstReply && !performance.error;
  const median = performance.data?.totals.enquiries.median_first_reply_minutes;
  if (query.error && isForbidden(query.error)) return null;
  if (query.error) {
    return (
      <Card>
        <ErrorState error={query.error} onRetry={() => void query.refetch()} />
      </Card>
    );
  }
  const n = (v: number | null | undefined, digits = 0) => formatNumber(v, { locale, maximumFractionDigits: digits });
  const d = query.data;
  const loading = query.isPending;
  return (
    <section aria-label={t("label")}>
      <dl className={cn("grid grid-cols-2 gap-3", { 3: "lg:grid-cols-3", 4: "lg:grid-cols-4", 5: "lg:grid-cols-5" }[3 + Number(scope === "org") + Number(showReply)])}>
        <Kpi label={t("newToday")} value={n(d?.new_today)} loading={loading} />
        <Kpi label={t("hot")} value={n(d?.hot_leads)} hint={t("hotHint")} loading={loading} />
        {scope === "org" && <Kpi label={t("unassigned")} value={n(d?.unassigned)} loading={loading} />}
        <Kpi label={t("avgScore")} value={n(d?.avg_score, 1)} loading={loading} />
        {showReply && (
          <Kpi label={t("firstReply")} value={median == null ? "—" : duration(median)} hint={t("firstReplyHint")} loading={performance.isPending} />
        )}
      </dl>
    </section>
  );
}

/* ── Needs attention ─────────────────────────────────────────────────────── */

type AttentionItem = { key: string; icon: ReactNode; label: string; tone: Tone; href: string };

export function NeedsAttention({
  orgId,
  unassigned,
  tasks,
  viewings,
  replies,
}: Ctx & { unassigned: boolean; tasks: Scope | null; viewings: Scope | null; replies: Scope | null }) {
  const t = useTranslations("home.attention");
  const stats = useLeadStats(orgId, unassigned);
  const overdue = useTasks(orgId, { due: "overdue" }, tasks !== null);
  const unconfirmed = useUpcomingAppointments(orgId, "scheduled", viewings !== null);

  const waiting = useNeedsReply(orgId, replies !== null);

  type Source = { isPending: boolean; error: unknown; refetch: () => unknown };
  const usable = ([unassigned ? stats : null, tasks ? overdue : null, viewings ? unconfirmed : null, replies ? waiting : null] as Array<Source | null>).filter(
    (q): q is Source => q !== null && !(q.error && isForbidden(q.error)),
  );
  if (usable.length === 0) return null;

  const pending = usable.some((q) => q.isPending);
  const failed = usable.find((q) => q.error);

  const items: AttentionItem[] = [];
  const base = `/w/${orgId}`;
  // Same rule as the inbox's "Asked for a person" tag: until a person has taken the chat over.
  const rows = waiting.data?.rows ?? [];
  const askedCount = rows.filter((r) => r.handoff_requested_at && r.controller !== "agent").length;
  if (replies && askedCount > 0) {
    items.push({ key: "asked", icon: <UserRoundCheck />, label: t("asked", { count: askedCount }), tone: "danger", href: `${base}/inbox?filter=needs_reply` });
  }
  const waitingCount = rows.length - askedCount;
  if (replies && waitingCount > 0) {
    const label = waiting.data?.hasMore ? t("repliesMore", { count: waitingCount }) : t("replies", { count: waitingCount });
    items.push({ key: "replies", icon: <MessageCircleReply />, label, tone: "danger", href: `${base}/inbox?filter=needs_reply` });
  }
  if (unassigned && stats.data && stats.data.unassigned > 0) {
    items.push({ key: "unassigned", icon: <UserX />, label: t("unassigned", { count: stats.data.unassigned }), tone: "warning", href: `${base}/leads?view=unassigned` });
  }
  const overdueCount = overdue.data ? (overdue.data.total ?? overdue.data.items.length) : 0;
  if (tasks && overdueCount > 0) {
    items.push({ key: "overdue", icon: <ClipboardList />, label: t("overdue", { count: overdueCount }), tone: "danger", href: `${base}/tasks?tab=overdue` });
  }
  const unconfirmedCount = unconfirmed.data ? (unconfirmed.data.total ?? unconfirmed.data.items.length) : 0;
  if (viewings && unconfirmedCount > 0) {
    items.push({ key: "unconfirmed", icon: <CalendarClock />, label: t("unconfirmed", { count: unconfirmedCount }), tone: "warning", href: `${base}/calendar` });
  }

  const scope: Scope = unassigned || tasks === "org" || viewings === "org" || replies === "org" ? "org" : "mine";

  return (
    <Widget headingId="home-attention" title={t("title")} description={t("description")} scope={scope}>
      {pending ? (
        <SkeletonRows rows={3} className="p-4" />
      ) : (
        <>
          {failed && (
            <ErrorState error={failed.error} onRetry={() => usable.forEach((q) => void q.refetch())} />
          )}
          {!failed && items.length === 0 && (
            <p className="flex items-center gap-2 px-4 py-6 text-sm text-muted">
              <CheckCircle2 aria-hidden className="size-4 text-success-fg" />
              {t("allClear")}
            </p>
          )}
          {items.length > 0 && (
            <ul className="divide-y divide-default">
              {items.map((item) => (
                <li key={item.key}>
                  <ItemLink href={item.href} icon={item.icon} tone={item.tone === "danger" ? "danger" : "warning"}>
                    {item.label}
                  </ItemLink>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Widget>
  );
}

/* ── Today's viewings ────────────────────────────────────────────────────── */

export function TodaysViewings({ orgId, timeZone, scope }: Ctx & { scope: Scope }) {
  const t = useTranslations("home.viewings");
  const tStatus = useTranslations("home.appointmentStatus");
  const locale = useLocale() as AppLocale;
  const query = useTodaysAppointments(orgId, timeZone, true);
  if (query.error && isForbidden(query.error)) return null;

  return (
    <Widget headingId="home-viewings" title={t("title")} description={t("description")} scope={scope}>
      <QueryBody query={query}>
        {(page) => {
          const items = page.items;
          const truncated = page.hasMore;
          if (items.length === 0) return <p className="px-4 py-6 text-sm text-muted">{t("empty")}</p>;
          return (
            <>
              <ul className="divide-y divide-default">
                {items.map((a) => (
                  <li key={a.id} className="flex items-start gap-3 px-4 py-3">
                    <time
                      dateTime={a.scheduled_at}
                      className="w-12 shrink-0 pt-0.5 text-sm font-semibold tabular-nums text-default"
                    >
                      {formatTime(a.scheduled_at, { locale, timeZone })}
                    </time>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-default">{a.lead_name ? <bdi>{a.lead_name}</bdi> : t("unnamed")}</p>
                      <p className="truncate text-sm text-muted">
                        {a.property_title ? <bdi>{a.property_title}</bdi> : t("noProperty")}
                        {scope === "org" && a.agent_name && (
                          <>
                            {" · "}
                            {t.rich("with", { agent: a.agent_name, name: (chunks) => <bdi>{chunks}</bdi> })}
                          </>
                        )}
                      </p>
                    </div>
                    <StatusBadge
                      tone={statusTone("appointment", a.status)}
                      label={tStatus.has(a.status) ? tStatus(a.status) : a.status}
                      className="shrink-0"
                    />
                  </li>
                ))}
              </ul>
              {truncated && <p className="border-t border-default px-4 py-2 text-xs text-muted">{t("more", { count: items.length })}</p>}
            </>
          );
        }}
      </QueryBody>
    </Widget>
  );
}

/* ── My tasks due today ──────────────────────────────────────────────────── */

const TASKS_SHOWN = 6;

export function MyTasksToday({ orgId, timeZone }: Ctx) {
  const t = useTranslations("home.tasks");
  const locale = useLocale() as AppLocale;
  const query = useTasks(orgId, { due: "today", mine: true }, true);
  if (query.error && isForbidden(query.error)) return null;

  return (
    <Widget headingId="home-tasks" title={t("title")}>
      <QueryBody query={query}>
        {(page) => {
          if (page.items.length === 0) return <p className="px-4 py-6 text-sm text-muted">{t("empty")}</p>;
          const tasks = [...page.items].sort((a, b) => a.due_at.localeCompare(b.due_at));
          const shown = tasks.slice(0, TASKS_SHOWN);
          const rest = (page.total ?? tasks.length) - shown.length;
          return (
            <>
              <ul className="divide-y divide-default">
                {shown.map((task) => (
                  <li key={task.id} className="flex items-start gap-3 px-4 py-3">
                    <time dateTime={task.due_at} className="w-12 shrink-0 pt-0.5 text-sm tabular-nums text-muted">
                      {formatTime(task.due_at, { locale, timeZone })}
                    </time>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-default">
                        <bdi>{task.title}</bdi>
                      </p>
                      <p className="text-xs text-muted">{t.has(`kind.${task.kind}`) ? t(`kind.${task.kind}`) : t("kind.other")}</p>
                    </div>
                    {task.overdue && <StatusBadge tone="danger" label={t("overdue")} className="shrink-0" />}
                  </li>
                ))}
              </ul>
              {rest > 0 && <p className="border-t border-default px-4 py-2 text-xs text-muted">{t("more", { count: rest })}</p>}
            </>
          );
        }}
      </QueryBody>
    </Widget>
  );
}

/* ── Pipeline snapshot ───────────────────────────────────────────────────── */

export function PipelineSnapshot({ orgId, scope }: Ctx & { scope: Scope }) {
  const t = useTranslations("home.pipeline");
  const stageName = useStageName();
  const locale = useLocale() as AppLocale;
  const query = usePipelineSnapshot(orgId, true);
  if (query.error && isForbidden(query.error)) return null;

  return (
    <Widget headingId="home-pipeline" title={t("title")} description={t("description")} scope={scope}>
      <QueryBody query={query} rows={4}>
        {(stages) => {
          if (stages.length === 0) return <p className="px-4 py-6 text-sm text-muted">{t("empty")}</p>;
          const max = Math.max(1, ...stages.map((s) => s.count));
          return (
            <ul className="flex flex-col gap-3 px-4 py-4">
              {[...stages]
                .sort((a, b) => a.position - b.position)
                .map((s) => (
                  <li key={s.id} aria-label={t("stageCount", { stage: stageName(s), count: s.count })}>
                    <div aria-hidden className="flex items-baseline justify-between gap-3 text-sm">
                      <bdi className="truncate text-default">{stageName(s)}</bdi>
                      <span className="tabular-nums font-medium text-default">{formatNumber(s.count, { locale })}</span>
                    </div>
                    <div aria-hidden className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                      <div
                        className={cn(
                          "h-full rounded-full",
                          s.kind === "won" ? "bg-success-solid" : s.kind === "lost" ? "bg-neutral-solid" : "bg-brand-solid",
                        )}
                        style={{ width: `${(s.count / max) * 100}%` }}
                      />
                    </div>
                  </li>
                ))}
            </ul>
          );
        }}
      </QueryBody>
    </Widget>
  );
}

/* ── AI assistant health ─────────────────────────────────────────────────── */

const BUDGET_TONE: Record<TokenBudget["state"], Tone> = { ok: "success", warning: "warning", throttled: "danger", hard_limit: "danger" };

export function AiHealth({ orgId }: Ctx) {
  const t = useTranslations("home.ai");
  const locale = useLocale() as AppLocale;
  const stats = useOrgAIStats(orgId, true);
  const budget = useTokenBudget(orgId, true);
  if (stats.error && isForbidden(stats.error)) return null;

  const pct = (v: number) => `${formatNumber(v, { locale, maximumFractionDigits: 1 })}%`;

  return (
    <Widget headingId="home-ai" title={t("title")} description={t("description")}>
      <QueryBody query={stats} rows={3}>
        {(s) => (
          <div className="flex flex-col gap-4 px-4 py-4">
            <dl className="grid grid-cols-3 gap-3">
              <div>
                <dt className="text-xs text-muted">{t("conversations")}</dt>
                <dd className="mt-0.5 text-lg font-semibold tabular-nums text-default">{formatNumber(s.leads_with_convos, { locale })}</dd>
              </div>
              <div>
                <dt className="text-xs text-muted">{t("successRate")}</dt>
                <dd className="mt-0.5 text-lg font-semibold tabular-nums text-default">
                  {pct(s.chat_success_rate)}
                  <span className="block text-[11px] font-normal text-subtle">{t("successHint")}</span>
                </dd>
              </div>
              <div>
                <dt className="text-xs text-muted">{t("waiting")}</dt>
                <dd className="mt-0.5 flex items-center gap-1 text-lg font-semibold tabular-nums text-default">
                  {formatNumber(s.routing_queue, { locale })}
                  {s.routing_queue > 0 && <AlertTriangle aria-hidden className="size-4 text-warning-fg" />}
                </dd>
              </div>
            </dl>
            <div>
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="text-muted">{t("budget")}</span>
                {budget.data && budget.data.enforced !== false && <StatusBadge tone={BUDGET_TONE[budget.data.state] ?? "neutral"} label={t(`budgetState.${budget.data.state}`)} />}
              </div>
              {budget.isPending ? (
                <Skeleton className="mt-2 h-2 w-full" />
              ) : budget.data?.enforced === false ? (
                // Backend ADR-115: the organization's own AI provider answers; the plan limit is not used.
                <p className="mt-1 text-sm text-muted">{t("budgetOwn")}</p>
              ) : budget.data ? (
                <div
                  role="meter"
                  aria-label={t("budget")}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-valuenow={Math.min(100, Math.round(budget.data.percent))}
                  aria-valuetext={pct(budget.data.percent)}
                  className="mt-2 flex items-center gap-3"
                >
                  <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted">
                    <div
                      className={cn("h-full rounded-full", budget.data.state === "ok" ? "bg-brand-solid" : budget.data.state === "warning" ? "bg-warning-solid" : "bg-danger-solid")}
                      style={{ width: `${Math.min(100, budget.data.percent)}%` }}
                    />
                  </div>
                  <span className="text-sm tabular-nums text-default">{pct(budget.data.percent)}</span>
                </div>
              ) : (
                <p className="mt-1 text-sm text-muted">{t("budgetUnavailable")}</p>
              )}
            </div>
          </div>
        )}
      </QueryBody>
    </Widget>
  );
}
