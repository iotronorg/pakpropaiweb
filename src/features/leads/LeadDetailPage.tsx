"use client";

/**
 * SCR-ORG-011 Lead detail (FE-CRM-002), first version.
 *
 * Header: name, phone (or "not shared"), score, status, pipeline stage, agent.
 * Actions: move stage (`pipeline.move`), change status / notes (`leads.edit`),
 * assign from the suggested agents (`leads.assign`, developer accounts — FBG-002).
 * Tabs: Overview (AI summary, score factors, preferences, pinned note, notes timeline FE-CRM-005) · Conversation
 * (FE-WA-001/002: messages, take over, reply) · Tasks · Viewings · Activity · Score history. Tab in `?tab=`.
 *
 * Not here yet: Matches, Offers (P2), WhatsApp templates (FBG-017).
 * Reached from Tasks and the Calendar; the leads list is blocked (FBG-002/015).
 */
import { ArrowLeft, CalendarDays, CalendarPlus, Lock, MessageSquareReply, Phone, Pin, Sparkles, UserPlus } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useMemo, useState, type ReactNode } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Dialog, DialogContent } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Textarea } from "@/components/ui/Input";
import { LostReasonDialog } from "@/features/pipeline/LostReasonDialog";
import { Select } from "@/components/ui/Select";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { StatusBadge, scoreTone, statusTone } from "@/components/ui/StatusBadge";
import { Alert, Card } from "@/components/ui/Surface";
import { Tabs, TabsContent, TabsList, TabsTrigger, useTabParam } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/Toast";
import { useStageName } from "@/lib/labels";
import { toApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { leadSearchPath } from "@/features/listing-search/criteria";
import { formatDate, formatDateTime, formatMoney, formatNumber, formatPhone, type AppLocale } from "@/lib/format";
import { useMarketConfig } from "@/lib/market/api";
import { useCapabilities } from "@/lib/permissions/react";
import { useSession } from "@/lib/session/use-session";
import { cn } from "@/lib/utils";
import { statusLabel } from "@/features/calendar/CalendarPage";
import { basisPeriod, useOffers } from "@/features/offers/api";
import { statusName as offerStatusName } from "@/features/offers/OfferSheet";
import { Bubble, MessageLog, WhatsAppReply, oldestFirst, useLeadMessages } from "@/features/inbox";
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
  type Activity,
  type Lead,
  type ScoreFactors,
} from "./api";
import { NotesTimeline } from "./NotesTimeline";
import { listingPrice } from "@/lib/listings";
import type { WorkspaceOrgId } from "@/lib/session/types";
import { useKeptListings, useUnkeepListing } from "./kept";

const TABS = ["overview", "conversation", "tasks", "viewings", "offers", "activity", "score"] as const;

export function LeadDetailPage({ orgId, leadId }: { orgId: string; leadId: string }) {
  const t = useTranslations("lead");
  const caps = useCapabilities();
  if (!caps.has("leads.view_all") && !caps.has("leads.view_assigned")) {
    return (
      <div className="mx-auto max-w-5xl p-4 md:p-6">
        <EmptyState icon={<Lock />} title={t("noAccess.title")} description={t("noAccess.body")} headingLevel={1} />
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
          <EmptyState headingLevel={1} icon={<Lock />} title={t("notFound.title")} description={t("notFound.body")} />
        ) : (
          <ErrorState headingLevel={1} error={query.error} onRetry={() => query.refetch()} variant="page" />
        )}
      </div>
    );
  }
  const lead = query.data;
  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4 md:p-6">
      <Header orgId={orgId} lead={lead} onReply={() => setTab("conversation")} />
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
        <TabsContent value="overview" className="mt-4">
          <Overview orgId={orgId} lead={lead} />
        </TabsContent>
        <TabsContent value="conversation" className="mt-4">
          <ConversationTab orgId={orgId} lead={lead} active={tab === "conversation"} />
        </TabsContent>
        <TabsContent value="tasks" className="mt-4">
          <TasksTab orgId={orgId} leadId={lead.id} active={tab === "tasks"} />
        </TabsContent>
        <TabsContent value="viewings" className="mt-4">
          <ViewingsTab orgId={orgId} leadId={lead.id} active={tab === "viewings"} />
        </TabsContent>
        <TabsContent value="offers" className="mt-4">
          <OffersTab orgId={orgId} leadId={lead.id} active={tab === "offers"} />
        </TabsContent>
        <TabsContent value="activity" className="mt-4">
          <ActivityTab orgId={orgId} leadId={lead.id} active={tab === "activity"} />
        </TabsContent>
        <TabsContent value="score" className="mt-4">
          <ScoreTab orgId={orgId} leadId={lead.id} active={tab === "score"} />
        </TabsContent>
      </Tabs>
    </div>
  );
}

/* ── Header ──────────────────────────────────────────────────────────────── */



function Header({ orgId, lead, onReply }: { orgId: string; lead: Lead; onReply: () => void }) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("lead");
  const tStatus = useTranslations("lead.status");
  const stageName = useStageName();
  const toast = useToast();
  const caps = useCapabilities();
  const canMove = caps.has("pipeline.move") && lead.organization != null;
  const canEdit = caps.has("leads.edit");
  const canAssign = caps.has("leads.assign");
  const stages = useStages(orgId, canMove);
  const move = useMoveStage(orgId, lead.id);
  const update = useUpdateLead(orgId, lead.id);
  const [assigning, setAssigning] = useState(false);
  // UX-AUD-079: a lost stage closes the lead, so it asks for a reason first.
  const [losing, setLosing] = useState<string | null>(null);
  const score = lead.intent_score;
  const moveStage = (stage: string, note = "") =>
    move.mutate(
      { stage, ...(note ? { note } : {}) },
      { onSuccess: (l) => toast({ tone: "success", title: t("moved", { stage: stageName(l.stage) }) }), onError: fail },
    );

  const fail = (e: unknown) => toast({ tone: "error", title: t("failed"), description: errorMessage(e) });

  return (
    <header className="space-y-3">
      <Link href={`/w/${orgId}/leads`} className="inline-flex min-h-6 items-center gap-1 text-sm text-muted hover:text-default">
        <ArrowLeft aria-hidden className="size-4 rtl:-scale-x-100" />
        {t("backToList")}
      </Link>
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
          {lead.contact_id && caps.has("contacts.view") && (
            // FBG-155: everything about this person in the organization — their other leads and messages.
            <Link href={`/w/${orgId}/contacts/${encodeURIComponent(lead.contact_id)}`} className="mt-1 inline-block text-sm font-medium text-default hover:underline">
              {t("person")}
            </Link>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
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
                onValueChange={(stage) => (stages.data?.find((s) => s.id === stage)?.kind === "lost" ? setLosing(stage) : moveStage(stage))}
                options={[
                  // A lead can sit in an archived stage: shown, but not one to move to.
                  ...(stages.data.some((s) => s.id === lead.stage!.id) ? [] : [{ value: lead.stage.id, label: stageName(lead.stage), disabled: true }]),
                  ...stages.data.map((s) => ({ value: s.id, label: stageName(s) })),
                ]}
              />
            ) : (
              <span className="text-sm font-medium text-default">{lead.stage ? stageName(lead.stage) : t("noStage")}</span>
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
      <NextStep orgId={orgId} lead={lead} onReply={onReply} />
      {canAssign && <AssignDialog orgId={orgId} lead={lead} open={assigning} onOpenChange={setAssigning} />}
      {canMove && (
        <LostReasonDialog
          open={losing != null}
          name={lead.name || null}
          stage={stageName(stages.data?.find((s) => s.id === losing))}
          onCancel={() => setLosing(null)}
          onConfirm={(note) => {
            if (losing) moveStage(losing, note);
            setLosing(null);
          }}
        />
      )}
    </header>
  );
}

/**
 * UX-AUD-098: what to do next, without opening a tab: the person is waiting for a reply, the next viewing,
 * or a way to book one. Nothing is shown when there is nothing to do.
 */
function NextStep({ orgId, lead, onReply }: { orgId: string; lead: Lead; onReply: () => void }) {
  const t = useTranslations("lead.next");
  const locale = useLocale() as AppLocale;
  const timeZone = useSession().data?.timeZone ?? undefined;
  const caps = useCapabilities();
  const canSee = caps.has("calendar.view_all") || caps.has("calendar.view_own");
  const canBook = caps.has("calendar.manage_own");
  const closed = lead.routing_state === "closed";
  const viewings = useLeadAppointments(orgId, lead.id, canSee && !closed);
  // Fixed at mount: a viewing that starts while the page is open stays listed until the next visit.
  const [now] = useState(() => Date.now());
  const next = (viewings.data?.items ?? [])
    .filter((a) => (a.status === "scheduled" || a.status === "confirmed") && Date.parse(a.scheduled_at) > now)
    .sort((a, b) => Date.parse(a.scheduled_at) - Date.parse(b.scheduled_at))[0];
  const showBook = canBook && !closed && viewings.isSuccess && !next;
  if (!lead.needs_reply && !next && !showBook) return null;
  return (
    <section aria-label={t("label")} className="flex flex-wrap items-center gap-2">
      {lead.needs_reply && (
        <Button size="sm" onClick={onReply}>
          <MessageSquareReply aria-hidden className="size-4 rtl:-scale-x-100" />
          {t("reply")}
        </Button>
      )}
      {next && (
        <Link
          href={`/w/${orgId}/calendar?open=${encodeURIComponent(next.id)}`}
          className="inline-flex min-h-8 min-w-0 items-center gap-1.5 rounded-control border border-default bg-surface px-3 py-1 text-sm text-default hover:bg-subtle"
        >
          <CalendarDays aria-hidden className="size-4 shrink-0 text-muted" />
          <span className="min-w-0">
            {t("viewing", { when: formatDateTime(next.scheduled_at, { locale, timeZone: next.timezone || timeZone }) })}
            {next.property_title && (
              <span className="text-muted">
                {" · "}
                <bdi>{next.property_title}</bdi>
              </span>
            )}
          </span>
        </Link>
      )}
      {showBook && (
        <Link href={`/w/${orgId}/calendar?book=${encodeURIComponent(lead.id)}`} className={buttonClasses("secondary", "sm")}>
          <CalendarPlus aria-hidden className="size-4" />
          {t("book")}
        </Link>
      )}
    </section>
  );
}

/** Assign one lead from the suggested agents (SCR-ORG-013 single lead); also used by the leads list. */
export function AssignDialog({ orgId, lead, open, onOpenChange }: { orgId: string; lead: Pick<Lead, "id" | "assigned_agent_id">; open: boolean; onOpenChange: (o: boolean) => void }) {
  const errorMessage = useErrorMessage();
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
  const tSource = useTranslations("leadList.source");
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
        <NotesTimeline orgId={orgId} leadId={lead.id} />
      </div>
      <div className="space-y-4">
        <Card className="p-4">
          <h2 className="text-sm font-semibold text-default">{t("details")}</h2>
          <dl className="mt-3 space-y-2 text-sm">
            <Detail label={t("intent")}>{lead.intent ? t.has(`intents.${lead.intent}`) ? t(`intents.${lead.intent}` as "intents.buy") : lead.intent : t("unknown")}</Detail>
            <Detail label={t("budget")}><span dir="ltr">{budget}</span></Detail>
            <Detail label={t("location")}>{lead.location_interest ? <bdi>{lead.location_interest}</bdi> : t("unknown")}</Detail>
            <Detail label={t("source")}>{lead.source ? (tSource.has(lead.source) ? tSource(lead.source) : lead.source) : t("unknown")}</Detail>
            <Detail label={t("created")}>{formatDate(lead.created_at, { locale, timeZone })}</Detail>
            <Detail label={t("lastContact")}>{lead.last_contacted_at ? formatDateTime(lead.last_contacted_at, { locale, timeZone }) : t("never")}</Detail>
          </dl>
          <FindListingsLink orgId={orgId} lead={lead} />
        </Card>
        <KeptListings orgId={orgId} leadId={lead.id} />
        {factors && <Factors factors={factors} />}
      </div>
    </div>
  );
}

/** Search the market's listings for what this lead wants (FE-AI-003). */
function FindListingsLink({ orgId, lead }: { orgId: string; lead: Lead }) {
  const t = useTranslations("listingSearch");
  const caps = useCapabilities();
  const session = useSession().data;
  const market = useMarketConfig(session?.memberships.find((m) => m.organization.id === orgId)?.organization.market);
  const href = caps.has("listings.view_org") ? leadSearchPath(orgId, lead, market.currency) : null;
  if (!href) return null;
  return (
    <Link href={href} className={cn(buttonClasses("secondary", "sm"), "mt-4 w-full")}>
      {t("fromLead")}
    </Link>
  );
}

/** Listings kept for this lead from the search (backend session 51, FBG-148); nothing on an older backend. */
function KeptListings({ orgId, leadId }: { orgId: string; leadId: string }) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("lead.kept");
  const l = useTranslations("listings");
  const locale = useLocale() as AppLocale;
  const toast = useToast();
  const q = useKeptListings(orgId as WorkspaceOrgId, leadId);
  const unkeep = useUnkeepListing(orgId as WorkspaceOrgId, leadId);
  if (!q.data) return null;
  return (
    <Card className="p-4">
      <h2 className="text-sm font-semibold text-default">{t("title")}</h2>
      {q.data.length === 0 ? (
        <p className="mt-1 text-sm text-muted">{t("empty")}</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {q.data.map((k) => (
            <li key={k.id} className="flex items-start gap-3">
              {k.listing?.image && (
                // eslint-disable-next-line @next/next/no-img-element -- photo hosts vary (media host, object storage)
                <img src={k.listing.image.thumbnail_url || k.listing.image.url} alt="" loading="lazy" className="aspect-[4/3] w-16 shrink-0 rounded-control bg-subtle object-cover" />
              )}
              <div className="min-w-0 flex-1 text-sm">
                {k.listing ? (
                  <>
                    <Link href={`/listings/${encodeURIComponent(k.property_id)}`} className="font-medium text-default hover:underline">
                      <bdi>{k.listing.title}</bdi>
                    </Link>
                    <p className="text-xs text-muted">
                      <bdi>{listingPrice(k.listing, { locale }) ?? l("priceOnRequest")}</bdi>
                      {k.listing.location || k.listing.city ? <> · <bdi>{[k.listing.location, k.listing.city].filter(Boolean).join(", ")}</bdi></> : null}
                    </p>
                  </>
                ) : (
                  <p className="text-muted">{t("hidden")}</p>
                )}
                {k.added_by_name && <p className="text-xs text-subtle">{t("by", { name: k.added_by_name })}</p>}
              </div>
              <Button
                size="sm"
                variant="ghost"
                loading={unkeep.isPending && unkeep.variables === k.property_id}
                onClick={() => unkeep.mutate(k.property_id, { onError: (e) => toast({ tone: "error", title: t("failed"), description: errorMessage(e) }) })}
              >
                {t("remove")}
                <span className="sr-only">: {k.listing?.title ?? t("hidden")}</span>
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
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
  const errorMessage = useErrorMessage();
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
          {err.status === 503 ? t("unavailableBody") : err.code === "ai.consent_off" ? t("consentOff") : errorMessage(summarize.error)}
        </Alert>
      ) : (
        <p className="text-sm text-muted">{t("intro")}</p>
      )}
    </section>
  );
}

function Notes({ orgId, lead }: { orgId: string; lead: Lead }) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("lead.notes");
  const toast = useToast();
  const canEdit = useCapabilities().has("leads.edit");
  const update = useUpdateLead(orgId, lead.id);
  const [value, setValue] = useState(lead.notes ?? "");
  // UX-AUD-111: with no pinned note yet, a button instead of a second empty box beside "New note".
  const [opened, setOpened] = useState(false);
  const empty = !(lead.notes ?? "").trim();
  const dirty = value.trim() !== (lead.notes ?? "").trim();
  return (
    <Card className="p-4">
      <h2 className="text-sm font-semibold text-default">{t("title")}</h2>
      <p className="mt-0.5 text-xs text-muted">{t("body")}</p>
      {canEdit && empty && !opened ? (
        <Button className="mt-3" size="sm" variant="secondary" icon={<Pin aria-hidden className="size-4" />} onClick={() => setOpened(true)}>
          {t("add")}
        </Button>
      ) : canEdit ? (
        <>
          <Textarea
            className="mt-3"
            rows={5}
            dir="auto"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            aria-label={t("title")}
            autoFocus={opened && empty}
          />
          <div className="mt-2 flex justify-end gap-2">
            {(dirty || (opened && empty)) && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setValue(lead.notes ?? "");
                  setOpened(false);
                }}
              >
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
  const canBook = caps.has("calendar.manage_own");
  const query = useLeadAppointments(orgId, leadId, active && canSee);
  if (!canSee) return <p className="text-sm text-muted">{t("noAccess")}</p>;
  return (
    <Card>
      <div className="flex items-center justify-between gap-3 border-b border-default px-4 py-3">
        <h2 className="text-sm font-semibold text-default">{t("title")}</h2>
        {canBook && (
          <Link href={`/w/${orgId}/calendar?book=${encodeURIComponent(leadId)}`} className={buttonClasses("secondary", "sm")}>
            <CalendarPlus aria-hidden className="size-4" />
            {t("book")}
          </Link>
        )}
      </div>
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

/** FE-CRM-017: this lead's offers; the register has the negotiation and the actions. */
function OffersTab({ orgId, leadId, active }: { orgId: string; leadId: string; active: boolean }) {
  const t = useTranslations("lead.offersTab");
  const to = useTranslations("offers");
  const locale = useLocale() as AppLocale;
  const caps = useCapabilities();
  const canSee = caps.has("offers.view_all");
  const query = useOffers(orgId, { status: null, lead: leadId, page: 1 }, active && canSee);
  if (!canSee) return <p className="text-sm text-muted">{t("noAccess")}</p>;
  const register = `/w/${orgId}/offers?lead=${encodeURIComponent(leadId)}`;
  return (
    <Card>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-default px-4 py-3">
        <h2 className="text-sm font-semibold text-default">{t("title")}</h2>
        <div className="flex flex-wrap gap-2">
          <Link href={register} className={buttonClasses("secondary", "sm")}>
            {t("manage")}
          </Link>
          {caps.has("offers.manage") && (
            <Link href={`${register}&new=1`} className={buttonClasses("primary", "sm")}>
              {t("record")}
            </Link>
          )}
        </div>
      </div>
      <TabBody query={query} empty={t("empty")}>
        {(items) => (
          <ul className="divide-y divide-default">
            {items.map((o) => (
              <li key={o.id}>
                <Link href={`${register}&offer=${encodeURIComponent(o.id)}`} className="flex items-center justify-between gap-3 px-4 py-3 text-sm hover:bg-subtle">
                  <span className="min-w-0">
                    <span className="block font-medium tabular-nums text-default" dir="ltr">
                      {formatMoney(o.amount, o.currency, { locale, period: basisPeriod(o.basis) })}
                    </span>
                    <span className="block truncate text-muted">
                      {to(`party.${o.party === "client" ? "client" : "counterparty"}`)} · {o.property ? <bdi>{o.property_title || to("aListing")}</bdi> : to("noListing")}
                    </span>
                  </span>
                  <StatusBadge tone={statusTone("offer", o.status)} label={offerStatusName(to, o.status)} />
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
  // A stage move names where from and where to (the activity keeps stage keys).
  const canSeeStages = useCapabilities().has("pipeline.view");
  const stages = useStages(orgId, active && canSeeStages);
  const stageName = useStageName();
  const tStage = useTranslations("pipeline.stageName");
  const nameOfKey = (key: unknown) => {
    if (typeof key !== "string" || !key) return null;
    const s = stages.data?.find((x) => x.key === key);
    return s ? stageName(s) : tStage.has(key) ? tStage(key as "new") : key;
  };
  const moveLine = (a: Activity) => {
    if (a.action !== "stage") return null;
    const from = nameOfKey(a.meta?.from), to = nameOfKey(a.meta?.to);
    return to ? (from ? t("stageFromTo", { from, to }) : t("stageTo", { to })) : null;
  };
  // The backend's own note when an offer moves the lead on; anything else here was typed by a person.
  const SYSTEM_NOTE = "Offer recorded";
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
                {moveLine(a) && <p className="mt-0.5 text-default">{moveLine(a)}</p>}
                {a.notes &&
                  (a.action === "stage" && a.notes === SYSTEM_NOTE ? (
                    <p className="mt-0.5 text-muted">{t("offerRecorded")}</p>
                  ) : (
                    <p className="mt-0.5 whitespace-pre-line break-words text-default" dir="auto" lang={a.action === "note" || a.action === "stage" ? undefined : "en"}>
                      {a.notes}
                    </p>
                  ))}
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

function ConversationTab({ orgId, lead, active }: { orgId: string; lead: Lead; active: boolean }) {
  // Fetched (and polled) only while the tab is open.
  const log = useLeadMessages(orgId, lead.id, active);
  const messages = useMemo(() => oldestFirst(log.data?.pages), [log.data]);
  return (
    <Card className="flex max-h-[75dvh] min-h-64 flex-col overflow-hidden bg-canvas">
      <MessageLog
        loading={!active || log.isPending}
        error={log.error}
        onRetry={() => log.refetch()}
        messages={messages}
        older={log.hasNextPage ? { loading: log.isFetchingNextPage, load: () => log.fetchNextPage() } : null}
        render={(m) => <Bubble m={m} />}
      />
      {active && (
        <WhatsAppReply orgId={orgId} lead={lead} messages={messages} hasOlder={Boolean(log.hasNextPage)} loading={log.isPending} />
      )}
    </Card>
  );
}
