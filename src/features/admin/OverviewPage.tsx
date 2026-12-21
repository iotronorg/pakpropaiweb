"use client";

/**
 * SCR-ADM-001 Overview (FE-ADMIN-001): what needs attention, how the platform is doing, and recent
 * security events. Each figure appears only when the person's role covers its section and is loaded
 * on its own; a refusal (403 — e.g. an endpoint that checks one exact role) hides that figure, any
 * other failure shows "couldn't load" with a retry beside it.
 */
import type { UseQueryResult } from "@tanstack/react-query";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Card, CardHeader } from "@/components/ui/Surface";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatusBadge, type Tone } from "@/components/ui/StatusBadge";
import { toApiError } from "@/lib/api/errors";
import { formatDateTime, formatMoney, formatNumber, formatRelative, type AppLocale } from "@/lib/format";
import { moderationScope } from "@/lib/permissions/capabilities";
import { useCan } from "@/lib/permissions/react";
import { useSession } from "@/lib/session/use-session";
import { cn } from "@/lib/utils";
import { useQueueSummary } from "@/features/moderation/api";
import { useInvoiceRequests } from "./billing-api";
import {
  useActiveKillSwitches,
  useActiveOrganizations,
  useAiCostWeek,
  useCircuits,
  useFraudStats,
  usePendingAgents,
  usePendingVerifications,
  useRecentSecurityEvents,
  type ApiSecurityEvent,
} from "./api";

const refused = (q: UseQueryResult<unknown>) => q.isError && toApiError(q.error).status === 403;

/** One figure. Hidden when refused; a link when there is a page for it. */
function Figure<T>({
  show,
  query,
  label,
  href,
  value,
  hint,
  attention,
}: {
  /** The role covers it (the query is only enabled then). */
  show: boolean;
  query: UseQueryResult<T>;
  label: string;
  href?: string;
  value: (data: T) => ReactNode;
  hint?: (data: T) => ReactNode;
  /** Highlights the tile (e.g. something waiting). */
  attention?: (data: T) => boolean;
}) {
  const t = useTranslations("admin.overview");
  if (!show || refused(query)) return null;
  const data = query.data;
  const loud = data !== undefined && attention?.(data);
  const body = (
    <>
      <p className="text-sm text-muted">{label}</p>
      {query.isPending ? (
        <Skeleton className="mt-2 h-7 w-16" />
      ) : data === undefined ? (
        <p className="mt-1 text-sm text-danger-fg">{t("failed")}</p>
      ) : (
        <>
          <p className="mt-1 text-2xl font-semibold tabular-nums text-default"><bdi>{value(data)}</bdi></p>
          {hint && <p className="mt-1 text-xs text-subtle">{hint(data)}</p>}
        </>
      )}
    </>
  );
  const box = cn(
    "block h-full rounded-card border bg-surface p-4",
    loud ? "border-warning-border" : "border-default",
  );
  return (
    <li aria-busy={query.isPending || undefined}>
      {query.isError && data === undefined ? (
        <div className={box}>
          {body}
          <button
            type="button"
            onClick={() => void query.refetch()}
            className="mt-2 text-sm font-medium text-brand-fg underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            {t("retry")}
          </button>
        </div>
      ) : href ? (
        <Link href={href} className={cn(box, "hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus")}>
          {body}
        </Link>
      ) : (
        <div className={box}>{body}</div>
      )}
    </li>
  );
}

function Grid({ title, show, children }: { title: string; show: boolean; children: ReactNode }) {
  if (!show) return null;
  return (
    <section aria-label={title} className="space-y-3 [&:not(:has(li))]:hidden">
      <h2 className="text-base font-semibold text-default">{title}</h2>
      {/* Every figure refused → the `:has` rule above hides the section too. */}
      <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">{children}</ul>
    </section>
  );
}

const SEVERITY_TONE: Record<number, Tone> = { 1: "neutral", 2: "warning", 3: "danger", 4: "danger" };

function SecurityEvents({ locale, timeZone }: { locale: AppLocale; timeZone?: string }) {
  const t = useTranslations("admin.overview");
  const tAll = useTranslations();
  const can = useCan("admin.audit");
  const query = useRecentSecurityEvents(can);
  if (!can || refused(query)) return null;
  return (
    <Card>
      <CardHeader title={t("security.title")} description={t("security.description")} level={2} />
      {query.isPending ? (
        <div className="space-y-2 p-4" aria-busy="true">
          <Skeleton className="h-5 w-full" />
          <Skeleton className="h-5 w-3/4" />
        </div>
      ) : query.isError ? (
        <p className="p-4 text-sm text-danger-fg">
          {t("failed")}{" "}
          <button type="button" onClick={() => void query.refetch()} className="font-medium text-brand-fg underline-offset-2 hover:underline">
            {t("retry")}
          </button>
        </p>
      ) : query.data.length === 0 ? (
        <p className="p-4 text-sm text-muted">{t("security.none")}</p>
      ) : (
        <ul className="divide-y divide-default">
          {query.data.map((e: ApiSecurityEvent) => (
            <li key={e.id} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-sm">
              <StatusBadge tone={SEVERITY_TONE[e.severity] ?? "neutral"} label={tAll.has(`admin.system.security.severity.${e.severity}`) ? tAll(`admin.system.security.severity.${e.severity}` as "admin.system.security.severity.1") : e.severity_display} />
              <span className="font-medium text-default" lang="en">{e.event_type_display}</span>
              <span className="min-w-0 flex-1 truncate text-muted" dir="ltr">
                {e.http_method} {e.endpoint}
              </span>
              <time dateTime={e.created_at} title={formatDateTime(e.created_at, { locale, timeZone, withZone: true })} className="text-xs text-subtle">
                {formatRelative(e.created_at, { locale, timeZone })}
              </time>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

export function OverviewPage() {
  const t = useTranslations("admin.overview");
  const locale = useLocale() as AppLocale;
  const { data: session } = useSession();
  const timeZone = session?.timeZone ?? undefined;
  const n = (v: number) => formatNumber(v, { locale });

  const canAgents = useCan("admin.agents.approve");
  const canVerification = useCan("admin.verification");
  const canFraud = useCan("admin.fraud");
  const canOrgs = useCan("admin.orgs.read");
  const canCosts = useCan("admin.ai.costs");
  const canKill = useCan("admin.ai.kill_switch");
  const canSystem = useCan("admin.system");
  const globalModerator = session ? moderationScope(session) === "*" : false;

  const canBilling = useCan("admin.billing");

  const agents = usePendingAgents(canAgents);
  const verifications = usePendingVerifications(canVerification);
  const moderation = useQueueSummary(globalModerator);
  const fraud = useFraudStats(canFraud);
  const invoices = useInvoiceRequests(canBilling);
  const orgs = useActiveOrganizations(canOrgs);
  const costs = useAiCostWeek(canCosts);
  const kill = useActiveKillSwitches(canKill);
  const circuits = useCircuits(canSystem);

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <header>
        <h1 className="text-2xl font-semibold text-default">{t("title")}</h1>
        <p className="mt-1 text-sm text-muted">{t("subtitle")}</p>
      </header>

      <Grid title={t("attention")} show={canAgents || canVerification || globalModerator || canFraud || canBilling}>
        <Figure show={canAgents} query={agents} label={t("agents")} href="/admin/agents" value={n} attention={(v) => v > 0} />
        <Figure show={canVerification} query={verifications} label={t("verifications")} href="/admin/verification" value={n} attention={(v) => v > 0} />
        <Figure
          show={globalModerator}
          query={moderation}
          label={t("moderation")}
          href="/moderation"
          value={(q) => n(q.review + q.edited + q.reported + q.appeal)}
          hint={(q) => (q.overdue > 0 ? t("overdue", { count: q.overdue }) : t("noneOverdue"))}
          attention={(q) => q.overdue > 0}
        />
        <Figure show={globalModerator} query={moderation} label={t("threads")} href="/moderation/threads" value={(q) => n(q.threads)} attention={(q) => q.threads > 0} />
        <Figure show={canBilling} query={invoices} label={t("invoiceRequests")} href="/admin/billing" value={(r) => n(r.length)} attention={(r) => r.length > 0} />
        <Figure
          show={canFraud}
          query={fraud}
          label={t("fraud")}
          href="/admin/fraud"
          value={(f) => n(f.alerts_last_7_days)}
          hint={(f) => t("fraudHint", { count: f.blacklisted_tokens })}
          attention={(f) => f.alerts_last_7_days > 0}
        />
      </Grid>

      <Grid title={t("platform")} show={canOrgs || canCosts || canKill || canSystem}>
        <Figure show={canOrgs} query={orgs} label={t("organizations")} href="/admin/organizations" value={n} />
        <Figure
          show={canCosts}
          query={costs}
          label={t("aiCost")}
          href="/admin/ai/costs"
          value={(c) =>
            c.costs.length === 0 ? formatMoney(0, "USD", { locale }) : c.costs.map((row) => formatMoney(row.total, row.currency, { locale })).join(" · ")
          }
          hint={(c) => (c.unpriced > 0 ? t("aiCostUnpriced", { count: c.unpriced }) : t("aiCostHint", { count: c.conversations }))}
        />
        <Figure show={canKill} query={kill} label={t("killSwitches")} href="/admin/ai/kill-switches" value={n} hint={(v) => (v > 0 ? t("killSwitchesOn") : t("killSwitchesOff"))} attention={(v) => v > 0} />
        <Figure
          show={canSystem}
          query={circuits}
          label={t("circuits")}
          href="/admin/system/sla"
          value={(c) => (c.open.length === 0 ? t("circuitsOk") : t("circuitsOpen", { count: c.open.length }))}
          hint={(c) =>
            c.open.length > 0
              ? c.open.join(", ")
              : c.halfOpen.length > 0
                ? t("circuitsRecovering", { names: c.halfOpen.join(", ") })
                : t("circuitsTotal", { count: c.total })
          }
          attention={(c) => c.open.length > 0}
        />
      </Grid>

      <SecurityEvents locale={locale} timeZone={timeZone} />
    </div>
  );
}
