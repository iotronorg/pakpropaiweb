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
import { GripVertical, KanbanSquare, Lock, MoreHorizontal, Settings2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/DropdownMenu";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { StatusBadge, scoreTone } from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/Toast";
import { errorMessage } from "@/lib/api/errors";
import { cn } from "@/lib/utils";
import { formatMoney, formatNumber, formatRelative, type AppLocale } from "@/lib/format";
import { useCapabilities } from "@/lib/permissions/react";
import { PER_STAGE, PER_STAGE_MAX, useBoard, useMoveCard, type Card, type Column } from "./api";
import { StageSettings } from "./StageSettings";

export function PipelinePage({ orgId }: { orgId: string }) {
  const t = useTranslations("pipeline");
  if (!useCapabilities().has("pipeline.view")) {
    return (
      <div className="mx-auto max-w-5xl p-4 md:p-6">
        <EmptyState icon={<Lock />} title={t("noAccess.title")} description={t("noAccess.body")} />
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
  const t = useTranslations("pipeline");
  const toast = useToast();
  const caps = useCapabilities();
  const canMove = caps.has("pipeline.move");
  const canConfigure = caps.has("pipeline.configure");
  const [per, setPer] = useState(PER_STAGE);
  const [settings, setSettings] = useState(false);
  const [dragging, setDragging] = useState<Card | null>(null);
  const board = useBoard(orgId, per);
  const move = useMoveCard(orgId, per);
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: columnKeys }),
  );

  const stages = board.data?.stages ?? [];
  const stageOf = (leadId: string) => stages.find((s) => s.leads.some((l) => l.id === leadId));
  const nameOf = (c: Card | undefined) => c?.name || t("unnamed");
  const stageName = (id: string | number | undefined) => stages.find((s) => s.id === id)?.name ?? "";

  function moveTo(card: Card, to: string) {
    const from = stageOf(card.id);
    if (from && from.id !== to) send(card, from.id, to, true);
  }
  // `from` is passed in, not looked up: the toast's Undo runs after the board has changed.
  function send(card: Card, from: string, to: string, undoable: boolean) {
    move.mutate(
      { leadId: card.id, stage: to, from },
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
    onDragStart: ({ active }) => t("dnd.start", { name: nameOf(cardOf(active.id)), stage: stageOf(String(active.id))?.name ?? "" }),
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

  const truncated = stages.some((s) => s.count > s.leads.length);

  return (
    <div className="space-y-4 p-4 md:p-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-default">{t("title")}</h1>
          <p className="mt-1 text-sm text-muted">{canMove ? t("subtitleMove") : t("subtitle")}</p>
        </div>
        {canConfigure && (
          <Button variant="secondary" onClick={() => setSettings(true)}>
            <Settings2 aria-hidden className="size-4" />
            {t("editStages")}
          </Button>
        )}
      </header>

      {board.isPending ? (
        <SkeletonRows rows={6} />
      ) : board.error ? (
        <ErrorState error={board.error} onRetry={() => board.refetch()} variant="page" />
      ) : stages.length === 0 ? (
        <EmptyState icon={<KanbanSquare />} title={t("empty.title")} description={t("empty.body")} />
      ) : (
        <DndContext
          sensors={sensors}
          collisionDetection={collision}
          onDragStart={onDragStart}
          onDragEnd={onDragEnd}
          onDragCancel={() => setDragging(null)}
          accessibility={{ announcements, screenReaderInstructions: { draggable: t("dnd.instructions") } }}
        >
          <div className="-mx-4 overflow-x-auto px-4 pb-2 md:-mx-6 md:px-6" role="region" aria-label={t("boardLabel")} tabIndex={0}>
            <ol className="flex snap-x gap-3">
              {stages.map((s) => (
                <StageColumn key={s.id} column={s} stages={stages} canMove={canMove} orgId={orgId} onMove={moveTo} />
              ))}
            </ol>
          </div>
          <DragOverlay dropAnimation={null}>{dragging ? <CardBody card={dragging} orgId={orgId} overlay /> : null}</DragOverlay>
        </DndContext>
      )}

      {truncated && (
        <p className="text-sm text-muted">
          {per < PER_STAGE_MAX ? (
            <Button variant="link" className="h-auto p-0" onClick={() => setPer(PER_STAGE_MAX)}>
              {t("showMore", { n: PER_STAGE_MAX })}
            </Button>
          ) : (
            t("capped", { n: PER_STAGE_MAX })
          )}
        </p>
      )}

      {canConfigure && <StageSettings orgId={orgId} open={settings} onOpenChange={setSettings} />}
    </div>
  );
}

function StageColumn({
  column,
  stages,
  canMove,
  orgId,
  onMove,
}: {
  column: Column;
  stages: Column[];
  canMove: boolean;
  orgId: string;
  onMove: (card: Card, to: string) => void;
}) {
  const t = useTranslations("pipeline");
  const locale = useLocale() as AppLocale;
  const { setNodeRef, isOver } = useDroppable({ id: column.id });
  const headingId = `col-${column.id}`;
  return (
    <li className="w-72 shrink-0 snap-start" aria-labelledby={headingId}>
      <section
        ref={setNodeRef}
        className={cn(
          "flex h-full flex-col rounded-card border bg-muted/40 transition-colors",
          isOver ? "border-[var(--ds-border-focus,currentColor)] bg-subtle" : "border-default",
        )}
      >
        <div className="flex items-center justify-between gap-2 px-3 py-2.5">
          <h2 id={headingId} className="flex min-w-0 items-center gap-2 text-sm font-semibold text-default">
            <span className="truncate">{column.name}</span>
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
          {column.count > column.leads.length && (
            <li className="px-1 pt-1 text-xs text-muted">{t("more", { count: column.count - column.leads.length })}</li>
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
              className="-ms-1 flex size-7 shrink-0 cursor-grab touch-none items-center justify-center rounded-control text-muted hover:bg-subtle focus-visible:outline-2 focus-visible:outline-focus active:cursor-grabbing"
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
                      {s.name}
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
          <p className="mt-0.5 truncate text-xs text-muted">
            {[budget && `⁦${budget}⁩`, card.location_interest].filter(Boolean).join(" · ") || t("noDetails")}
          </p>
        </div>
        {card.score != null && <StatusBadge tone={scoreTone(card.score)} label={t("score", { score: card.score })} />}
        {menu}
      </div>
      <div className="mt-2 flex items-center justify-between gap-2 text-xs text-muted">
        <span className="truncate">{card.assigned_agent_name ? <bdi>{card.assigned_agent_name}</bdi> : t("unassigned")}</span>
        {card.stage_changed_at && (
          <time dateTime={card.stage_changed_at} className="shrink-0">
            {t("since", { when: formatRelative(card.stage_changed_at, { locale, now }) })}
          </time>
        )}
      </div>
    </article>
  );
}
