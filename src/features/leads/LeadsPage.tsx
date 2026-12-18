"use client";

/**
 * SCR-ORG-010 Leads (FE-CRM-001) — find and triage leads.
 *
 * Views (All · Needs reply · Unassigned), search and filters live in the URL.
 * Filtering, sorting and paging are server-side (`leads/`, FBG-015). The
 * server scopes rows by the membership role in this organization (FBG-002):
 * staff see every lead, agents their own — the screen only adapts its labels,
 * filters and actions (`leads.view_all`, `leads.assign`).
 *
 * Staff with `leads.assign` select rows (this page) and give them to one agent
 * (`leads/bulk-assign/`, FE-CRM-008). "Add lead" (`leads.create`) opens NewLeadDialog
 * (FE-CRM-012). "Duplicates" (`leads.merge`) opens SCR-ORG-014 (FE-CRM-018). Not here: saved views (P3), export (P2).
 */
import type { ColumnDef, SortingState } from "@tanstack/react-table";
import { Copy, Lock, MessageCircleReply, Plus, Search, SlidersHorizontal, UserPlus, UserRound, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { DataTable } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/Popover";
import { Select } from "@/components/ui/Select";
import { StatusBadge, scoreTone, statusTone } from "@/components/ui/StatusBadge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { useStageName } from "@/lib/labels";
import { formatDate, formatNumber, formatRelative, type AppLocale } from "@/lib/format";
import { useCan, useCapabilities } from "@/lib/permissions/react";
import { useSession } from "@/lib/session/use-session";
import { cn } from "@/lib/utils";
import { leadHref, useAssignees, useLeadList, useStages, type LeadRow, type Stage } from "./api";
import { BulkAssignDialog } from "./BulkAssignDialog";
import { AssignDialog } from "./LeadDetailPage";
import { NewLeadDialog } from "./NewLeadDialog";
import {
  activeLeadFilters,
  DEFAULT_LEAD_SORT,
  invalidDateRange,
  LEAD_SORTABLE,
  LEAD_VIEWS,
  LEADS_PAGE_SIZE,
  leadQueryToSearch,
  LIST_INTENTS,
  LIST_SOURCES,
  LIST_STATUSES,
  NO_LEAD_FILTERS,
  parseLeadQuery,
  type LeadListQuery,
  type LeadSortField,
} from "./list-query";

const ANY = "__any";

export function LeadsPage({ orgId }: { orgId: string }) {
  const caps = useCapabilities();
  const t = useTranslations("leadList");
  if (!caps.has("leads.view_all") && !caps.has("leads.view_assigned")) {
    return (
      <div className="mx-auto max-w-5xl p-4 md:p-6">
        <EmptyState icon={<Lock />} title={t("noAccess.title")} description={t("noAccess.body")} headingLevel={1} />
      </div>
    );
  }
  return <LeadsScreen orgId={orgId} />;
}

function LeadsScreen({ orgId }: { orgId: string }) {
  const t = useTranslations("leadList");
  const tLead = useTranslations("lead");
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const timeZone = useSession().data?.timeZone ?? undefined;
  const query = useMemo(() => parseLeadQuery(new URLSearchParams(searchParams.toString())), [searchParams]);
  const orgWide = useCan("leads.view_all");
  const canAssign = useCan("leads.assign");
  const canCreate = useCan("leads.create");
  const canMerge = useCan("leads.merge");
  const [adding, setAdding] = useState(false);
  const stagesAllowed = useCan("pipeline.view");
  const views: readonly LeadListQuery["view"][] = orgWide ? LEAD_VIEWS : LEAD_VIEWS.filter((v) => v !== "unassigned");
  const view = views.includes(query.view) ? query.view : "all";

  // Any change except paging returns to page 1.
  const update = useCallback(
    (patch: Partial<LeadListQuery>) => {
      const next = { ...query, ...patch, ...("page" in patch ? {} : { page: 1 }) };
      const qs = leadQueryToSearch(next);
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [query, router, pathname],
  );

  const leads = useLeadList(orgId, { ...query, view }, { orgWide });
  const stages = useStages(orgId, stagesAllowed);
  const assignees = useAssignees(orgId, orgWide);
  const rows = leads.data?.items ?? [];
  const total = leads.data?.total ?? rows.length;
  const pages = Math.max(1, Math.ceil(total / LEADS_PAGE_SIZE));
  const filters = activeLeadFilters(query);
  const dateError = invalidDateRange(query);
  const [assigning, setAssigning] = useState<LeadRow | null>(null);
  const [bulk, setBulk] = useState<{ rows: LeadRow[]; clear: () => void } | null>(null);

  const columns = useMemo(
    () => leadColumns({ t, tLead, locale, timeZone, orgId, orgWide, onAssign: canAssign ? setAssigning : null }),
    [t, tLead, locale, timeZone, orgId, orgWide, canAssign],
  );
  const sorting: SortingState = [{ id: query.sort.field, desc: query.sort.desc }];
  const clearFilters = () => update(NO_LEAD_FILTERS);

  const empty =
    filters > 0 ? (
      <EmptyState
        icon={<Search />}
        title={t("empty.filteredTitle")}
        description={t("empty.filteredBody")}
        action={
          <Button variant="secondary" onClick={clearFilters}>
            {t("filters.clear")}
          </Button>
        }
      />
    ) : (
      <EmptyState
        icon={view === "needs_reply" ? <MessageCircleReply /> : <UserRound />}
        title={t(`empty.${view}.title`)}
        description={view === "all" && !orgWide ? t("empty.mineBody") : t(`empty.${view}.body`)}
      />
    );

  return (
    <div className="mx-auto max-w-7xl space-y-4 p-4 md:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-default">{t("title")}</h1>
          <p className="mt-1 text-sm text-muted">{orgWide ? t("subtitleOrg") : t("subtitleOwn")}</p>
        </div>
        {(canMerge || canCreate) && (
          <div className="flex flex-wrap gap-2">
            {canMerge && (
              <Link href={`/w/${orgId}/leads/duplicates`} className={buttonClasses("secondary")}>
                <Copy aria-hidden className="size-4" />
                {t("duplicates")}
              </Link>
            )}
            {canCreate && (
              <Button onClick={() => setAdding(true)}>
                <Plus aria-hidden className="size-4" />
                {t("new.open")}
              </Button>
            )}
          </div>
        )}
      </header>

      <Tabs value={view} onValueChange={(v) => update({ view: v as LeadListQuery["view"] })}>
        <div className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
          <TabsList aria-label={t("viewsLabel")}>
            {views.map((v) => (
              <TabsTrigger key={v} value={v}>
                {t(`views.${v}`)}
              </TabsTrigger>
            ))}
          </TabsList>
        </div>

        <FilterBar
          query={query}
          update={update}
          onClear={clearFilters}
          filterCount={filters}
          dateError={dateError}
          stages={stages.data ?? []}
          agents={orgWide ? (assignees.data ?? []) : null}
          agentFilterOff={view === "unassigned"}
        />

        <TabsContent value={view} className="mt-4 space-y-4">
          {dateError ? (
            <ErrorState error={new Error(t("filters.dateRangeError"))} title={t("filters.dateRangeError")} />
          ) : (
            <DataTable
              caption={t("tableCaption")}
              data={rows}
              columns={columns}
              getRowId={(r) => r.id}
              loading={leads.isPending}
              error={leads.error}
              onRetry={() => leads.refetch()}
              empty={empty}
              sorting={sorting}
              onSortingChange={(updater) => {
                const next = typeof updater === "function" ? updater(sorting) : updater;
                const first = next[0];
                update({
                  sort:
                    first && (LEAD_SORTABLE as readonly string[]).includes(first.id)
                      ? { field: first.id as LeadSortField, desc: first.desc }
                      : DEFAULT_LEAD_SORT,
                });
              }}
              renderCard={(r) => (
                <LeadCard row={r} orgId={orgId} locale={locale} timeZone={timeZone} orgWide={orgWide} onAssign={canAssign ? setAssigning : null} />
              )}
              selectable={canAssign}
              rowLabel={(r) => r.name || tLead("unnamed")}
              bulkActions={(selected, clear) => (
                <Button size="sm" onClick={() => setBulk({ rows: selected, clear })}>
                  <UserPlus aria-hidden className="size-4" />
                  {t("bulk.open")}
                </Button>
              )}
              labels={{
                columns: t("columns"),
                selectAll: t("bulk.selectAll"),
                selectRow: t("bulk.selectRow"),
                selected: (n) => t("bulk.selected", { count: n }),
                clear: t("bulk.clear"),
              }}
              // Source and Created start hidden so the row (and its Assign button) fits beside the sidebar.
              columnToggle
              initialColumnVisibility={{ source: false, created_at: false }}
              className={cn(leads.isFetching && !leads.isPending && "opacity-70 transition-opacity")}
            />
          )}

          {!dateError && !leads.error && total > LEADS_PAGE_SIZE && (
            <nav aria-label={t("pager.label")} className="flex items-center justify-between gap-3">
              <p className="text-sm text-muted">
                {t("pager.summary", {
                  from: formatNumber((query.page - 1) * LEADS_PAGE_SIZE + 1, { locale }),
                  to: formatNumber(Math.min(query.page * LEADS_PAGE_SIZE, total), { locale }),
                  total: formatNumber(total, { locale }),
                })}
              </p>
              <div className="flex gap-2">
                <Button variant="secondary" size="sm" disabled={query.page <= 1} onClick={() => update({ page: query.page - 1 })}>
                  {t("pager.previous")}
                </Button>
                <Button variant="secondary" size="sm" disabled={query.page >= pages} onClick={() => update({ page: query.page + 1 })}>
                  {t("pager.next")}
                </Button>
              </div>
            </nav>
          )}
        </TabsContent>
      </Tabs>

      {adding && <NewLeadDialog orgId={orgId} onClose={() => setAdding(false)} />}

      {bulk && (
        <BulkAssignDialog
          orgId={orgId}
          leads={bulk.rows}
          open
          onOpenChange={(open) => !open && setBulk(null)}
          onDone={bulk.clear}
        />
      )}

      {assigning && (
        <AssignDialog orgId={orgId} lead={assigning} open onOpenChange={(open) => !open && setAssigning(null)} />
      )}
    </div>
  );
}

/* ── Filters ──────────────────────────────────────────────────────────────── */

function FilterBar({
  query,
  update,
  onClear,
  filterCount,
  dateError,
  stages,
  agents,
  agentFilterOff,
}: {
  query: LeadListQuery;
  update: (patch: Partial<LeadListQuery>) => void;
  onClear: () => void;
  filterCount: number;
  dateError: boolean;
  stages: Stage[];
  /** null: this person only sees their own leads, so there is no agent filter. */
  agents: Array<{ id: number; name: string }> | null;
  agentFilterOff: boolean;
}) {
  const t = useTranslations("leadList");
  const tLead = useTranslations("lead");
  const stageName = useStageName();
  const [search, setSearch] = useState(query.search);
  // URL → box when it changes elsewhere (clear, back button).
  const [seen, setSeen] = useState(query.search);
  if (seen !== query.search) {
    setSeen(query.search);
    setSearch(query.search);
  }
  // Box → URL after typing pauses.
  useEffect(() => {
    if (search === query.search) return;
    const id = setTimeout(() => update({ search }), 350);
    return () => clearTimeout(id);
  }, [search, query.search, update]);

  const moreCount = [query.intent, query.source, query.agent, query.scoreMin, query.createdFrom, query.createdTo].filter((v) => v != null).length;

  return (
    <div className="mt-4 flex flex-wrap items-center gap-2">
      <Input
        type="search"
        aria-label={t("filters.search")}
        placeholder={t("filters.searchPlaceholder")}
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") update({ search });
        }}
        startAdornment={<Search aria-hidden className="size-4" />}
        className="w-full sm:w-72"
      />
      {stages.length > 0 && (
        <Select
          aria-label={t("filters.stage")}
          value={query.stage ?? ANY}
          onValueChange={(v) => update({ stage: v === ANY ? null : v })}
          options={[{ value: ANY, label: t("filters.anyStage") }, ...stages.map((s) => ({ value: s.id, label: stageName(s) }))]}
          className="w-[calc(50%-4px)] sm:w-44"
        />
      )}
      <Select
        aria-label={t("filters.status")}
        value={query.status ?? ANY}
        onValueChange={(v) => update({ status: v === ANY ? null : (v as LeadListQuery["status"]) })}
        options={[{ value: ANY, label: t("filters.anyStatus") }, ...LIST_STATUSES.map((s) => ({ value: s, label: tLead(`status.${s}`) }))]}
        className="w-[calc(50%-4px)] sm:w-44"
      />
      <MoreFilters query={query} update={update} count={moreCount} dateError={dateError} agents={agents} agentFilterOff={agentFilterOff} />
      {filterCount > 0 && (
        <Button variant="ghost" size="sm" onClick={onClear}>
          <X aria-hidden className="size-4" />
          {t("filters.clear")}
        </Button>
      )}
    </div>
  );
}

function MoreFilters({
  query,
  update,
  count,
  dateError,
  agents,
  agentFilterOff,
}: {
  query: LeadListQuery;
  update: (p: Partial<LeadListQuery>) => void;
  count: number;
  dateError: boolean;
  agents: Array<{ id: number; name: string }> | null;
  agentFilterOff: boolean;
}) {
  const t = useTranslations("leadList");
  const tLead = useTranslations("lead");
  const blank = { intent: ANY as string, source: ANY as string, agent: ANY as string, score: "", from: "", to: "" };
  const [draft, setDraft] = useState(blank);
  const [open, setOpen] = useState(false);
  const scoreText = draft.score.trim();
  const scoreInvalid = scoreText !== "" && !(/^\d{1,3}$/.test(scoreText) && Number(scoreText) >= 1 && Number(scoreText) <= 100);
  const rangeInvalid = !!draft.from && !!draft.to && draft.from > draft.to;

  return (
    <Popover
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (next)
          setDraft({
            intent: query.intent ?? ANY,
            source: query.source ?? ANY,
            agent: query.agent ?? ANY,
            score: query.scoreMin?.toString() ?? "",
            from: query.createdFrom ?? "",
            to: query.createdTo ?? "",
          });
      }}
    >
      <PopoverTrigger asChild>
        <Button variant="secondary" className={cn(dateError && "border-[var(--ds-danger-solid)]")}>
          <SlidersHorizontal aria-hidden className="size-4" />
          {count > 0 ? t("filters.moreCount", { count }) : t("filters.more")}
        </Button>
      </PopoverTrigger>
      <PopoverContent aria-label={t("filters.more")} className="w-80">
        <form
          className="space-y-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (scoreInvalid || rangeInvalid) return;
            update({
              intent: draft.intent === ANY ? null : (draft.intent as LeadListQuery["intent"]),
              source: draft.source === ANY ? null : (draft.source as LeadListQuery["source"]),
              agent: draft.agent === ANY ? null : draft.agent,
              scoreMin: scoreText === "" ? null : Number(scoreText),
              createdFrom: draft.from || null,
              createdTo: draft.to || null,
            });
            setOpen(false);
          }}
        >
          <div className="grid grid-cols-2 gap-2">
            <Field label={t("filters.intent")}>
              <Select
                value={draft.intent}
                onValueChange={(v) => setDraft({ ...draft, intent: v })}
                options={[{ value: ANY, label: t("filters.anyIntent") }, ...LIST_INTENTS.map((i) => ({ value: i, label: tLead(`intents.${i}`) }))]}
              />
            </Field>
            <Field label={t("filters.source")}>
              <Select
                value={draft.source}
                onValueChange={(v) => setDraft({ ...draft, source: v })}
                options={[{ value: ANY, label: t("filters.anySource") }, ...LIST_SOURCES.map((s) => ({ value: s, label: t(`source.${s}`) }))]}
              />
            </Field>
          </div>
          {agents && (
            <Field label={t("filters.agent")} helper={agentFilterOff ? t("filters.agentOffHint") : undefined}>
              <Select
                value={draft.agent}
                disabled={agentFilterOff}
                onValueChange={(v) => setDraft({ ...draft, agent: v })}
                options={[
                  { value: ANY, label: t("filters.anyAgent") },
                  { value: "me", label: t("filters.mine") },
                  ...agents.map((a) => ({ value: String(a.id), label: a.name })),
                ]}
              />
            </Field>
          )}
          <Field label={t("filters.scoreMin")} error={scoreInvalid ? t("filters.scoreError") : undefined}>
            <Input inputMode="numeric" value={draft.score} onChange={(e) => setDraft({ ...draft, score: e.target.value })} />
          </Field>
          <div className="grid grid-cols-2 gap-2">
            <Field label={t("filters.createdFrom")} error={rangeInvalid ? t("filters.dateRangeError") : undefined}>
              <Input type="date" value={draft.from} max={draft.to || undefined} onChange={(e) => setDraft({ ...draft, from: e.target.value })} />
            </Field>
            <Field label={t("filters.createdTo")}>
              <Input type="date" value={draft.to} min={draft.from || undefined} onChange={(e) => setDraft({ ...draft, to: e.target.value })} />
            </Field>
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={() => setDraft(blank)}>
              {t("filters.reset")}
            </Button>
            <Button type="submit" size="sm" disabled={scoreInvalid || rangeInvalid}>
              {t("filters.apply")}
            </Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  );
}

/* ── Rows and cards ───────────────────────────────────────────────────────── */

type T = ReturnType<typeof useTranslations<"leadList">>;
type TLead = ReturnType<typeof useTranslations<"lead">>;

function sourceLabel(t: T, source: string | null): string {
  return source && (LIST_SOURCES as readonly string[]).includes(source) ? t(`source.${source as (typeof LIST_SOURCES)[number]}`) : (source ?? "—");
}

function intentLabel(tLead: TLead, intent: string | null): string {
  return intent && (LIST_INTENTS as readonly string[]).includes(intent) ? tLead(`intents.${intent as (typeof LIST_INTENTS)[number]}`) : "—";
}

function NameCell({ row: r, orgId, stretch = false }: { row: LeadRow; orgId: string; stretch?: boolean }) {
  const t = useTranslations("leadList");
  const tLead = useTranslations("lead");
  return (
    <div className="min-w-[12rem]">
      <div className="flex items-center gap-2">
        <Link
          href={leadHref(orgId, r.id)}
          className={cn("font-medium text-default hover:underline focus-visible:outline-2 focus-visible:outline-focus", stretch && "after:absolute after:inset-0")}
        >
          <bdi>{r.name || tLead("unnamed")}</bdi>
        </Link>
        {r.needs_reply && <StatusBadge tone="warning" label={t("needsReply")} />}
      </div>
      <span className="block text-xs text-muted">
        {r.contact_withheld || !r.phone ? tLead("phoneWithheld") : <span dir="ltr">{r.phone}</span>}
      </span>
    </div>
  );
}

function ActivityCell({ row: r, locale, timeZone }: { row: LeadRow; locale: AppLocale; timeZone?: string }) {
  const when = r.last_activity_at ?? r.created_at;
  return (
    <div className="max-w-[13rem]">
      <span className="whitespace-nowrap">{formatRelative(when, { locale, timeZone })}</span>
      {r.last_message_preview && (
        <span className="block truncate text-xs text-muted" dir="auto">
          {r.last_message_preview}
        </span>
      )}
    </div>
  );
}

function AssignButton({ row, onAssign }: { row: LeadRow; onAssign: (r: LeadRow) => void }) {
  const t = useTranslations("leadList");
  const tLead = useTranslations("lead");
  return (
    <Button variant="ghost" size="sm" className="relative z-10" onClick={() => onAssign(row)} aria-label={t("assignFor", { name: row.name || tLead("unnamed") })}>
      <UserPlus aria-hidden className="size-4" />
      {row.assigned_agent_id ? t("reassign") : t("assign")}
    </Button>
  );
}

function leadColumns({
  t,
  tLead,
  locale,
  timeZone,
  orgId,
  orgWide,
  onAssign,
}: {
  t: T;
  tLead: TLead;
  locale: AppLocale;
  timeZone?: string;
  orgId: string;
  orgWide: boolean;
  onAssign: ((r: LeadRow) => void) | null;
}): ColumnDef<LeadRow>[] {
  const cols: ColumnDef<LeadRow>[] = [
    {
      id: "name",
      header: t("col.lead"),
      enableSorting: false,
      enableHiding: false,
      meta: { label: t("col.lead") },
      cell: ({ row }) => <NameCell row={row.original} orgId={orgId} />,
    },
    {
      id: "intent",
      header: t("col.intent"),
      enableSorting: false,
      meta: { label: t("col.intent") },
      cell: ({ row }) => <span className="whitespace-nowrap">{intentLabel(tLead, row.original.intent)}</span>,
    },
    {
      id: "score",
      accessorFn: (r) => r.intent_score,
      header: t("col.score"),
      meta: { label: t("col.score"), align: "end" },
      cell: ({ row: { original: r } }) =>
        r.intent_score == null ? <span className="text-subtle">—</span> : <StatusBadge tone={scoreTone(r.intent_score)} label={formatNumber(r.intent_score, { locale })} />,
    },
    {
      id: "stage",
      header: t("col.stage"),
      enableSorting: false,
      meta: { label: t("col.stage") },
      cell: ({ row: { original: r } }) => (
        <div className="whitespace-nowrap">
          {r.stage ? <StageName stage={r.stage} /> : <span className="text-subtle">{tLead("noStage")}</span>}
          <span className="block text-xs text-muted">
            <StatusText tone={statusTone("lead", r.status)}>{(LIST_STATUSES as readonly string[]).includes(r.status) ? tLead(`status.${r.status as (typeof LIST_STATUSES)[number]}`) : r.status}</StatusText>
          </span>
        </div>
      ),
    },
    {
      id: "source",
      header: t("col.source"),
      enableSorting: false,
      meta: { label: t("col.source") },
      cell: ({ row }) => <span className="whitespace-nowrap">{sourceLabel(t, row.original.source)}</span>,
    },
  ];
  if (orgWide) {
    cols.push({
      id: "agent",
      header: t("col.agent"),
      enableSorting: false,
      meta: { label: t("col.agent") },
      cell: ({ row: { original: r } }) =>
        r.assigned_agent_name ? <bdi className="whitespace-nowrap">{r.assigned_agent_name}</bdi> : <span className="text-subtle">{tLead("unassigned")}</span>,
    });
  }
  cols.push(
    {
      id: "last_activity_at",
      accessorFn: (r) => r.last_activity_at,
      header: t("col.activity"),
      meta: { label: t("col.activity") },
      cell: ({ row }) => <ActivityCell row={row.original} locale={locale} timeZone={timeZone} />,
    },
    {
      id: "created_at",
      accessorKey: "created_at",
      header: t("col.created"),
      meta: { label: t("col.created"), align: "end" },
      cell: ({ row }) => <span className="whitespace-nowrap">{formatDate(row.original.created_at, { locale, timeZone })}</span>,
    },
  );
  if (onAssign) {
    cols.push({
      id: "actions",
      header: () => <span className="sr-only">{t("col.actions")}</span>,
      enableSorting: false,
      enableHiding: false,
      meta: { label: t("col.actions"), align: "end" },
      cell: ({ row }) => <AssignButton row={row.original} onAssign={onAssign} />,
    });
  }
  return cols;
}

/** Status as coloured text (a badge next to the stage would be too heavy in a table cell). */
function StatusText({ tone, children }: { tone: ReturnType<typeof statusTone>; children: React.ReactNode }) {
  const color = tone === "success" ? "text-success-fg" : tone === "warning" ? "text-warning-fg" : tone === "danger" ? "text-danger-fg" : "text-muted";
  return <span className={color}>{children}</span>;
}

function LeadCard({
  row: r,
  orgId,
  locale,
  timeZone,
  orgWide,
  onAssign,
}: {
  row: LeadRow;
  orgId: string;
  locale: AppLocale;
  timeZone?: string;
  orgWide: boolean;
  onAssign: ((r: LeadRow) => void) | null;
}) {
  const t = useTranslations("leadList");
  const tLead = useTranslations("lead");
  const stageName = useStageName();
  return (
    <div className="relative space-y-1.5">
      <div className="flex items-start justify-between gap-2">
        <NameCell row={r} orgId={orgId} stretch />
        {r.intent_score != null && <StatusBadge tone={scoreTone(r.intent_score)} label={formatNumber(r.intent_score, { locale })} />}
      </div>
      <p className="text-sm text-muted">
        {[r.stage ? stageName(r.stage) : tLead("noStage"), intentLabel(tLead, r.intent), sourceLabel(t, r.source)].join(" · ")}
      </p>
      <div className="flex items-center justify-between gap-2 text-sm">
        <span className="min-w-0 text-muted">
          {orgWide && <><bdi>{r.assigned_agent_name ?? tLead("unassigned")}</bdi> · </>}
          {formatRelative(r.last_activity_at ?? r.created_at, { locale, timeZone })}
        </span>
        {onAssign && <AssignButton row={r} onAssign={onAssign} />}
      </div>
    </div>
  );
}

function StageName({ stage }: { stage: { key: string; name: string } }) {
  return <bdi>{useStageName()(stage)}</bdi>;
}
