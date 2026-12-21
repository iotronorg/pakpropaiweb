"use client";

/**
 * SCR-ORG-015 Tasks (FE-CRM-004) — follow-ups on leads.
 *
 * Tabs Due today · Overdue · Upcoming · Done (backend `due=` / `status=done`),
 * "Only mine" for staff, optional `?lead=` filter. Tick to complete (with
 * Undo), untick in Done to reopen; edit / reschedule / reassign / cancel in a
 * dialog. All state is in the URL.
 */
import { AlarmClock, CheckSquare, ListChecks, Lock, Plus, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Switch } from "@/components/ui/Choice";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Card } from "@/components/ui/Surface";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { useToast } from "@/components/ui/Toast";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { dayKey, formatDate, formatTime, type AppLocale } from "@/lib/format";
import { useCapabilities } from "@/lib/permissions/react";
import { useSession } from "@/lib/session/use-session";
import { cn } from "@/lib/utils";
import { presenceClass } from "@/lib/motion";
import { PresentRows } from "@/components/ui/Presence";
import { useLead } from "@/features/leads/api";
import { TASK_KINDS, TASK_TABS, useTaskList, useUpdateTask, type Task, type TaskTab } from "./api";
import { TaskDialog } from "./TaskDialog";

export function useTasksAllowed() {
  const caps = useCapabilities();
  return caps.has("tasks.view_all") || caps.has("tasks.view_own");
}

export function TasksPage({ orgId }: { orgId: string }) {
  const t = useTranslations("tasks");
  if (!useTasksAllowed()) {
    return (
      <div className="mx-auto max-w-5xl p-4 md:p-6">
        <EmptyState icon={<Lock />} title={t("noAccess.title")} description={t("noAccess.body")} headingLevel={1} />
      </div>
    );
  }
  return <TasksScreen orgId={orgId} />;
}

type Editing = { mode: "new" } | { mode: "edit"; task: Task } | null;

function TasksScreen({ orgId }: { orgId: string }) {
  const t = useTranslations("tasks");
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const { data: session } = useSession();
  const timeZone = session?.timeZone ?? undefined;
  const caps = useCapabilities();
  const staff = caps.has("tasks.view_all");
  const canEdit = caps.has("tasks.edit");
  const canSeeLeads = caps.has("leads.view_all") || caps.has("leads.view_assigned");

  const tab: TaskTab = (TASK_TABS as readonly string[]).includes(search.get("tab") ?? "") ? (search.get("tab") as TaskTab) : "today";
  // Agents only see their own anyway; the switch is for staff.
  const mine = staff && search.get("mine") === "1";
  const lead = search.get("lead");

  const setParams = useCallback(
    (patch: Record<string, string | null>) => {
      const p = new URLSearchParams(search.toString());
      for (const [k, v] of Object.entries(patch)) {
        if (v == null) p.delete(k);
        else p.set(k, v);
      }
      const qs = p.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [search, router, pathname],
  );

  const list = useTaskList(orgId, tab, mine, lead);
  const rows = useMemo(() => list.data?.pages.flatMap((p) => p.items) ?? [], [list.data]);
  // The lead filter chip names its lead: from a loaded row (FBG-056 `lead_name`), else the lead itself.
  const rowLeadName = lead ? rows.find((r) => r.lead === lead)?.lead_name : undefined;
  const filterLead = useLead(orgId, lead ?? "", canSeeLeads && Boolean(lead) && !rowLeadName);
  const filterLeadName = rowLeadName ?? filterLead.data?.name ?? null;
  const [editing, setEditing] = useState<Editing>(null);

  return (
    <div className="mx-auto max-w-5xl space-y-4 p-4 md:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-default">{t("title")}</h1>
          <p className="mt-1 text-sm text-muted">{staff ? t("subtitleOrg") : t("subtitleOwn")}</p>
        </div>
        {canEdit && (
          <Button onClick={() => setEditing({ mode: "new" })}>
            <Plus aria-hidden className="size-4" />
            {t("new")}
          </Button>
        )}
      </header>

      <Tabs value={tab} onValueChange={(v) => setParams({ tab: v === "today" ? null : v })}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="-mx-4 overflow-x-auto px-4 md:mx-0 md:px-0">
            <TabsList aria-label={t("tabsLabel")}>
              {TASK_TABS.map((v) => (
                <TabsTrigger key={v} value={v}>
                  {t(`tabs.${v}`)}
                </TabsTrigger>
              ))}
            </TabsList>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {lead && (
              <span className="inline-flex items-center gap-1 rounded-full border border-default bg-subtle px-2.5 py-1 text-sm">
                {t("forLead", { name: filterLeadName ?? t("aLead") })}
                <button type="button" onClick={() => setParams({ lead: null })} aria-label={t("clearLead")} className="rounded-full p-0.5 hover:bg-muted">
                  <X aria-hidden className="size-3.5" />
                </button>
              </span>
            )}
            {staff && <Switch label={t("onlyMine")} checked={mine} onCheckedChange={(on) => setParams({ mine: on ? "1" : null })} />}
          </div>
        </div>

        <TabsContent value={tab} className="mt-4">
          {list.isPending ? (
            <Card className="p-4">
              <SkeletonRows rows={5} />
            </Card>
          ) : list.error ? (
            <ErrorState error={list.error} onRetry={() => list.refetch()} />
          ) : rows.length === 0 ? (
            <EmptyState
              icon={tab === "done" ? <ListChecks /> : tab === "overdue" ? <AlarmClock /> : <CheckSquare />}
              title={t(`empty.${tab}`)}
              description={tab === "today" && canEdit ? t("empty.todayBody") : undefined}
            />
          ) : (
            <Card>
              <ul className="animate-ds-content-in divide-y divide-default">
                <PresentRows items={rows} getKey={(task) => String(task.id)}>
                  {(task, presence) => (
                  <li aria-hidden={presence === "exit" || undefined} className={presenceClass(presence)}>
                    <TaskRow
                      orgId={orgId}
                      task={task}
                      leadName={task.lead_name ?? null}
                      timeZone={timeZone}
                      showAssignee={staff}
                      canEdit={canEdit}
                      onEdit={() => setEditing({ mode: "edit", task })}
                    />
                  </li>
                  )}
                </PresentRows>
              </ul>
            </Card>
          )}
          {list.hasNextPage && (
            <div className="mt-4 flex justify-center">
              <Button variant="secondary" onClick={() => list.fetchNextPage()} loading={list.isFetchingNextPage}>
                {t("more")}
              </Button>
            </div>
          )}
        </TabsContent>
      </Tabs>

      {canEdit && (
        <TaskDialog
          orgId={orgId}
          editing={editing}
          onClose={() => setEditing(null)}
          timeZone={timeZone}
          staff={staff}
          presetLead={lead}
        />
      )}
    </div>
  );
}

function TaskRow({
  orgId,
  task,
  leadName,
  timeZone,
  showAssignee,
  canEdit,
  onEdit,
}: {
  orgId: string;
  task: Task;
  leadName: string | null;
  timeZone?: string;
  showAssignee: boolean;
  canEdit: boolean;
  onEdit: () => void;
}) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("tasks");
  const locale = useLocale() as AppLocale;
  const toast = useToast();
  const update = useUpdateTask(orgId);
  // Show the tick straight away (set in the click handler, so React doesn't flip it back first).
  const [ticked, setTicked] = useState<boolean | null>(null);
  const done = ticked ?? task.status === "done";
  const kind = (TASK_KINDS as readonly string[]).includes(task.kind) ? t(`kind.${task.kind as (typeof TASK_KINDS)[number]}`) : task.kind;

  const now = new Date();
  const sameDay = dayKey(task.due_at, timeZone) === dayKey(now, timeZone);
  const when = sameDay
    ? t("dueToday", { time: formatTime(task.due_at, { locale, timeZone }) })
    : t("dueOn", { date: formatDate(task.due_at, { locale, timeZone }), time: formatTime(task.due_at, { locale, timeZone }) });

  function toggle(next: boolean) {
    setTicked(next);
    update.mutate(
      { id: task.id, changes: { status: next ? "done" : "open" } },
      {
        onSettled: () => setTicked(null),
        onSuccess: () =>
          toast({
            tone: "success",
            title: next ? t("completed", { title: task.title }) : t("reopened", { title: task.title }),
            ...(next ? { action: { label: t("undo"), onClick: () => update.mutate({ id: task.id, changes: { status: "open" } }) } } : {}),
          }),
        onError: (e) => toast({ tone: "error", title: t("failed"), description: errorMessage(e) }),
      },
    );
  }

  return (
    <div className="flex items-start gap-3 px-4 py-3">
      {/* UX-AUD-107: the padding makes the whole 32 px (44 px on touch) square tick the box, not only the 16 px box. */}
      <label className="-m-2 flex shrink-0 cursor-pointer p-2 pointer-coarse:-m-3.5 pointer-coarse:p-3.5 has-disabled:cursor-default">
        <input
          type="checkbox"
          className="mt-1 size-4 shrink-0 accent-[var(--ds-brand-solid)]"
          checked={done}
          disabled={!canEdit || update.isPending}
          onChange={(e) => toggle(e.target.checked)}
          aria-label={done ? t("markOpen", { title: task.title }) : t("markDone", { title: task.title })}
        />
      </label>
      <div className="min-w-0 flex-1">
        <p className={cn("break-words text-sm font-medium text-default", done && "text-muted line-through")} dir="auto">
          {task.title}
        </p>
        <p className="mt-0.5 text-sm text-muted">
          {kind}
          {" · "}
          <Link href={`/w/${orgId}/leads/${encodeURIComponent(task.lead)}`} className="font-medium text-brand-fg underline-offset-2 hover:underline">
            {leadName ? <bdi>{leadName}</bdi> : t("aLead")}
          </Link>
          {showAssignee && (
            <>
              {" · "}
              {task.assignee_name ? t.rich("assignedTo", { name: task.assignee_name, b: (c) => <bdi>{c}</bdi> }) : t("unassigned")}
            </>
          )}
        </p>
        {task.notes && (
          <p className="mt-1 line-clamp-2 text-sm text-muted" dir="auto">
            {task.notes}
          </p>
        )}
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        <span className={cn("text-sm tabular-nums", task.overdue ? "font-medium text-[var(--ds-danger-fg)]" : "text-muted")}>
          {done && task.completed_at ? t("doneOn", { date: formatDate(task.completed_at, { locale, timeZone }) }) : when}
        </span>
        {task.overdue && <StatusBadge tone="danger" label={t("overdue")} />}
        {canEdit && !done && (
          <Button size="sm" variant="ghost" onClick={onEdit} aria-label={t("editNamed", { title: task.title })}>
            {t("edit")}
          </Button>
        )}
      </div>
    </div>
  );
}
