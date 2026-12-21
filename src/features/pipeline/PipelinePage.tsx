"use client";

/**
 * SCR-ORG-030 Pipeline board (FE-CRM-003).
 *
 * Columns = the organization's active stages; cards = the first leads of each
 * (highest priority, then score). Move a lead by dragging its handle (pointer,
 * touch or keyboard: Space to pick up, ←/→ between columns, Space to drop,
 * Escape to cancel) or with the card's "Move to" menu. Moves are optimistic,
 * roll back on error and can be undone from the toast.
 *
 * Stage settings (`pipeline.configure`) live in `StageSettings`.
 *
 * Phones (< md, UX-AUD-114, FRONTEND_DESIGN_SYSTEM §9): one stage at a time, chosen from a row of stage
 * buttons with their counts; no drag handle (one column has nowhere to drop); the card menu's "Move to" moves.
 */
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  pointerWithin,
  rectIntersection,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type CollisionDetection,
  type DragEndEvent,
  type DragStartEvent,
  type KeyboardCoordinateGetter,
} from "@dnd-kit/core";
import { GripVertical, KanbanSquare, Lock, MoreHorizontal, Search, Settings2, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { Fragment, useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/DropdownMenu";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { StatusBadge, scoreTone } from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/Toast";
import { useStageName } from "@/lib/labels";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { cn } from "@/lib/utils";
import { formatMoney, formatNumber, formatRelative, type AppLocale } from "@/lib/format";
import { useCapabilities } from "@/lib/permissions/react";
import { PER_STAGE, hasMore, useBoard, useMoveCard, type BoardFilters, type Card, type Column, type Expanded } from "./api";
import { LostReasonDialog } from "./LostReasonDialog";
import { StageSettings } from "./StageSettings";
import { useAssignees } from "@/features/leads/api";

export function PipelinePage({ orgId }: { orgId: string }) {
  const t = useTranslations("pipeline");
  if (!useCapabilities().has("pipeline.view")) {
    return (
      <div className="mx-auto max-w-5xl p-4 md:p-6">
        <EmptyState icon={<Lock />} title={t("noAccess.title")} description={t("noAccess.body")} headingLevel={1} />
      </div>
    );
  }
  return <Pipeline orgId={orgId} />;
}

/** ←/→ jump the dragged card to the neighbouring column (by position on screen, so RTL just works). */
export const columnKeys: KeyboardCoordinateGetter = (event, { currentCoordinates, context }) => {
  if (event.code !== "ArrowRight" && event.code !== "ArrowLeft") return undefined;
  event.preventDefault();
  const cols = [...context.droppableRects.entries()].sort((a, b) => a[1].left - b[1].left);
  if (cols.length === 0) return currentCoordinates;
  const at = context.over ? cols.findIndex(([id]) => id === context.over!.id) : -1;
  const here = at >= 0 ? at : cols.findIndex(([, r]) => currentCoordinates.x < r.left + r.width);
  const next = cols[Math.min(cols.length - 1, Math.max(0, (here < 0 ? 0 : here) + (event.code === "ArrowRight" ? 1 : -1)))]!;
  return { x: next[1].left + 8, y: next[1].top + 48 };
};
const collision: CollisionDetection = (args) => {
  const hits = pointerWithin(args);
  return hits.length ? hits : rectIntersection(args);
};

function Pipeline({ orgId }: { orgId: string }) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("pipeline");
  const toast = useToast();
  const locale = useLocale() as AppLocale;
  const caps = useCapabilities();
  const canMove = caps.has("pipeline.move");
  const canConfigure = caps.has("pipeline.configure");
  const orgWide = caps.has("leads.view_all");
  const [filters, setFilters] = useState<BoardFilters>({ q: "", agent: "" });
  const [expanded, setExpanded] = useState<Expanded>({});
  const [opening, setOpening] = useState<string | null>(null);
  const [settings, setSettings] = useState(false);
  const [dragging, setDragging] = useState<Card | null>(null);
  // Phones: the stage shown (null = the first).
  const [shown, setShown] = useState<string | null>(null);
  const board = useBoard(orgId, filters, expanded);
  const move = useMoveCard(orgId, filters, expanded);
  // A filter change starts every column from its first page again.
  const filter = useCallback((patch: Partial<BoardFilters>) => {
    setFilters((f) => ({ ...f, ...patch }));
    setExpanded({});
  }, []);
  // The column spinner is for its own "show more" only, not later background refreshes.
  if (opening != null && !board.isFetching) setOpening(null);
  const showMore = (c: Column) => {
    setOpening(c.id);
    setExpanded((e) => ({ ...e, [c.id]: c.leads.length + PER_STAGE }));
  };
  const filtered = filters.q !== "" || filters.agent !== "";
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: columnKeys }),
  );

  const stages = board.data?.stages ?? [];
  const current = stages.find((s) => s.id === shown)?.id ?? stages[0]?.id;
  const stageOf = (leadId: string) => stages.find((s) => s.leads.some((l) => l.id === leadId));
  const nameOf = (c: Card | undefined) => c?.name || t("unnamed");
  const label = useStageName();
  const stageName = (id: string | number | undefined) => label(stages.find((s) => s.id === id));

  // A move into a lost stage closes the lead: it waits here for the reason dialog (UX-AUD-079).
  const [losing, setLosing] = useState<{ card: Card; from: string; to: string } | null>(null);
  function moveTo(card: Card, to: string) {
    const from = stageOf(card.id);
    if (!from || from.id === to) return;
    if (stages.find((s) => s.id === to)?.kind === "lost") setLosing({ card, from: from.id, to });
    else send(card, from.id, to, true);
  }
  // `from` is passed in, not looked up: the toast's Undo runs after the board has changed.
  function send(card: Card, from: string, to: string, undoable: boolean, note = "") {
    move.mutate(
      { leadId: card.id, stage: to, from, note },
      {
        onSuccess: () =>
          toast({
            tone: "success",
            title: t("moved", { name: nameOf(card), stage: stageName(to) }),
            ...(undoable ? { action: { label: t("undo"), onClick: () => send(card, to, from, false) } } : {}),
          }),
        onError: (e) => toast({ tone: "error", title: t("moveFailed", { name: nameOf(card) }), description: errorMessage(e) }),
      },
    );
  }

  const cardOf = (id: string | number) => stages.flatMap((s) => s.leads).find((l) => l.id === id);
  const announcements: Announcements = {
    onDragStart: ({ active }) => t("dnd.start", { name: nameOf(cardOf(active.id)), stage: label(stageOf(String(active.id))) }),
    onDragOver: ({ over }) => (over ? t("dnd.over", { stage: stageName(over.id) }) : undefined),
    onDragEnd: ({ active, over }) => (over ? t("dnd.end", { name: nameOf(cardOf(active.id)), stage: stageName(over.id) }) : t("dnd.cancel")),
    onDragCancel: () => t("dnd.cancel"),
  };
  function onDragStart({ active }: DragStartEvent) {
    setDragging(cardOf(active.id) ?? null);
  }
  function onDragEnd({ active, over }: DragEndEvent) {
    setDragging(null);
    const card = cardOf(active.id);
    if (card && over) moveTo(card, String(over.id));
  }

  return (
    <div className="space-y-4 p-4 md:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-default">{t("title")}</h1>
          <p className="mt-1 text-sm text-muted">
            {canMove ? (
              <>
                <span className="md:hidden">{t("subtitleMovePhone")}</span>
                <span className="max-md:hidden">{t("subtitleMove")}</span>
              </>
            ) : (
              t("subtitle")
            )}
          </p>
        </div>
        {canConfigure && (
          <Button variant="secondary" onClick={() => setSettings(true)}>
            <Settings2 aria-hidden className="size-4" />
            {t("editStages")}
          </Button>
        )}
      </header>

      <BoardFilterBar orgId={orgId} orgWide={orgWide} filters={filters} onChange={filter} busy={board.isFetching && board.isPlaceholderData && opening == null} />

      {board.isPending ? (
        <SkeletonRows rows={6} />
      ) : board.error ? (
        <ErrorState error={board.error} onRetry={() => board.refetch()} variant="page" />
      ) : stages.length === 0 ? (
        <EmptyState icon={<KanbanSquare />} title={t("empty.title")} description={t("empty.body")} />
      ) : filtered && stages.every((s) => s.count === 0) ? (
        <EmptyState icon={<KanbanSquare />} title={t("noMatches.title")} description={t("noMatches.body")} action={<Button variant="secondary" onClick={() => filter({ q: "", agent: "" })}>{t("filters.clear")}</Button>} />
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={collision}
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
          onDragCancel={() => setDragging(null)}
          accessibility={{ announcements, screenReaderInstructions: { draggable: t("dnd.instructions") } }}
        >
          <div role="group" aria-label={t("stagePicker")} className="flex flex-wrap gap-2 md:hidden">
            {stages.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-pressed={s.id === current}
                onClick={() => setShown(s.id)}
                className={cn(
                  "inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
                  s.id === current ? "border-[var(--ds-brand-solid)] bg-brand-subtle font-medium text-brand-fg" : "border-default bg-surface text-default",
                )}
              >
                <bdi>{label(s)}</bdi>
                <span className="tabular-nums text-muted">{formatNumber(s.count, { locale })}</span>
              </button>
            ))}
          </div>
          <div className="-mx-4 overflow-x-auto px-4 pb-2 md:-mx-6 md:px-6" role="region" aria-label={t("boardLabel")} tabIndex={0}>
            <ol className="flex snap-x gap-3">
              {stages.map((s) => (
                <StageColumn
                  key={s.id}
                  phoneHidden={s.id !== current}
                  column={s}
                  stages={stages}
                  canMove={canMove}
                  orgId={orgId}
                  onMove={moveTo}
                  onShowMore={() => showMore(s)}
                  loadingMore={opening === s.id && board.isFetching}
                />
              ))}
            </ol>
          </div>
          <DragOverlay dropAnimation={null}>{dragging ? <CardBody card={dragging} orgId={orgId} overlay /> : null}</DragOverlay>
        </DndContext>
      )}

      {canConfigure && <StageSettings orgId={orgId} open={settings} onOpenChange={setSettings} />}
      <LostReasonDialog
        open={losing != null}
        name={losing?.card.name || null}
        stage={losing ? stageName(losing.to) : ""}
        onCancel={() => setLosing(null)}
        onConfirm={(note) => {
          if (losing) send(losing.card, losing.from, losing.to, true, note);
          setLosing(null);
        }}
      />
    </div>
  );
}

/** Search (name or phone prefix) and, for people who see every lead, the agent. Server-side (FBG-058). */
function BoardFilterBar({
  orgId,
  orgWide,
  filters,
  onChange,
  busy,
}: {
  orgId: string;
  orgWide: boolean;
  filters: BoardFilters;
  onChange: (patch: Partial<BoardFilters>) => void;
  busy: boolean;
}) {
  const t = useTranslations("pipeline.filters");
  const assignees = useAssignees(orgId, orgWide);
  const [typed, setTyped] = useState(filters.q);
  // Box → filter after typing pauses; a cleared filter (Clear) empties the box.
  useEffect(() => {
    const q = typed.trim();
    if (q === filters.q) return;
    const id = setTimeout(() => onChange({ q }), 350);
    return () => clearTimeout(id);
  }, [typed, filters.q, onChange]);
  const [lastQ, setLastQ] = useState(filters.q);
  if (filters.q !== lastQ) {
    setLastQ(filters.q);
    if (filters.q === "") setTyped("");
  }
  return (
    <div className="flex flex-wrap items-center gap-2" aria-busy={busy || undefined}>
      <Input
        type="search"
        aria-label={t("search")}
        placeholder={t("searchPlaceholder")}
        value={typed}
        onChange={(e) => setTyped(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") onChange({ q: typed.trim() });
        }}
        startAdornment={<Search aria-hidden className="size-4" />}
        className="w-full sm:w-72"
      />
      {orgWide && (
        <Select
          aria-label={t("agent")}
          value={filters.agent || ALL}
          onValueChange={(v) => onChange({ agent: v === ALL ? "" : v })}
          options={[
            { value: ALL, label: t("allAgents") },
            { value: "none", label: t("unassigned") },
            ...(assignees.data ?? []).map((a) => ({ value: String(a.id), label: a.name })),
          ]}
          className="w-full sm:w-56"
        />
      )}
      {(filters.q !== "" || filters.agent !== "") && (
        <Button variant="ghost" size="sm" onClick={() => onChange({ q: "", agent: "" })}>
          <X aria-hidden className="size-4" />
          {t("clear")}
        </Button>
      )}
    </div>
  );
}

const ALL = "__all";

function StageColumn({
  phoneHidden,
  column,
  stages,
  canMove,
  orgId,
  onMove,
  onShowMore,
  loadingMore,
}: {
  phoneHidden: boolean;
  column: Column;
  stages: Column[];
  canMove: boolean;
  orgId: string;
  onMove: (card: Card, to: string) => void;
  onShowMore: () => void;
  loadingMore: boolean;
}) {
  const t = useTranslations("pipeline");
  const stageName = useStageName();
  const locale = useLocale() as AppLocale;
  const { setNodeRef, isOver } = useDroppable({ id: column.id });
  const headingId = `col-${column.id}`;
  return (
    <li className={cn("w-full shrink-0 snap-start md:w-72", phoneHidden && "max-md:hidden")} aria-labelledby={headingId}>
      <section
        ref={setNodeRef}
        className={cn(
          "flex h-full flex-col rounded-card border bg-muted/40 transition-colors",
          isOver ? "border-[var(--ds-border-focus,currentColor)] bg-subtle" : "border-default",
        )}
      >
        <div className="flex items-center justify-between gap-2 px-3 py-2.5">
          <h2 id={headingId} className="flex min-w-0 items-center gap-2 text-sm font-semibold text-default">
            <span className="truncate">{stageName(column)}</span>
            {column.kind === "won" && <StatusBadge tone="success" label={t("kinds.won")} />}
            {column.kind === "lost" && <StatusBadge tone="neutral" label={t("kinds.lost")} />}
          </h2>
          <span className="shrink-0 rounded-badge bg-surface px-1.5 text-xs tabular-nums text-muted" aria-label={t("count", { count: column.count })}>
            {formatNumber(column.count, { locale })}
          </span>
        </div>
        <ul className="flex min-h-24 flex-1 flex-col gap-2 px-2 pb-2">
          {column.leads.length === 0 ? (
            <li className="px-1 py-6 text-center text-xs text-muted">{t("noLeads")}</li>
          ) : (
            column.leads.map((card) => (
              <DraggableCard key={card.id} card={card} column={column} stages={stages} canMove={canMove} orgId={orgId} onMove={onMove} />
            ))
          )}
          {hasMore(column) && (
            <li className="pt-1">
              <Button variant="ghost" size="sm" className="w-full" loading={loadingMore} onClick={onShowMore} aria-label={t("showMoreIn", { count: column.count - column.leads.length, stage: stageName(column) })}>
                {t("showMoreCount", { count: column.count - column.leads.length })}
              </Button>
            </li>
          )}
        </ul>
      </section>
    </li>
  );
}

function DraggableCard({
  card,
  column,
  stages,
  canMove,
  orgId,
  onMove,
}: {
  card: Card;
  column: Column;
  stages: Column[];
  canMove: boolean;
  orgId: string;
  onMove: (card: Card, to: string) => void;
}) {
  const t = useTranslations("pipeline");
  const stageName = useStageName();
  const name = card.name || t("unnamed");
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, isDragging } = useDraggable({ id: card.id, disabled: !canMove });
  return (
    <li ref={setNodeRef} className={cn(isDragging && "opacity-40")}>
      <CardBody
        card={card}
        orgId={orgId}
        handle={
          canMove ? (
            <button
              ref={setActivatorNodeRef}
              type="button"
              {...attributes}
              {...listeners}
              aria-label={t("drag", { name })}
              className="-ms-1 flex size-7 shrink-0 cursor-grab touch-none items-center justify-center max-md:hidden rounded-control text-muted hover:bg-subtle focus-visible:outline-2 focus-visible:outline-focus active:cursor-grabbing"
            >
              <GripVertical aria-hidden className="size-4" />
            </button>
          ) : null
        }
        menu={
          canMove ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label={t("moveMenu", { name })}
                  className="flex size-7 shrink-0 items-center justify-center rounded-control text-muted hover:bg-subtle focus-visible:outline-2 focus-visible:outline-focus"
                >
                  <MoreHorizontal aria-hidden className="size-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuLabel>{t("moveTo")}</DropdownMenuLabel>
                {stages
                  .filter((s) => s.id !== column.id)
                  .map((s) => (
                    <DropdownMenuItem key={s.id} onSelect={() => onMove(card, s.id)}>
                      {stageName(s)}
                    </DropdownMenuItem>
                  ))}
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null
        }
      />
    </li>
  );
}

function CardBody({
  card,
  orgId,
  handle,
  menu,
  overlay = false,
}: {
  card: Card;
  orgId: string;
  handle?: React.ReactNode;
  menu?: React.ReactNode;
  overlay?: boolean;
}) {
  const t = useTranslations("pipeline");
  const locale = useLocale() as AppLocale;
  const [now] = useState(() => new Date());
  const currency = card.budget_currency || "PKR";
  const budget =
    card.budget_max != null || card.budget_min != null
      ? formatMoney(card.budget_max ?? card.budget_min, currency, { locale, compact: true })
      : null;
  return (
    <article className={cn("rounded-card border border-default bg-surface p-2.5 shadow-e1", overlay && "rotate-1 shadow-e2")}>
      <div className="flex items-start gap-1.5">
        {handle}
        <div className="min-w-0 flex-1">
          <Link href={`/w/${orgId}/leads/${encodeURIComponent(card.id)}`} className="block break-words text-sm font-medium text-default hover:text-brand-fg hover:underline">
            {card.name ? <bdi>{card.name}</bdi> : t("unnamed")}
          </Link>
          {/* UX-AUD-095: two lines, not one cut line, so the area is never lost (RTL cut the start of "Lahore").
              Budget and area each move to the next line whole instead of splitting inside "اسلام آباد" or
              "5.5 کروڑ"; one only wraps inside itself when it is wider than the card. */}
          <p className="mt-0.5 line-clamp-2 break-words text-xs text-muted">
            {budget || card.location_interest
              ? [budget && `⁦${budget}⁩`, card.location_interest].filter(Boolean).map((part, i) => (
                  <Fragment key={i}>
                    {i > 0 && " · "}
                    <span className="inline-block max-w-full">{part}</span>
                  </Fragment>
                ))
              : t("noDetails")}
          </p>
        </div>
        {card.score != null && <StatusBadge tone={scoreTone(card.score)} label={t("score", { score: card.score })} />}
        {menu}
      </div>
      {/* UX-AUD-094: when the agent and "moved …" don't fit on one line, the time wraps below instead of running past the card. */}
      <div className="mt-2 flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-xs text-muted">
        <span className="min-w-0 truncate">{card.assigned_agent_name ? <bdi>{card.assigned_agent_name}</bdi> : t("unassigned")}</span>
        {card.stage_changed_at && (
          <time dateTime={card.stage_changed_at} className="ms-auto shrink-0">
            {t("since", { when: formatRelative(card.stage_changed_at, { locale, now }) })}
          </time>
        )}
      </div>
    </article>
  );
}
