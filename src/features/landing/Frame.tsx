/**
 * Landing example frames (UX-LND-003). Pictures of the product are drawn with the design-system tokens,
 * look like the real workspace (its sidebar order and labels) and always carry the "Example" badge:
 * names and figures inside are samples (owner decision 2026-12-14).
 */
import { BarChart3, CalendarDays, Home, Inbox, KanbanSquare, Route, UserRound, type LucideIcon } from "lucide-react";
import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

/** The scene clock shared with globals.css (`--step`): each step starts 0.4 s after the one before. */
export const step = (n: number) => ({ "--step": n }) as CSSProperties;

export function ExampleBadge({ label, className }: { label: string; className?: string }) {
  return <span className={cn("rounded-badge bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted", className)}>{label}</span>;
}

export type FrameView = "home" | "inbox" | "lead" | "pipeline" | "calendar" | "routing" | "analytics";

/** The workspace sidebar, in the app's order; the highlighted item is the view being shown. */
const NAV: [FrameView, LucideIcon][] = [
  ["home", Home],
  ["inbox", Inbox],
  ["lead", UserRound],
  ["pipeline", KanbanSquare],
  ["calendar", CalendarDays],
  ["analytics", BarChart3],
  ["routing", Route],
];

/** A browser window around a workspace view: a slim icon sidebar (from `sm`) and the page itself. */
export function AppFrame({ view, title, label, children, className }: { view: FrameView; title: string; label: string; children: ReactNode; className?: string }) {
  return (
    <div className={cn("overflow-hidden rounded-dialog border border-default bg-surface shadow-e2", className)}>
      <div className="flex items-center gap-3 border-b border-default bg-subtle px-4 py-2.5">
        <span aria-hidden className="flex gap-1.5">
          <span className="size-2.5 rounded-full border border-default bg-muted" />
          <span className="size-2.5 rounded-full border border-default bg-muted" />
          <span className="size-2.5 rounded-full border border-default bg-muted" />
        </span>
        <p className="min-w-0 flex-1 truncate text-xs font-semibold text-muted">{title}</p>
        <ExampleBadge label={label} />
      </div>
      <div className="flex">
        <ul aria-hidden className="hidden w-12 shrink-0 flex-col items-center gap-1.5 border-e border-default bg-surface py-3 sm:flex">
          {NAV.map(([key, Icon]) => (
            <li key={key} className={cn("flex size-8 items-center justify-center rounded-control", key === view ? "bg-brand-subtle text-brand-fg" : "text-subtle")}>
              <Icon className="size-4" />
            </li>
          ))}
        </ul>
        <div className="min-w-0 flex-1 bg-canvas p-3 sm:p-4">{children}</div>
      </div>
    </div>
  );
}
