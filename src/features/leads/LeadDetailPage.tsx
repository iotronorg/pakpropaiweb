"use client";

/**
 * SCR-ORG-011 Lead detail (FE-CRM-002), first version.
 *
 * Header: name, phone (or "not shared"), score, status, pipeline stage, agent.
 * Actions: move stage (`pipeline.move`), change status / notes (`leads.edit`),
 * assign from the suggested agents (`leads.assign`, developer accounts — FBG-002).
 * Tabs: Overview (AI summary, score factors, preferences, notes) · Conversation
 * (read-only, FE-WA-001) · Tasks · Viewings · Activity · Score history. Tab in `?tab=`.
 *
 * Not here yet: replying (FE-WA-002 — the legacy lead page still replies), Matches, Offers (P2).
 * Reached from Tasks and the Calendar; the leads list is blocked (FBG-002/015).
 */
import { CalendarDays, Lock, MessageSquare, Phone, Sparkles, UserPlus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Dialog, DialogContent } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { StatusBadge, scoreTone, statusTone } from "@/components/ui/StatusBadge";
import { Alert, Card } from "@/components/ui/Surface";
import { Tabs, TabsContent, TabsList, TabsTrigger, useTabParam } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/Toast";
import { errorMessage, toApiError } from "@/lib/api/errors";
import { formatDate, formatDateTime, formatMoney, formatNumber, formatPhone, type AppLocale } from "@/lib/format";
import { useCapabilities } from "@/lib/permissions/react";
import { useSession } from "@/lib/session/use-session";
import { statusLabel } from "@/features/calendar/CalendarPage";
import { Bubble, MessageLog, oldestFirst, useLeadMessages } from "@/features/inbox";
import {
  FACTOR_MAX,
  LEAD_STATUSES,
  useActivities,
  useAssignLead,
  useLead,
  useLeadAppointments,
  useLeadTasks,
  useMoveStage,
  useScoreHistory,
  useStages,
  useSuggestedAgents,
  useSummarize,
  useUpdateLead,
  type Lead,
  type ScoreFactors,
} from "./api";

const TABS = ["overview", "conversation", "tasks", "viewings", "activity", "score"] as const;

export function LeadDetailPage({ orgId, leadId }: { orgId: string; leadId: string }) {
  const t = useTranslations("lead");
  const caps = useCapabilities();
  if (!caps.has("leads.view_all") && !caps.has("leads.view_assigned")) {
    return (
      <div className="mx-auto max-w-5xl p-4 md:p-6">
        <EmptyState icon={<Lock />} title={t("noAccess.title")} description={t("noAccess.body")} />
      </div>
    );
  }
  return <LeadScreen orgId={orgId} leadId={leadId} />;
}

function LeadScreen({ orgId, leadId }: { orgId: string; leadId: string }) {
  const t = useTranslations("lead");
  const query = useLead(orgId, leadId);
  const [tab, setTab] = useTabParam(TABS);

  if (query.isPending) {
    return (
      <div className="mx-auto max-w-5xl p-4 md:p-6">
        <SkeletonRows rows={8} />
      </div>
    );
  }
  if (query.error) {
    return (
      <div className="mx-auto max-w-5xl p-4 md:p-6">
        {toApiError(query.error).kind === "not_found" ? (
          // 404 = missing or not visible; never say which.
          <EmptyState icon={<Lock />} title={t("notFound.title")} description={t("notFound.body")} />
        ) : (
          <ErrorState error={query.error} onRetry={() => query.refetch()} variant="page" />
        )}
      </div>
    );
  }
  const lead = query.data;
  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4 md:p-6">
      <Header orgId={orgId} lead={lead} />
      <Tabs value={tab} onValueChange={setTab}>
        <div className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
          <TabsList aria-label={t("tabsLabel")}>
            {TABS.map((v) => (
              <TabsTrigger key={v} value={v}>
                {t(`tabs.${v}`)}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>
        <TabsContent value="overview" className="mt-4 focus-visible:outline-none">
          <Overview orgId={orgId} lead={lead} />
        </TabsContent>
        <TabsContent value="conversation" className="mt-4 focus-visible:outline-none">
          <ConversationTab orgId={orgId} leadId={lead.id} active={tab === "conversation"} />
        </TabsContent>
        <TabsContent value="tasks" className="mt-4 focus-visible:outline-none">
          <TasksTab orgId={orgId} leadId={lead.id} active={tab === "tasks"} />
        </TabsContent>
        <TabsContent value="viewings" className="mt-4 focus-visible:outline-none">
          <ViewingsTab orgId={orgId} leadId={lead.id} active={tab === "viewings"} />
        </TabsContent>
        <TabsContent value="activity" className="mt-4 focus-visible:outline-none">
          <ActivityTab orgId={orgId} leadId={lead.id} active={tab === "activity"} />
        </TabsContent>
        <TabsContent value="score" className="mt-4 focus-visible:outline-none">
          <ScoreTab orgId={orgId} leadId={lead.id} active={tab === "score"} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

/* ── Header ──────────────────────────────────────────────────────────────── */

/** Replying still happens on the legacy lead page until FE-WA-002 (FE-SHELL-002). */
function useLegacyLeadHref(leadId: string) {
  const accountType = useSession().data?.user.accountType;
  const id = encodeURIComponent(leadId);
  return accountType === "agent" ? `/agent/leads/${id}` : accountType === "developer" ? `/organization/leads/${id}` : null;
}

function Header({ orgId, lead }: { orgId: string; lead: Lead }) {
  const t = useTranslations("lead");
  const tStatus = useTranslations("lead.status");
  const toast = useToast();
  const caps = useCapabilities();
  const canMove = caps.has("pipeline.move") && lead.organization != null;
  const canEdit = caps.has("leads.edit");
  const canAssign = caps.has("leads.assign");
  const stages = useStages(orgId, canMove);
  const move = useMoveStage(orgId, lead.id);
  const update = useUpdateLead(orgId, lead.id);
  const [assigning, setAssigning] = useState(false);
  const score = lead.intent_score;
  const conversationHref = useLegacyLeadHref(lead.id);

  const fail = (e: unknown) => toast({ tone: "error", title: t("failed"), description: errorMessage(e) });

  return (
    <header className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="break-words text-2xl font-semibold text-default">{lead.name ? <bdi>{lead.name}</bdi> : t("unnamed")}</h1>
          <p className="mt-1 text-sm">
            {lead.phone ? (
              <a href={`tel:${lead.phone}`} dir="ltr" className="inline-flex items-center gap-1 text-brand-fg hover:underline">
                <Phone aria-hidden className="size-3.5" />
                {formatPhone(lead.phone)}
              </a>
            ) : (
              <span className="text-muted">{lead.contact_withheld ? t("phoneWithheld") : t("noPhone")}</span>
            )}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {conversationHref && (
            <Link href={conversationHref} className={buttonClasses("secondary", "sm")}>
              <MessageSquare aria-hidden className="size-4" />
              {t("conversation")}
            </Link>
          )}
          {score != null && <StatusBadge tone={scoreTone(score)} label={t("score", { score })} />}
          <StatusBadge tone={statusTone("lead", lead.status)} label={tStatus.has(lead.status) ? tStatus(lead.status) : lead.status} />
        </div>
      </div>

      <dl className="grid gap-3 rounded-card border border-default bg-surface p-3 sm:grid-cols-3">
        <div>
          <dt className="text-xs text-muted">{t("stage")}</dt>
          <dd className="mt-1">
            {canMove && stages.data && lead.stage ? (
              <Select
                aria-label={t("stage")}
                value={lead.stage.id}
                disabled={move.isPending}
                onValueChange={(stage) =>
                  move.mutate(
                    { stage },
                    { onSuccess: (l) => toast({ tone: "success", title: t("moved", { stage: l.stage?.name ?? "" }) }), onError: fail },
                  )
                }
                options={stages.data.map((s) => ({ value: s.id, label: s.name }))}
              />
            ) : (
              <span className="text-sm font-medium text-default">{lead.stage?.name ?? t("noStage")}</span>
            )}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted">{t("statusLabel")}</dt>
          <dd className="mt-1">
            {canEdit ? (
              <Select
                aria-label={t("statusLabel")}
                value={lead.status}
                disabled={update.isPending}
                onValueChange={(status) =>
                  update.mutate({ status }, { onSuccess: () => toast({ tone: "success", title: t("statusSaved") }), onError: fail })
                }
                options={LEAD_STATUSES.map((s) => ({ value: s, label: tStatus(s) }))}
              />
            ) : (
              <span className="text-sm font-medium text-default">{tStatus.has(lead.status) ? tStatus(lead.status) : lead.status}</span>
            )}
          </dd>
        </div>
        <div>
          <dt className="text-xs text-muted">{t("agent")}</dt>
          <dd className="mt-1 flex flex-wrap items-center gap-2">
            <span className="text-sm font-medium text-default">{lead.assigned_agent_name ? <bdi>{lead.assigned_agent_name}</bdi> : t("unassigned")}</span>
            {canAssign && (
              <Button size="sm" variant="secondary" onClick={() => setAssigning(true)}>
                <UserPlus aria-hidden className="size-4" />
                {lead.assigned_agent_id ? t("reassign") : t("assign")}
              </Button>
            )}
          </dd>
        </div>
      </dl>
      {canAssign && <AssignDialog orgId={orgId} lead={lead} open={assigning} onOpenChange={setAssigning} />}
    </header>
  );
}

function AssignDialog({ orgId, lead, open, onOpenChange }: { orgId: string; lead: Lead; open: boolean; onOpenChange: (o: boolean) => void }) {
  const t = useTranslations("lead.assignDialog");
  const toast = useToast();
  const suggested = useSuggestedAgents(orgId, lead.id, open);
  const assign = useAssignLead(orgId, lead.id);
  const [error, setError] = useState<string | null>(null);
  return (
    <Dialog open={open} onOpenChange={(o) => { setError(null); onOpenChange(o); }}>
      {open && (
        <DialogContent title={t("title")} description={t("body")} size="sm">
          {suggested.isPending ? (
            <SkeletonRows rows={3} />
          ) : suggested.error ? (
            <ErrorState error={suggested.error} onRetry={() => suggested.refetch()} />
          ) : (suggested.data ?? []).length === 0 ? (
            <p className="text-sm text-muted">{t("none")}</p>
          ) : (
            <ul className="divide-y divide-default">
              {suggested.data!.map((a) => (
                <li key={a.id} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-default"><bdi>{a.name}</bdi></p>
                    {a.assignment?.open_leads != null && (
                      <p className="text-xs text-muted">{t("openLeads", { count: a.assignment.open_leads })}</p>
                    )}
                  </div>
                  <Button
                    size="sm"
                    disabled={assign.isPending || a.id === lead.assigned_agent_id}
                    onClick={() =>
                      assign.mutate(a.id, {
                        onSuccess: () => {
                          toast({ tone: "success", title: t("done", { name: a.name }) });
                          onOpenChange(false);
                        },
                        onError: (e) => setError(errorMessage(e)),
                      })
                    }
                  >
                    {a.id === lead.assigned_agent_id ? t("current") : t("pick")}
                  </Button>
                </li>
              ))}
            </ul>
          )}
          {error && <Alert tone="danger" title={error} className="mt-3" />}
        </DialogContent>
      )}
    </Dialog>
  );
}

/* ── Overview ────────────────────────────────────────────────────────────── */

function Overview({ orgId, lead }: { orgId: string; lead: Lead }) {
  const t = useTranslations("lead");
  const locale = useLocale() as AppLocale;
  const { data: session } = useSession();
  const timeZone = session?.timeZone ?? undefined;
  const factors = lead.score_factors && "total" in lead.score_factors ? (lead.score_factors as ScoreFactors) : null;
  const currency = lead.budget_currency || "PKR";
  const budget =
    lead.budget_min != null || lead.budget_max != null
      ? [lead.budget_min, lead.budget_max].map((v) => (v != null ? formatMoney(v, currency, { locale, compact: true }) : "…")).join(" – ")
      : t("unknown");

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="space-y-4">
        <Summary leadId={lead.id} />
        <Notes orgId={orgId} lead={lead} />
      </div>
      <div className="space-y-4">
        <Card className="p-4">
          <h2 className="text-sm font-semibold text-default">{t("details")}</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <Detail label={t("intent")}>{lead.intent ? t.has(`intents.${lead.intent}`) ? t(`intents.${lead.intent}` as "intents.buy") : lead.intent : t("unknown")}</Detail>
            <Detail label={t("budget")}><span dir="ltr">{budget}</span></Detail>
            <Detail label={t("location")}>{lead.location_interest ? <bdi>{lead.location_interest}</bdi> : t("unknown")}</Detail>
            <Detail label={t("source")}>{lead.source || t("unknown")}</Detail>
            <Detail label={t("created")}>{formatDate(lead.created_at, { locale, timeZone })}</Detail>
            <Detail label={t("lastContact")}>{lead.last_contacted_at ? formatDateTime(lead.last_contacted_at, { locale, timeZone }) : t("never")}</Detail>
          </dl>
        </Card>
        {factors && <Factors factors={factors} />}
      </div>
    </div>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-muted">{label}</dt>
      <dd className="text-end font-medium text-default">{children}</dd>
    </div>
  );
}

function Factors({ factors }: { factors: ScoreFactors }) {
  const t = useTranslations("lead.factors");
  const locale = useLocale() as AppLocale;
  return (
    <Card className="p-4">
      <h2 className="text-sm font-semibold text-default">{t("title")}</h2>
      <p className="mt-0.5 text-xs text-muted">{t("body")}</p>
      <ul className="mt-3 space-y-2.5">
        {(Object.keys(FACTOR_MAX) as Array<keyof typeof FACTOR_MAX>).map((k) => {
          const v = factors[k] ?? 0;
          const max = FACTOR_MAX[k];
          return (
            <li key={k}>
              <div className="flex justify-between text-sm">
                <span className="text-default">{t(k)}</span>
                <span className="tabular-nums text-muted">
                  {t("points", { value: formatNumber(v, { locale }), max: formatNumber(max, { locale }) })}
                </span>
              </div>
              <div className="mt-1 h-1.5 rounded-full bg-muted" aria-hidden>
                <div className="h-full rounded-full bg-brand-solid" style={{ width: `${Math.min(100, (v / max) * 100)}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function Summary({ leadId }: { leadId: string }) {
  const t = useTranslations("lead.summary");
  const summarize = useSummarize(leadId);
  const err = summarize.error ? toApiError(summarize.error) : null;
  return (
    <section aria-labelledby="lead-summary" className="space-y-3 rounded-card border border-ai-border bg-surface p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="lead-summary" className="flex items-center gap-2 text-sm font-semibold text-default">
          <Sparkles aria-hidden className="size-4 text-[var(--ds-ai-fg,currentColor)]" />
          {t("title")}
          <StatusBadge tone="ai" variant="solid" label={t("ai")} />
        </h2>
        <Button size="sm" variant="secondary" loading={summarize.isPending} onClick={() => summarize.mutate()}>
          {summarize.data ? t("again") : t("run")}
        </Button>
      </div>
      {summarize.data && summarize.data.message_count == null ? (
        // No messages yet: the backend answers in plain text, not with a model summary.
        <p className="text-sm text-muted">{t("noMessages")}</p>
      ) : summarize.data ? (
        <>
          <p className="whitespace-pre-line text-sm text-default" lang="en" dir="auto">
            {summarize.data.summary}
          </p>
          <p className="text-xs text-muted">
            {t("basedOn", { count: summarize.data.message_count! })} {t("check")}
          </p>
        </>
      ) : err ? (
        <Alert tone={err.status === 503 ? "warning" : "danger"} title={err.status === 503 ? t("unavailable") : t("failed")}>
          {err.status === 503 ? t("unavailableBody") : errorMessage(summarize.error)}
        </Alert>
      ) : (
        <p className="text-sm text-muted">{t("intro")}</p>
      )}
    </section>
  );
}

function Notes({ orgId, lead }: { orgId: string; lead: Lead }) {
  const t = useTranslations("lead.notes");
  const toast = useToast();
  const canEdit = useCapabilities().has("leads.edit");
  const update = useUpdateLead(orgId, lead.id);
  const [value, setValue] = useState(lead.notes ?? "");
  const dirty = value.trim() !== (lead.notes ?? "").trim();
  return (
    <Card className="p-4">
      <h2 className="text-sm font-semibold text-default">{t("title")}</h2>
      <p className="mt-0.5 text-xs text-muted">{t("body")}</p>
      {canEdit ? (
        <>
          <Textarea className="mt-3" rows={5} dir="auto" value={value} onChange={(e) => setValue(e.target.value)} aria-label={t("title")} />
          <div className="mt-2 flex justify-end gap-2">
            {dirty && (
              <Button size="sm" variant="ghost" onClick={() => setValue(lead.notes ?? "")}>
                {t("discard")}
              </Button>
            )}
            <Button
              size="sm"
              disabled={!dirty}
              loading={update.isPending}
              onClick={() =>
                update.mutate(
                  { notes: value.trim() },
                  {
                    onSuccess: () => toast({ tone: "success", title: t("saved") }),
                    onError: (e) => toast({ tone: "error", title: t("failed"), description: errorMessage(e) }),
                  },
                )
              }
            >
              {t("save")}
            </Button>
          </div>
        </>
      ) : (
        <p className="mt-3 whitespace-pre-line text-sm text-default" dir="auto">
          {lead.notes || t("none")}
        </p>
      )}
    </Card>
  );
}

/* ── Tabs ────────────────────────────────────────────────────────────────── */

function TasksTab({ orgId, leadId, active }: { orgId: string; leadId: string; active: boolean }) {
  const t = useTranslations("lead.tasksTab");
  const locale = useLocale() as AppLocale;
  const timeZone = useSession().data?.timeZone ?? undefined;
  const caps = useCapabilities();
  const canSee = caps.has("tasks.view_all") || caps.has("tasks.view_own");
  const query = useLeadTasks(orgId, leadId, active && canSee);
  if (!canSee) return <p className="text-sm text-muted">{t("noAccess")}</p>;
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-default px-4 py-3">
        <h2 className="text-sm font-semibold text-default">{t("title")}</h2>
        <Link href={`/w/${orgId}/tasks?tab=upcoming&lead=${encodeURIComponent(leadId)}`} className={buttonClasses("secondary", "sm")}>
          {t("manage")}
        </Link>
      </div>
      <TabBody query={query} empty={t("empty")}>
        {(items) => (
          <ul className="divide-y divide-default">
            {items.map((task) => (
              <li key={task.id} className="flex items-start justify-between gap-3 px-4 py-3 text-sm">
                <span className="min-w-0 break-words font-medium text-default" dir="auto">{task.title}</span>
                <span className={task.overdue ? "shrink-0 font-medium text-[var(--ds-danger-fg)]" : "shrink-0 text-muted"}>
                  {formatDateTime(task.due_at, { locale, timeZone })}
                </span>
              </li>
            ))}
          </ul>
        )}
      </TabBody>
    </Card>
  );
}

function ViewingsTab({ orgId, leadId, active }: { orgId: string; leadId: string; active: boolean }) {
  const t = useTranslations("lead.viewingsTab");
  const tc = useTranslations("calendar");
  const locale = useLocale() as AppLocale;
  const timeZone = useSession().data?.timeZone ?? undefined;
  const caps = useCapabilities();
  const canSee = caps.has("calendar.view_all") || caps.has("calendar.view_own");
  const query = useLeadAppointments(orgId, leadId, active && canSee);
  if (!canSee) return <p className="text-sm text-muted">{t("noAccess")}</p>;
  return (
    <Card>
      <h2 className="border-b border-default px-4 py-3 text-sm font-semibold text-default">{t("title")}</h2>
      <TabBody query={query} empty={t("empty")}>
        {(items) => (
          <ul className="divide-y divide-default">
            {items.map((a) => (
              <li key={a.id}>
                <Link
                  href={`/w/${orgId}/calendar?open=${encodeURIComponent(a.id)}`}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-subtle"
                >
                  <span className="min-w-0">
                    <span className="flex items-center gap-1.5 font-medium text-default">
                      <CalendarDays aria-hidden className="size-4 text-muted" />
                      {formatDateTime(a.scheduled_at, { locale, timeZone: a.timezone || timeZone })}
                    </span>
                    <span className="block truncate text-muted">{a.property_title ? <bdi>{a.property_title}</bdi> : tc("noListing")}</span>
                  </span>
                  <StatusBadge tone={statusTone("appointment", a.status)} label={statusLabel(tc, a.status)} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </TabBody>
    </Card>
  );
}

function ActivityTab({ orgId, leadId, active }: { orgId: string; leadId: string; active: boolean }) {
  const t = useTranslations("lead.activity");
  const locale = useLocale() as AppLocale;
  const timeZone = useSession().data?.timeZone ?? undefined;
  const query = useActivities(orgId, leadId, active);
  return (
    <Card>
      <h2 className="border-b border-default px-4 py-3 text-sm font-semibold text-default">{t("title")}</h2>
      <TabBody query={query} empty={t("empty")}>
        {(items) => (
          <ol className="divide-y divide-default">
            {items.map((a) => (
              <li key={a.id} className="px-4 py-3 text-sm">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span className="font-medium text-default">{t.has(`types.${a.action}`) ? t(`types.${a.action}` as "types.note") : a.action}</span>
                  <time dateTime={a.created_at} className="text-xs text-muted">
                    {formatDateTime(a.created_at, { locale, timeZone })}
                  </time>
                </div>
                {a.notes && <p className="mt-0.5 break-words text-default" dir="auto" lang="en">{a.notes}</p>}
                <p className="mt-0.5 text-xs text-muted">{a.actor_name ? t.rich("by", { name: a.actor_name, b: (c) => <bdi>{c}</bdi> }) : t("system")}</p>
              </li>
            ))}
          </ol>
        )}
      </TabBody>
    </Card>
  );
}

function ScoreTab({ orgId, leadId, active }: { orgId: string; leadId: string; active: boolean }) {
  const t = useTranslations("lead.scoreTab");
  const locale = useLocale() as AppLocale;
  const timeZone = useSession().data?.timeZone ?? undefined;
  const query = useScoreHistory(orgId, leadId, active);
  return (
    <Card>
      <h2 className="border-b border-default px-4 py-3 text-sm font-semibold text-default">{t("title")}</h2>
      <TabBody query={query} empty={t("empty")}>
        {(items) => (
          <ol className="divide-y divide-default">
            {items.map((c) => (
              <li key={c.id} className="flex flex-wrap items-baseline justify-between gap-2 px-4 py-3 text-sm">
                <span className="tabular-nums font-medium text-default" dir="ltr">
                  {c.old_score} → {c.new_score}
                </span>
                <span className="min-w-0 flex-1 break-words text-muted" dir="auto" lang="en">{c.reason}</span>
                <time dateTime={c.created_at} className="text-xs text-muted">
                  {formatDateTime(c.created_at, { locale, timeZone })}
                </time>
              </li>
            ))}
          </ol>
        )}
      </TabBody>
    </Card>
  );
}

type Listish<T> = { isPending: boolean; error: unknown; data?: T[] | { items: T[] }; refetch: () => unknown };
function TabBody<T>({ query, empty, children }: { query: Listish<T>; empty: string; children: (items: T[]) => ReactNode }) {
  if (query.isPending) return <div className="p-4"><SkeletonRows rows={3} /></div>;
  if (query.error) return <div className="p-4"><ErrorState error={query.error} onRetry={() => query.refetch()} /></div>;
  const items = Array.isArray(query.data) ? query.data : (query.data?.items ?? []);
  if (items.length === 0) return <p className="px-4 py-6 text-sm text-muted">{empty}</p>;
  return <>{children(items)}</>;
}

/* ── Conversation ────────────────────────────────────────────────────────── */

function ConversationTab({ orgId, leadId, active }: { orgId: string; leadId: string; active: boolean }) {
  const t = useTranslations("lead.conversationTab");
  // Fetched (and polled) only while the tab is open.
  const log = useLeadMessages(orgId, leadId, active);
  const messages = useMemo(() => oldestFirst(log.data?.pages), [log.data]);
  const replyHref = useLegacyLeadHref(leadId);
  return (
    <Card className="flex max-h-[70dvh] min-h-64 flex-col overflow-hidden bg-canvas">
      <MessageLog
        loading={!active || log.isPending}
        error={log.error}
        onRetry={() => log.refetch()}
        messages={messages}
        older={log.hasNextPage ? { loading: log.isFetchingNextPage, load: () => log.fetchNextPage() } : null}
        render={(m) => <Bubble m={m} />}
      />
      <p className="border-t border-default bg-surface px-4 py-3 text-xs text-muted">
        {t("readOnly")}{" "}
        {replyHref && (
          <Link href={replyHref} className="font-medium text-brand-fg hover:underline">
            {t("replyOld")}
          </Link>
        )}
      </p>
    </Card>
  );
}
