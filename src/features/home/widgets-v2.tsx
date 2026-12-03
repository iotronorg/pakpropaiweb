"use client";

/** Home dashboard v2 widgets (FE-ORG-005): insights, team results, listings needing action, plan usage. */
import { useLocale, useTranslations } from "next-intl";
import { CheckCircle2, Clock, FilePen, Flame, Hourglass, MessageSquareWarning, OctagonAlert, TimerReset } from "lucide-react";
import type { ReactNode } from "react";
import { formatNumber, type AppLocale } from "@/lib/format";
import { cn } from "@/lib/utils";
import { ErrorState } from "@/components/ui/ErrorState";
import { StatusBadge } from "@/components/ui/StatusBadge";
import {
  HOT_SCORE,
  rankAgents,
  replyInsights,
  useHotWaiting,
  useListingActions,
  useNeedsReply,
  usePerformance,
  usePlanUsage,
  type ListingAction,
} from "./api";
import type { Scope } from "./layout";
import { ItemLink, QueryBody, Widget, isForbidden, useDuration, type Ctx } from "./widgets";

/** Shown only when a rule finds something; the rules are plain (no AI call). */
export function Insights({ orgId, timeZone, scope, performance }: Ctx & { scope: Scope; performance: boolean }) {
  const t = useTranslations("home.insights");
  const inbox = useNeedsReply(orgId, true);
  const hot = useHotWaiting(orgId, true);
  const report = usePerformance(orgId, timeZone, performance);

  // Inbox and report failures are shown by Needs attention and the team card.
  const failed = hot.error && !isForbidden(hot.error) ? hot.error : null;
  const { hotWaiting, closing } = replyInsights(inbox.data?.rows ?? [], hot.data ?? []);
  const unanswered = report.data?.totals.enquiries.unanswered ?? 0;
  if (!failed && hotWaiting + closing + unanswered === 0) return null;

  const base = `/w/${orgId}`;
  return (
    <Widget headingId="home-insights" title={t("title")} scope={scope}>
      {failed && <ErrorState error={failed} onRetry={() => void hot.refetch()} />}
      <ul className="divide-y divide-default">
        {hotWaiting > 0 && (
          <li>
            <ItemLink href={`${base}/leads?view=needs_reply&score_min=${HOT_SCORE}`} icon={<Flame />} tone="danger">
              {t("hotWaiting", { count: hotWaiting })}
            </ItemLink>
          </li>
        )}
        {closing > 0 && (
          <li>
            <ItemLink href={`${base}/inbox?filter=needs_reply`} icon={<Hourglass />} tone="warning">
              {t("closing", { count: closing })}
            </ItemLink>
          </li>
        )}
        {unanswered > 0 && (
          <li>
            <ItemLink href={`${base}/inbox?filter=threads`} icon={<MessageSquareWarning />} tone="warning">
              {t("unanswered", { count: unanswered })}
            </ItemLink>
          </li>
        )}
      </ul>
    </Widget>
  );
}

const AGENTS_SHOWN = 5;

export function TeamPerformance({ orgId, timeZone }: Ctx) {
  const t = useTranslations("home.team");
  const locale = useLocale() as AppLocale;
  const duration = useDuration();
  const query = usePerformance(orgId, timeZone, true);
  if (query.error && isForbidden(query.error)) return null;
  const n = (v: number) => formatNumber(v, { locale });

  return (
    <Widget headingId="home-team" title={t("title")} description={t("description")} scope="org">
      <QueryBody query={query} rows={4}>
        {({ agents }) => {
          if (agents.length === 0) return <p className="px-4 py-6 text-sm text-muted">{t("empty")}</p>;
          const shown = rankAgents(agents).slice(0, AGENTS_SHOWN);
          const rest = agents.length - shown.length;
          const head = "px-2 py-2 text-end text-xs font-medium text-muted";
          const cell = "px-2 py-2.5 text-end tabular-nums text-default";
          return (
            <>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-default">
                    <th scope="col" className="py-2 pe-2 ps-4 text-start text-xs font-medium text-muted">{t("agent")}</th>
                    <th scope="col" className={head}>{t("firstReply")}</th>
                    <th scope="col" className={head}>{t("answered")}</th>
                    <th scope="col" className={cn(head, "pe-4")}>{t("viewings")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-default">
                  {shown.map((a) => (
                    <tr key={a.agent_id}>
                      <th scope="row" className="w-2/5 break-words py-2.5 pe-2 ps-4 text-start font-medium text-default">
                        <bdi>{a.name || t("unnamed")}</bdi>
                      </th>
                      <td className={cn(cell, "whitespace-nowrap")}>
                        {a.enquiries.median_first_reply_minutes == null ? "—" : duration(a.enquiries.median_first_reply_minutes)}
                      </td>
                      <td className={cn(cell, "whitespace-nowrap")}>
                        {a.enquiries.received === 0 ? "—" : t("ofTotal", { done: n(a.enquiries.answered), total: n(a.enquiries.received) })}
                      </td>
                      <td className={cn(cell, "pe-4")}>{n(a.viewings.completed)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {rest > 0 && <p className="border-t border-default px-4 py-2 text-xs text-muted">{t("more", { count: rest })}</p>}
            </>
          );
        }}
      </QueryBody>
    </Widget>
  );
}

const LISTING_ROWS: Array<{ key: ListingAction; tab: string; icon: ReactNode; tone: "danger" | "warning" | "info" }> = [
  { key: "suspended", tab: "suspended", icon: <OctagonAlert />, tone: "danger" },
  { key: "expiring", tab: "published", icon: <TimerReset />, tone: "warning" },
  { key: "draft", tab: "draft", icon: <FilePen />, tone: "info" },
  { key: "pending_review", tab: "pending_review", icon: <Clock />, tone: "info" },
];

export function ListingsToFix({ orgId, scope }: Ctx & { scope: Scope }) {
  const t = useTranslations("home.listings");
  const query = useListingActions(orgId, scope);
  if (query.error && isForbidden(query.error)) return null;

  return (
    <Widget headingId="home-listings" title={t("title")} scope={scope}>
      <QueryBody query={query} rows={3}>
        {(counts) => {
          const rows = LISTING_ROWS.filter((r) => counts[r.key] > 0);
          if (rows.length === 0)
            return (
              <p className="flex items-center gap-2 px-4 py-6 text-sm text-muted">
                <CheckCircle2 aria-hidden className="size-4 text-success-fg" />
                {t("empty")}
              </p>
            );
          return (
            <ul className="divide-y divide-default">
              {rows.map((r) => (
                <li key={r.key}>
                  <ItemLink href={`/w/${orgId}/listings?tab=${r.tab}`} icon={r.icon} tone={r.tone}>
                    {t(r.key, { count: counts[r.key] })}
                  </ItemLink>
                </li>
              ))}
            </ul>
          );
        }}
      </QueryBody>
    </Widget>
  );
}

const USAGE_ROWS = ["agents", "inventory", "wa_tokens"] as const;
/** The backend never counts listings, nor agents who join by invite (FBG-090): show those limits, not "used". */
const COUNTED: ReadonlySet<string> = new Set(["wa_tokens"]);

export function PlanUsageCard({ orgId }: Ctx) {
  const t = useTranslations("home.plan");
  const locale = useLocale() as AppLocale;
  const query = usePlanUsage(orgId, true);
  if (query.error && isForbidden(query.error)) return null;
  const n = (v: number) => formatNumber(v, { locale });

  return (
    <Widget headingId="home-plan" title={t("title")}>
      <QueryBody query={query} rows={3}>
        {({ plan, usage }) => (
          <div className="flex flex-col gap-4 px-4 py-4">
            <p className="flex items-center justify-between gap-2 text-sm text-muted">
              {t("plan")}
              <StatusBadge tone="neutral" label={t.has(`plans.${plan}`) ? t(`plans.${plan}`) : plan} />
            </p>
            {USAGE_ROWS.map((key) => {
              const u = usage[key];
              if (!u) return null;
              // No limit: there is nothing to measure against, so only the number is shown.
              const pct = u.limit === null || !COUNTED.has(key) ? null : u.limit === 0 ? 100 : (u.used / u.limit) * 100;
              const text = !COUNTED.has(key)
                ? u.limit === null
                  ? t("noLimit")
                  : t("upTo", { limit: n(u.limit) })
                : u.limit === null ? t("unlimited", { used: n(u.used) }) : t("of", { used: n(u.used), limit: n(u.limit) });
              return (
                <div key={key}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="text-muted">{t(key)}</span>
                    <span className="tabular-nums text-default">{text}</span>
                  </div>
                  {pct !== null && (
                    <div
                      role="meter"
                      aria-label={t(key)}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.min(100, Math.round(pct))}
                      aria-valuetext={text}
                      className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted"
                    >
                      <div
                        className={cn("h-full rounded-full", pct >= 100 ? "bg-danger-solid" : pct >= 80 ? "bg-warning-solid" : "bg-brand-solid")}
                        style={{ width: `${Math.min(100, pct)}%` }}
                      />
                    </div>
                  )}
                  {pct !== null && pct >= 80 && <p className="mt-1 text-xs text-muted">{t(pct >= 100 ? "reached" : "near")}</p>}
                </div>
              );
            })}
          </div>
        )}
      </QueryBody>
    </Widget>
  );
}
