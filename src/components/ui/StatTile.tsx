"use client";

/**
 * StatTile — label, value (tabular figures), optional delta vs a comparison
 * period with an arrow and screen-reader text (FRONTEND_DESIGN_SYSTEM §6).
 * `goodWhen` says which direction is good (e.g. response time: "down"), so
 * colour follows meaning, not sign. Colour is never the only signal.
 */
import { ArrowDownRight, ArrowRight, ArrowUpRight } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Skeleton } from "./Skeleton";
import { useTranslations } from "next-intl";
import { useChangeCount } from "@/lib/motion";

export type StatDelta = {
  /** Change as a number (e.g. 12.5 for +12.5 %); 0 = no change. */
  value: number;
  /** Shown text, e.g. "12.5 %" or "3". Defaults to the absolute value. */
  display?: string;
  /** e.g. "vs last week". */
  comparison: string;
  goodWhen?: "up" | "down";
};

export function StatTile({
  label,
  value,
  hint,
  delta,
  loading = false,
  className,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  delta?: StatDelta;
  loading?: boolean;
  className?: string;
}) {
  // UX-AUD-009: the value fades in once loaded; a number that later changes is highlighted for a moment.
  const changes = useChangeCount(typeof value === "string" || typeof value === "number" ? value : null, !loading);
  return (
    <div className={cn("rounded-card border border-default bg-surface p-4", className)} aria-busy={loading || undefined}>
      <p className="text-sm text-muted">{label}</p>
      {loading ? (
        <Skeleton className="mt-2 h-7 w-20" />
      ) : (
        <p className="mt-1 text-2xl font-semibold tabular-nums text-default animate-ds-content-in">
          <bdi key={changes} className={cn(changes > 0 && "-mx-1 rounded-badge px-1 animate-ds-flash")}>{value}</bdi>
        </p>
      )}
      {!loading && delta && <Delta {...delta} />}
      {!loading && hint && <p className="mt-1 text-xs text-subtle">{hint}</p>}
    </div>
  );
}

function Delta({ value, display, comparison, goodWhen = "up" }: StatDelta) {
  const t = useTranslations("ui.delta");
  const dir = value > 0 ? "up" : value < 0 ? "down" : "flat";
  const shown = display ?? String(Math.abs(value));
  const tone = dir === "flat" ? "text-muted" : dir === goodWhen ? "text-success-fg" : "text-danger-fg";
  const Icon = dir === "up" ? ArrowUpRight : dir === "down" ? ArrowDownRight : ArrowRight;
  const words = dir === "flat" ? t("flat") : t(dir, { value: shown });
  return (
    <p className={cn("mt-1 flex items-center gap-1 text-xs font-medium", tone)}>
      <Icon aria-hidden className="size-3.5 rtl:-scale-x-100" />
      <bdi aria-hidden>{dir === "flat" ? "0" : shown}</bdi>
      <span className="font-normal text-subtle" aria-hidden>{comparison}</span>
      <span className="sr-only">{`${words} ${comparison}`}</span>
    </p>
  );
}
