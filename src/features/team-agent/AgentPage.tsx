"use client";

/**
 * SCR-ORG-085 Agent profile & stats (FE-ORG-008, `/w/[orgId]/team/agents/[agentId]`). Replaces the legacy
 * `/organization/agents/[id]`. Against `pakpropai@f07cff4`:
 *
 *  - `leads/assignment/team/` (org staff, `routing.view`): the agent's row — availability, employment, cities,
 *    areas, languages, specializations, open leads against their limit, paused, whether routing gives them new
 *    leads. Changes go through `PATCH leads/assignment/team/{id}/` (`routing.configure`), as on Routing.
 *  - `organizations/me/members/` (org staff): their role and since when they are a member, when the agent has
 *    an account in the organization (outside freelancers have none).
 *  - `reports/agent-performance/?agent=` (`reports.view_org`): their figures for a period in this organization,
 *    with the trend. The legacy page used `agents/{id}/stats/`, which refuses team and sales managers and
 *    counts leads from every organization the agent worked for — not used.
 *
 * Who: `routing.view` (owner, org admin, team and sales managers, CRM operator). The figures need
 * `reports.view_org` (a CRM operator sees the routing part only); "their leads" needs `leads.view_all`.
 */
import { ArrowLeft, BarChart3, ExternalLink, Lock, UserRound } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Switch } from "@/components/ui/Choice";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Card, CardHeader } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { formatDate, formatZoneName, type AppLocale } from "@/lib/format";
import { languageName } from "@/lib/format/language";
import { useCan } from "@/lib/permissions/react";
import { useSession } from "@/lib/session/use-session";
import { Kpis, PerfError, PeriodTrend, TilesSkeleton } from "@/features/analytics/PerformancePage";
import { RangeBar, useFormatRange, useRangeState } from "@/features/analytics/RangeBar";
import { readInterval, usePerformance } from "@/features/analytics/api";
import { rangeDays } from "@/features/analytics/range";
import { CapDialog, REASON_TONE } from "@/features/routing/RoutingPage";
import { ProfileDialog } from "@/features/routing/ProfileDialog";
import { blockReason, useRules, useTeam, useUpdateAgentRouting, type TeamAgent } from "@/features/routing/api";
import { useMembers } from "@/features/team/api";

const AVAILABILITY = ["available", "busy", "offline"];

export function AgentPage({ orgId, agentId }: { orgId: string; agentId: string }) {
  const t = useTranslations("teamAgent");
  const allowed = useCan("routing.view");
  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 md:p-6">
      <Link
        href={`/w/${orgId}/team`}
        className="inline-flex min-h-6 items-center gap-1 text-sm text-brand-fg hover:underline focus-visible:outline-2 focus-visible:outline-focus"
      >
        <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
        {t("back")}
      </Link>
      {!allowed ? (
        <EmptyState icon={<Lock />} title={t("noAccess.title")} description={t("noAccess.body")} headingLevel={1} />
      ) : !/^\d+$/.test(agentId) ? (
        <NotFound />
      ) : (
        <AgentScreen orgId={orgId} agentId={agentId} />
      )}
    </div>
  );
}

function NotFound() {
  const t = useTranslations("teamAgent");
  return <EmptyState headingLevel={1} icon={<UserRound />} title={t("notFound.title")} description={t("notFound.body")} />;
}

function AgentScreen({ orgId, agentId }: { orgId: string; agentId: string }) {
  const t = useTranslations("teamAgent");
  const tTeam = useTranslations("routing.team");
  const tRole = useTranslations("workspace.orgRole");
  const locale = useLocale() as AppLocale;
  const { data: session } = useSession();
  const canEdit = useCan("routing.configure");
  const canFigures = useCan("reports.view_org");
  const canLeads = useCan("leads.view_all");
  const team = useTeam(orgId);
  const rules = useRules(orgId);
  const members = useMembers(orgId);

  if (team.isPending) return <SkeletonRows rows={8} />;
  if (team.error) return <ErrorState headingLevel={1} error={team.error} onRetry={() => team.refetch()} variant="page" />;
  const agent = team.data.find((a) => a.agent_id === agentId);
  if (!agent) return <NotFound />;

  // Members load on their own; the page never waits for them (outside freelancers have no membership).
  const member = members.data?.find((m) => m.agent_id != null && String(m.agent_id) === agentId);
  const reason = agent.receives_leads ? null : (blockReason(agent, rules.data?.only_available ?? false) ?? "inactive");
  const availability = AVAILABILITY.includes(agent.availability_status) ? agent.availability_status : "unknown";

  return (
    <>
      <header className="space-y-2">
        <h1 className="break-words text-2xl font-semibold text-default">
          <bdi>{agent.name}</bdi>
        </h1>
        <p className="flex flex-wrap items-center gap-2 text-sm text-muted">
          {reason ? <StatusBadge tone={REASON_TONE[reason]} label={tTeam(`reasons.${reason}`)} /> : <StatusBadge tone="success" label={tTeam("receives")} />}
          {agent.employment_type === "freelance" && <StatusBadge tone="neutral" label={tTeam("freelance")} />}
          <span>{tTeam(`availability.${availability}`)}</span>
          {member && (
            <>
              <span aria-hidden>·</span>
              <span>{tRole.has(member.role) ? tRole(member.role) : member.role}</span>
              <span aria-hidden>·</span>
              <span>{t("memberSince", { date: formatDate(member.joined_at, { locale, timeZone: session?.timeZone ?? undefined }) })}</span>
            </>
          )}
        </p>
        {members.data && !member && <p className="text-xs text-muted">{t("noMembership")}</p>}
      </header>

      <div className="grid gap-4 lg:grid-cols-2">
        <RoutingCard orgId={orgId} agent={agent} canEdit={canEdit} />
        <MatchingCard orgId={orgId} agent={agent} canEdit={canEdit} />
      </div>

      <Card>
        <CardHeader level={2} title={t("leads.title")} />
        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <p className="text-sm text-default">
            {agent.cap == null ? tTeam("loadNoCap", { open: agent.open_leads }) : tTeam("load", { open: agent.open_leads, cap: agent.cap })}
          </p>
          {canLeads && (
            <Link
              href={`/w/${orgId}/leads?agent=${encodeURIComponent(agentId)}`}
              className="inline-flex min-h-6 items-center gap-1 text-sm font-medium text-brand-fg hover:underline focus-visible:outline-2 focus-visible:outline-focus"
            >
              {t("leads.open")}
              <ArrowLeft aria-hidden className="size-4 rotate-180 rtl:rotate-0" />
            </Link>
          )}
        </div>
      </Card>

      {canFigures ? <Figures orgId={orgId} agentId={agentId} /> : <p className="text-sm text-muted">{t("figures.noAccess")}</p>}
    </>
  );
}

/* ── routing ──────────────────────────────────────────────────────────────── */

function RoutingCard({ orgId, agent: a, canEdit }: { orgId: string; agent: TeamAgent; canEdit: boolean }) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("teamAgent.routing");
  const tTeam = useTranslations("routing.team");
  const toast = useToast();
  const update = useUpdateAgentRouting(orgId);
  const [capOpen, setCapOpen] = useState(false);
  return (
    <Card>
      <CardHeader level={2} title={t("title")} description={t("body")} />
      <dl className="divide-y divide-default text-sm">
        <Row label={t("limit")}>
          {a.max_open_leads != null ? t("ownLimit", { n: a.max_open_leads }) : a.cap != null ? t("teamLimit", { n: a.cap }) : t("noLimit")}
        </Row>
        <Row label={t("accepts")}>{a.accepts_leads ? t("yes") : t("pausedNow")}</Row>
      </dl>
      {canEdit && (
        <div className="flex flex-wrap items-center gap-3 border-t border-default p-4">
          <Switch
            label={tTeam("accepts")}
            checked={a.accepts_leads}
            disabled={update.isPending || !a.is_active}
            onCheckedChange={(v) =>
              update.mutate(
                { agentId: a.agent_id, changes: { accepts_leads: v } },
                {
                  onSuccess: () => toast({ tone: "success", title: v ? tTeam("resumed", { name: a.name }) : tTeam("paused", { name: a.name }) }),
                  onError: (e) => toast({ tone: "error", title: tTeam("failed"), description: errorMessage(e) }),
                },
              )
            }
          />
          <Button variant="secondary" size="sm" onClick={() => setCapOpen(true)} aria-label={tTeam("editCapFor", { name: a.name })}>
            {tTeam("editCap")}
          </Button>
        </div>
      )}
      {!canEdit && <p className="border-t border-default px-4 py-3 text-xs text-muted">{t("readOnly")}</p>}
      {capOpen && <CapDialog orgId={orgId} agent={a} onClose={() => setCapOpen(false)} />}
    </Card>
  );
}

function MatchingCard({ orgId, agent: a, canEdit }: { orgId: string; agent: TeamAgent; canEdit: boolean }) {
  const locale = useLocale() as AppLocale;
  const t = useTranslations("teamAgent.matching");
  const tTeam = useTranslations("routing.team");
  const [open, setOpen] = useState(false);
  const spec = (s: string) => (tTeam.has(`specializations.${s}`) ? tTeam(`specializations.${s}` as "specializations.plots") : s.replace(/_/g, " "));
  const list = (v: string[]) => (v.length ? <bdi dir="auto">{v.join(", ")}</bdi> : <span className="text-subtle">—</span>);
  return (
    <Card>
      <CardHeader
        level={2}
        title={t("title")}
        description={t("body")}
        actions={
          canEdit ? (
            <Button variant="secondary" size="sm" onClick={() => setOpen(true)} aria-label={tTeam("profile.editFor", { name: a.name })}>
              {t("edit")}
            </Button>
          ) : undefined
        }
      />
      <dl className="divide-y divide-default text-sm">
        <Row label={tTeam("cities")}>{list(a.cities)}</Row>
        <Row label={tTeam("areas")}>{list(a.areas)}</Row>
        <Row label={tTeam("languages")}>{list(a.languages.map((l) => languageName(l, locale)))}</Row>
        <Row label={tTeam("specializationsLabel")}>{a.specializations.length ? a.specializations.map(spec).join(", ") : <span className="text-subtle">—</span>}</Row>
      </dl>
      {open && <ProfileDialog orgId={orgId} agent={a} onClose={() => setOpen(false)} />}
    </Card>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="grid gap-1 px-4 py-3 sm:grid-cols-[10rem_1fr]">
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 break-words text-default">{children}</dd>
    </div>
  );
}

/* ── figures ──────────────────────────────────────────────────────────────── */

function Figures({ orgId, agentId }: { orgId: string; agentId: string }) {
  const t = useTranslations("teamAgent.figures");
  const ta = useTranslations("analytics");
  const locale = useLocale() as AppLocale;
  const search = useSearchParams();
  const state = useRangeState();
  const formatRange = useFormatRange();
  const id = Number(agentId);
  const interval = readInterval(search.get("interval"), state.range);
  const perf = usePerformance(orgId, state.range, id, true, interval);
  const prev = usePerformance(orgId, state.previous, id, state.compare);
  const row = perf.data?.agents.find((a) => a.agent_id === id);
  const before = state.compare ? prev.data?.agents.find((a) => a.agent_id === id) : undefined;

  return (
    <section aria-labelledby="figures-heading" className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="figures-heading" className="flex items-center gap-2 text-lg font-semibold text-default">
            <BarChart3 aria-hidden className="size-5 text-muted" />
            {t("title")}
          </h2>
          <p className="text-sm text-muted">{t("body")}</p>
        </div>
        <Link
          href={`/w/${orgId}/analytics?agent=${encodeURIComponent(agentId)}`}
          className="inline-flex min-h-6 items-center gap-1 text-sm font-medium text-brand-fg hover:underline focus-visible:outline-2 focus-visible:outline-focus"
        >
          {t("onPerformance")}
          <ExternalLink aria-hidden className="size-4" />
        </Link>
      </div>
      <RangeBar key={`${state.preset}-${state.range.from}-${state.range.to}`} state={state} />
      {perf.data && (
        <p className="text-sm text-muted" aria-live="polite">
          {ta("period", { range: formatRange({ from: perf.data.from, to: perf.data.to }), zone: formatZoneName(perf.data.timezone, locale) })}
          {state.compare && <> · {ta("comparedWith", { range: formatRange(state.previous) })}</>}
        </p>
      )}
      {perf.isPending ? (
        <TilesSkeleton />
      ) : perf.isError ? (
        <PerfError error={perf.error} onRetry={() => void perf.refetch()} />
      ) : !row ? (
        // Routing lists outside freelancers; the report only the organization's own agents.
        <EmptyState title={t("none.title")} description={t("none.body")} />
      ) : (
        <>
          <Kpis now={row} before={before} comparison={ta("vsPrevious", { days: rangeDays(state.range) })} comparing={state.compare && prev.isPending} />
          <PeriodTrend perf={perf} interval={interval} />
        </>
      )}
    </section>
  );
}
