"use client";

/**
 * FE-ADMIN-020 platform leads lookup (SCR-ADM-018, `admin.orgs.read`): `/admin/leads` finds any lead on the
 * platform (name or phone, status, intent, source, routing — the unscoped AI queue included) and opens its facts;
 * `/admin/leads/duplicates` lists one person's several leads and merges two of them.
 *
 * Replaces the legacy pages (English only, no error states). Dropped on purpose: the legacy list opened the WhatsApp
 * conversation (SCR-ADM-018 is "no message content") and assigned agents from the console (assignment belongs to
 * the organization's team — SCR-ADM-018 lists only "Open, merge"). Merging deletes a lead: it is offered to super/ops
 * admins only (`admin.orgs.write`) and refused here for leads of different organizations, as the fixed backend does
 * (FBG-134; see leads-api.ts for an older backend).
 */
import type { ColumnDef } from "@tanstack/react-table";
import { Copy } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState, type ReactNode } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { DataTable } from "@/components/ui/DataTable";
import { Dialog, DialogContent } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatusBadge, type Tone } from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/Toast";
import { Alert, Card } from "@/components/ui/Surface";
import { useStageName } from "@/lib/labels";
import { toApiError } from "@/lib/api/errors";
import { formatDateTime, formatMoney, formatNumber, formatRelative, type AppLocale } from "@/lib/format";
import { useCan } from "@/lib/permissions/react";
import { useSession } from "@/lib/session/use-session";
import { Code, Header, useSetParams } from "./AiPages";
import { Pager } from "./Pager";
import {
  LEAD_INTENTS,
  LEAD_ORDERINGS,
  LEAD_SOURCES,
  LEAD_STATUSES,
  LEADS_PAGE,
  ROUTING_STATES,
  mergeCheck,
  readLeadFilters,
  useAdminLead,
  useAdminLeads,
  useDuplicateLeads,
  useMergeLeads,
  type DuplicateLeadGroup,
  type Lead,
} from "./leads-api";

const STATUS_TONE: Record<string, Tone> = { new: "info", warm: "warning", qualified: "success", cold: "neutral", blocked_malicious: "danger" };
const ROUTING_TONE: Record<string, Tone> = { ai_queue: "ai", org_queue: "warning", agent_assigned: "success", closed: "neutral" };

function useWhen() {
  const locale = useLocale() as AppLocale;
  const timeZone = useSession().data?.timeZone ?? undefined;
  return {
    locale,
    full: (iso: string | null | undefined) => formatDateTime(iso, { locale, timeZone }),
    time: (iso: string | null | undefined) =>
      iso ? (
        <time dateTime={iso} title={formatDateTime(iso, { locale, timeZone })} className="text-sm text-muted">
          {formatRelative(iso, { locale, timeZone })}
        </time>
      ) : (
        <span className="text-sm text-muted">—</span>
      ),
  };
}

/** Labels for the backend's lead values; an unknown value shows as sent. */
function useLeadLabels() {
  const t = useTranslations("admin.leads");
  const label = (group: "status" | "intent" | "source" | "routing", v: string | null | undefined) =>
    !v ? "—" : t.has(`${group}.${v}`) ? t(`${group}.${v}` as "status.new") : v;
  return {
    status: (v: string | null | undefined) => label("status", v),
    intent: (v: string | null | undefined) => label("intent", v),
    source: (v: string | null | undefined) => label("source", v),
    routing: (v: string | null | undefined) => label("routing", v),
  };
}

function Person({ lead }: { lead: Pick<Lead, "name" | "phone" | "contact_withheld"> }) {
  const t = useTranslations("admin.leads");
  return (
    <div className="min-w-0">
      <p className="truncate font-medium text-default" dir="auto">{lead.name || t("noName")}</p>
      {lead.phone ? <bdi className="font-mono text-xs text-muted">{lead.phone}</bdi> : <p className="text-xs text-muted">{t("withheld")}</p>}
    </div>
  );
}

function OrgRef({ id }: { id: string | null }) {
  const t = useTranslations("admin.leads");
  if (!id) return <span className="text-sm text-muted">{t("noOrg")}</span>;
  return (
    <Link href={`/admin/organizations/${encodeURIComponent(id)}`} className="hover:underline" aria-label={t("openOrg", { id })}>
      <Code>{id.slice(0, 8)}</Code>
    </Link>
  );
}

function AgentRef({ id, name }: { id: number | null | undefined; name: string | null | undefined }) {
  const t = useTranslations("admin.leads");
  const canAgents = useCan("admin.users.read");
  if (!id) return <span className="text-sm text-muted">{t("unassigned")}</span>;
  const label = <span dir="auto">{name || t("agentNumber", { id })}</span>;
  return canAgents ? (
    <Link href={`/admin/agents/${id}`} className="text-sm hover:underline">
      {label}
    </Link>
  ) : (
    <span className="text-sm">{label}</span>
  );
}

/* ── Leads lookup ─────────────────────────────────────────────────────────── */

export function LeadsAdminPage() {
  const t = useTranslations("admin.leads");
  const search = useSearchParams();
  const setParams = useSetParams();
  const filters = readLeadFilters(search);
  const list = useAdminLeads(filters);
  const when = useWhen();
  const labels = useLeadLabels();
  const [open, setOpen] = useState<Lead | null>(null);
  const n = (v: number) => formatNumber(v, { locale: when.locale });
  const pages = list.data ? Math.max(1, Math.ceil(list.data.count / LEADS_PAGE)) : 1;
  const anyFilter = !!(filters.q || filters.status || filters.intent || filters.source || filters.routing || filters.unassigned);
  const detailsButton = (l: Lead) => (
    <Button size="sm" variant="secondary" onClick={() => setOpen(l)} aria-label={t("detailsNamed", { name: l.name || l.phone || t("noName") })}>
      {t("details")}
    </Button>
  );

  const columns = useMemo<ColumnDef<Lead>[]>(
    () => [
      { id: "person", header: t("col.person"), enableSorting: false, cell: ({ row }) => <Person lead={row.original} /> },
      { id: "org", header: t("col.org"), enableSorting: false, cell: ({ row }) => <OrgRef id={row.original.organization} /> },
      { id: "agent", header: t("col.agent"), enableSorting: false, cell: ({ row }) => <AgentRef id={row.original.assigned_agent_id} name={row.original.assigned_agent_name} /> },
      { id: "status", header: t("col.status"), enableSorting: false, cell: ({ row }) => <StatusBadge tone={STATUS_TONE[row.original.status ?? ""] ?? "neutral"} label={labels.status(row.original.status)} /> },
      { id: "routing", header: t("col.routing"), enableSorting: false, cell: ({ row }) => <StatusBadge tone={ROUTING_TONE[row.original.routing_state] ?? "neutral"} label={labels.routing(row.original.routing_state)} /> },
      { id: "intent", header: t("col.intent"), enableSorting: false, cell: ({ row }) => <span className="text-sm">{labels.intent(row.original.intent)}</span> },
      { id: "score", header: t("col.score"), enableSorting: false, meta: { align: "end" }, cell: ({ row }) => <span className="tabular-nums">{n(row.original.intent_score)}</span> },
      { id: "created", header: t("col.created"), enableSorting: false, cell: ({ row }) => when.time(row.original.created_at) },
      { id: "open", header: () => <span className="sr-only">{t("col.open")}</span>, enableSorting: false, cell: ({ row }) => detailsButton(row.original) },
    ],
    // The helpers only read the values listed here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [t, when.locale],
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Header title={t("title")} subtitle={t("subtitle")}>
        <Link href="/admin/leads/duplicates" className={buttonClasses("secondary")}>
          <Copy aria-hidden className="size-4" />
          {t("duplicatesLink")}
        </Link>
      </Header>
      <LeadFiltersForm key={search.toString()} />
      {list.data && <p className="text-sm text-muted">{t("count", { count: list.data.count, shown: n(list.data.count) })}</p>}
      <DataTable
        caption={t("title")}
        data={list.data?.results ?? []}
        columns={columns}
        getRowId={(l) => l.id}
        loading={list.isPending}
        error={list.error}
        onRetry={() => void list.refetch()}
        empty={<EmptyState title={anyFilter ? t("emptyFiltered") : t("empty")} />}
        renderCard={(l) => (
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <Person lead={l} />
              {detailsButton(l)}
            </div>
            <div className="flex flex-wrap gap-2">
              <StatusBadge tone={STATUS_TONE[l.status ?? ""] ?? "neutral"} label={labels.status(l.status)} />
              <StatusBadge tone={ROUTING_TONE[l.routing_state] ?? "neutral"} label={labels.routing(l.routing_state)} />
            </div>
            {when.time(l.created_at)}
          </div>
        )}
      />
      <Pager page={filters.page} pages={pages} onPage={(p) => setParams({ page: p > 1 ? String(p) : null })} />
      {open && <LeadDialog lead={open} onClose={() => setOpen(null)} />}
    </div>
  );
}

function LeadFiltersForm() {
  const t = useTranslations("admin.leads");
  const search = useSearchParams();
  const setParams = useSetParams();
  const labels = useLeadLabels();
  const f = readLeadFilters(search);
  const [q, setQ] = useState(f.q);
  const any = f.q || f.status || f.intent || f.source || f.routing || f.unassigned;
  const pick = (key: string, value: string, list: readonly string[], label: (v: string) => string) => (
    <Select
      value={value || "all"}
      onValueChange={(x) => setParams({ [key]: x === "all" ? null : x, page: null })}
      options={[{ value: "all", label: t("filter.all") }, ...list.map((v) => ({ value: v, label: label(v) }))]}
    />
  );
  return (
    <Card className="p-4">
      <form
        role="search"
        aria-label={t("filter.label")}
        className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
        onSubmit={(e) => {
          e.preventDefault();
          setParams({ q: q.trim() || null, page: null });
        }}
      >
        <div className="sm:col-span-2">
          <Field label={t("filter.q")} helper={t("filter.qHelp")}>
            <Input type="search" maxLength={80} value={q} onChange={(e) => setQ(e.target.value)} />
          </Field>
        </div>
        <Field label={t("filter.status")}>{pick("status", f.status, LEAD_STATUSES, labels.status)}</Field>
        <Field label={t("filter.routing")}>{pick("routing", f.routing, ROUTING_STATES, labels.routing)}</Field>
        <Field label={t("filter.intent")}>{pick("intent", f.intent, LEAD_INTENTS, labels.intent)}</Field>
        <Field label={t("filter.source")}>{pick("source", f.source, LEAD_SOURCES, labels.source)}</Field>
        <Field label={t("filter.agent")}>
          <Select
            value={f.unassigned ? "none" : "all"}
            onValueChange={(x) => setParams({ unassigned: x === "none" ? "1" : null, page: null })}
            options={[{ value: "all", label: t("filter.anyAgent") }, { value: "none", label: t("unassigned") }]}
          />
        </Field>
        <Field label={t("filter.ordering")}>
          <Select
            value={f.ordering}
            onValueChange={(x) => setParams({ ordering: x === "-created_at" ? null : x, page: null })}
            options={LEAD_ORDERINGS.map((o) => ({ value: o, label: t(`ordering.${o.replace(/^-/, "desc_")}` as "ordering.desc_created_at") }))}
          />
        </Field>
        <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-4">
          <Button type="submit">{t("filter.apply")}</Button>
          {any && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => setParams({ q: null, status: null, intent: null, source: null, routing: null, unassigned: null, page: null })}
            >
              {t("filter.clear")}
            </Button>
          )}
        </div>
      </form>
    </Card>
  );
}

/** A lead's facts — never its messages or notes. */
function LeadFacts({ lead }: { lead: Lead }) {
  const t = useTranslations("admin.leads");
  const stageLabel = useStageName();
  const when = useWhen();
  const labels = useLeadLabels();
  const n = (v: number) => formatNumber(v, { locale: when.locale });
  const money = (v: number | null) => (v == null ? null : formatMoney(v, lead.budget_currency || "PKR", { locale: when.locale, compact: true }));
  const budget = [money(lead.budget_min), money(lead.budget_max)].filter(Boolean).join(" – ");
  const rows: Array<[string, ReactNode]> = [
    [t("col.org"), <OrgRef key="o" id={lead.organization} />],
    [t("col.agent"), <AgentRef key="a" id={lead.assigned_agent_id} name={lead.assigned_agent_name} />],
    [t("col.status"), labels.status(lead.status)],
    [t("col.routing"), labels.routing(lead.routing_state)],
    [t("stage"), stageLabel(lead.stage as { key?: string; name?: string } | null) || "—"],
    [t("col.intent"), labels.intent(lead.intent)],
    [t("col.score"), n(lead.intent_score)],
    [t("filter.source"), labels.source(lead.source)],
    [t("place"), lead.location_interest ? <span dir="auto">{lead.location_interest}</span> : "—"],
    [t("budget"), budget || "—"],
    [t("col.created"), when.full(lead.created_at)],
    [t("lastActivity"), lead.last_activity_at ? when.full(lead.last_activity_at) : "—"],
    [t("lastContacted"), lead.last_contacted_at ? when.full(lead.last_contacted_at) : "—"],
    [t("needsReply"), lead.needs_reply ? t("yes") : t("no")],
    [t("leadId"), <Code key="i">{lead.id}</Code>],
  ];
  return (
    <dl className="grid grid-cols-3 gap-x-3 gap-y-2 text-sm">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-muted">{k}</dt>
          <dd className="col-span-2 min-w-0 text-default">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function LeadDialog({ lead, onClose }: { lead: Lead; onClose: () => void }) {
  const t = useTranslations("admin.leads");
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={lead.name || t("noName")} description={lead.phone ? <bdi className="font-mono">{lead.phone}</bdi> : t("withheld")}>
        <div className="space-y-4">
          <LeadFacts lead={lead} />
          <p className="text-xs text-muted">{t("noContent")}</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}

/** Opened by id (duplicates list): reads the lead first. */
function LeadByIdDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const t = useTranslations("admin.leads");
  const q = useAdminLead(id);
  if (q.data) return <LeadDialog lead={q.data} onClose={onClose} />;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={t("loadingLead")}>
        {q.error ? (
          <ErrorState error={q.error} onRetry={() => void q.refetch()} />
        ) : (
          <div className="space-y-2" aria-busy="true">
            <Skeleton className="h-4 w-2/3" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-4 w-3/4" />
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

/* ── Duplicates and merge ─────────────────────────────────────────────────── */

export function DuplicateLeadsPage() {
  const t = useTranslations("admin.leads.dup");
  const canMerge = useCan("admin.orgs.write");
  const q = useDuplicateLeads();
  const [details, setDetails] = useState<string | null>(null);
  const [merging, setMerging] = useState<DuplicateLeadGroup | null>(null);
  const locale = useLocale() as AppLocale;
  const groups = q.data?.results ?? [];

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Header title={t("title")} subtitle={t("subtitle")}>
        <Link href="/admin/leads" className={buttonClasses("secondary")}>
          {t("back")}
        </Link>
      </Header>
      {canMerge ? (
        <Alert tone="warning" title={t("mergeWarnTitle")}>
          {t("mergeWarn")}
        </Alert>
      ) : (
        <Alert tone="info" title={t("readOnlyTitle")}>
          {t("readOnly")}
        </Alert>
      )}
      {q.isPending ? (
        <div className="space-y-3" aria-busy="true" aria-label={t("loading")}>
          <Skeleton className="h-24 w-full" />
          <Skeleton className="h-24 w-full" />
        </div>
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : groups.length === 0 ? (
        <EmptyState title={t("empty")} description={t("emptyBody")} />
      ) : (
        <>
          <p className="text-sm text-muted">{t("count", { count: groups.length, shown: formatNumber(groups.length, { locale }) })}</p>
          <ul className="space-y-4">
            {groups.map((g) => (
              <li key={g.normalized_phone}>
                <DuplicateGroupCard group={g} canMerge={canMerge} onDetails={setDetails} onMerge={() => setMerging(g)} />
              </li>
            ))}
          </ul>
        </>
      )}
      {details && <LeadByIdDialog id={details} onClose={() => setDetails(null)} />}
      {merging && <MergeDialog group={merging} onClose={() => setMerging(null)} />}
    </div>
  );
}

function DuplicateGroupCard({
  group,
  canMerge,
  onDetails,
  onMerge,
}: {
  group: DuplicateLeadGroup;
  canMerge: boolean;
  onDetails: (id: string) => void;
  onMerge: () => void;
}) {
  const t = useTranslations("admin.leads.dup");
  const labels = useLeadLabels();
  const when = useWhen();
  const phone = group.leads[0]?.phone || group.normalized_phone;
  return (
    <Card className="p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-default">
          <bdi className="font-mono">{phone}</bdi>
          <span className="ms-2 text-sm font-normal text-muted">{t("leads", { count: group.leads.length })}</span>
        </h2>
        {canMerge && group.leads.length >= 2 && (
          <Button size="sm" onClick={onMerge} aria-label={t("mergeNamed", { phone })}>
            {t("merge")}
          </Button>
        )}
      </div>
      <ul className="divide-y divide-default">
        {group.leads.map((l, i) => (
          <li key={l.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <span className="text-sm text-default">{t("leadN", { n: i + 1 })}</span>
              {l.organization_id !== undefined && <OrgRef id={l.organization_id} />}
              <StatusBadge tone={STATUS_TONE[l.status] ?? "neutral"} label={labels.status(l.status)} />
              <span className="text-sm text-muted">{labels.intent(l.intent)}</span>
              {when.time(l.created_at)}
            </div>
            <Button size="sm" variant="ghost" onClick={() => onDetails(l.id)} aria-label={t("detailsN", { n: i + 1, phone })}>
              {t("details")}
            </Button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function MergeDialog({ group, onClose }: { group: DuplicateLeadGroup; onClose: () => void }) {
  const t = useTranslations("admin.leads.dup");
  const tu = useTranslations("ui");
  const toast = useToast();
  const when = useWhen();
  const labels = useLeadLabels();
  const [keep, setKeep] = useState(group.leads[0]!.id);
  const [drop, setDrop] = useState(group.leads[1]!.id);
  const [error, setError] = useState<string | null>(null);
  const a = useAdminLead(keep);
  const b = useAdminLead(drop);
  const merge = useMergeLeads();
  const same = keep === drop;
  const row = (id: string) => group.leads.find((l) => l.id === id);
  // The duplicates rows carry the organization (FBG-134); an older backend needs both leads read.
  const fromRows = mergeCheck(row(keep), row(drop));
  const check = same ? "same" : fromRows !== "loading" ? fromRows : mergeCheck(a.data, b.data);
  const readError = a.error ?? b.error;
  const option = (l: (typeof group.leads)[number], i: number) => ({
    value: l.id,
    label: t("option", { n: i + 1, status: labels.status(l.status), when: when.full(l.created_at) }),
  });
  const options = group.leads.map(option);

  async function confirm() {
    setError(null);
    try {
      const r = await merge.mutateAsync({ primary_id: keep, secondary_id: drop });
      const withdrawn = r?.transferred?.offers_withdrawn ?? 0;
      toast({
        tone: "success",
        title: t("done", { moved: typeof r?.messages_transferred === "number" ? r.messages_transferred : 0 }),
        description: withdrawn > 0 ? t("withdrawn", { count: withdrawn }) : undefined,
      });
      onClose();
    } catch (err) {
      const e = toApiError(err);
      setError(
        e.status === 404 ? t("gone") : e.status === 403 ? t("forbidden") : e.status === 409 ? t("otherOrg") : tu(`error.message.${e.kind}` as "error.message.server"),
      );
    }
  }

  const side = (title: string, q: typeof a) => (
    <Card className="min-w-0 p-3">
      <h3 className="mb-2 text-sm font-semibold text-default">{title}</h3>
      {q.data ? <LeadFacts lead={q.data} /> : q.error ? null : <Skeleton className="h-20 w-full" />}
    </Card>
  );

  return (
    <Dialog open onOpenChange={(o) => !o && !merge.isPending && onClose()}>
      <DialogContent
        size="lg"
        title={t("dialogTitle")}
        description={t("dialogBody")}
        footer={
          <>
            <Button variant="secondary" onClick={onClose} disabled={merge.isPending}>
              {tu("cancel")}
            </Button>
            <Button variant="danger" onClick={() => void confirm()} loading={merge.isPending} disabled={check !== "ok"}>
              {t("confirm")}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label={t("keep")}>
              <Select value={keep} onValueChange={(v) => { setKeep(v); setError(null); }} options={options} />
            </Field>
            <Field label={t("drop")} helper={t("dropHelp")}>
              <Select value={drop} onValueChange={(v) => { setDrop(v); setError(null); }} options={options} />
            </Field>
          </div>
          {same ? (
            <Alert tone="warning" title={t("sameTitle")}>{t("same")}</Alert>
          ) : readError ? (
            <ErrorState error={readError} onRetry={() => { void a.refetch(); void b.refetch(); }} />
          ) : check === "otherOrg" ? (
            <Alert tone="danger" title={t("otherOrgTitle")}>{t("otherOrg")}</Alert>
          ) : null}
          {!same && (
            <div className="grid gap-3 md:grid-cols-2">
              {side(t("keepSide"), a)}
              {side(t("dropSide"), b)}
            </div>
          )}
          {error && <Alert tone="danger" title={t("failed")}>{error}</Alert>}
        </div>
      </DialogContent>
    </Dialog>
  );
}
