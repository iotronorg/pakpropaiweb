"use client";

/**
 * UX-AUD-113 Calendar week (SCR-ORG-040, FRONTEND_DESIGN_SYSTEM §9): seven days from Monday, every viewing
 * of the week in any status, soonest first in each day. From `xl` (1280 px) the days are seven columns (at 1024 px
 * with the sidebar open a column is ~85 px and names break); below, the
 * same days are stacked, so a phone gets "my week" as a list. A viewing is a button that opens the drawer.
 * Days are the viewer's calendar days (session time zone), as in the agenda.
 */
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { statusTone } from "@/components/ui/StatusBadge";
import { dayKey, formatDate, formatDayLong, formatTime, type AppLocale } from "@/lib/format";
import { cn } from "@/lib/utils";
import { needsOutcome, useWeekAppointments, type Appointment } from "./api";
import { statusLabel } from "./CalendarPage";
import { addDaysToDay, weekRange } from "./time";

/** Dot colour per status tone (StatusBadge's dots); the status is always written beside it. */
const DOT: Record<string, string> = {
  success: "bg-success-solid",
  warning: "bg-warning-solid",
  danger: "bg-danger-solid",
  info: "bg-info-solid",
  neutral: "bg-neutral-solid",
};
const CLOSED = ["cancelled", "no_show"];

export function WeekView({
  orgId,
  monday,
  thisMonday,
  agent,
  timeZone,
  showAgent,
  onWeek,
  onOpen,
}: {
  orgId: string;
  monday: string;
  thisMonday: string;
  agent: string | null;
  timeZone?: string;
  showAgent: boolean;
  onWeek: (monday: string | null) => void;
  onOpen: (id: string) => void;
}) {
  const t = useTranslations("calendar");
  const locale = useLocale() as AppLocale;
  const range = useMemo(() => weekRange(monday, timeZone), [monday, timeZone]);
  const week = useWeekAppointments(orgId, range.start, range.end, agent);
  const byDay = useMemo(() => {
    const out = new Map<string, Appointment[]>(range.days.map((d) => [d, []]));
    for (const a of week.data ?? []) out.get(dayKey(a.scheduled_at, timeZone))?.push(a);
    return out;
  }, [week.data, range.days, timeZone]);
  const today = dayKey(new Date(), timeZone);
  const now = new Date();
  const total = week.data?.length ?? 0;
  // Noon UTC of a calendar day names that day in any zone.
  const noon = (day: string) => `${day}T12:00:00Z`;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium tabular-nums text-default" aria-live="polite">
          {t("week.range", { from: formatDate(noon(monday), { locale, timeZone: "UTC" }), to: formatDate(noon(addDaysToDay(monday, 6)), { locale, timeZone: "UTC" }) })}
          {week.data && !week.isPlaceholderData && <span className="font-normal text-muted"> · {t("week.count", { count: total })}</span>}
        </p>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" onClick={() => onWeek(addDaysToDay(monday, -7))} icon={<ChevronLeft aria-hidden className="size-4 rtl:rotate-180" />}>
            {t("week.previous")}
          </Button>
          <Button variant="secondary" size="sm" disabled={monday === thisMonday} onClick={() => onWeek(null)}>
            {t("week.this")}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => onWeek(addDaysToDay(monday, 7))}>
            {t("week.next")}
            <ChevronRight aria-hidden className="size-4 rtl:rotate-180" />
          </Button>
        </div>
      </div>

      {week.isError && !week.data ? (
        <ErrorState error={week.error} onRetry={() => void week.refetch()} />
      ) : (
        <div className={cn("grid gap-3 xl:grid-cols-7 xl:gap-2", week.isPlaceholderData && "opacity-70 transition-opacity")} aria-busy={week.isFetching || undefined}>
          {range.days.map((day) => {
            const items = byDay.get(day) ?? [];
            const isToday = day === today;
            const id = `week-day-${day}`;
            return (
              <section
                key={day}
                aria-labelledby={id}
                className={cn("min-w-0 rounded-card border bg-surface p-2", isToday ? "border-[var(--ds-brand-solid)]" : "border-default")}
              >
                <h2 id={id} className={cn("mb-2 px-1 text-sm font-semibold", isToday ? "text-brand-fg" : "text-default")}>
                  <span className="xl:hidden">{formatDayLong(noon(day), { locale, timeZone: "UTC" })}</span>
                  <span className="hidden xl:inline">
                    {new Intl.DateTimeFormat(locale === "en" ? "en-GB" : locale, { weekday: "short", day: "numeric", timeZone: "UTC" }).format(new Date(noon(day)))}
                  </span>
                  {isToday && <span className="font-normal text-muted"> · {t("today")}</span>}
                </h2>
                {!week.data ? (
                  <Skeleton className="h-14 w-full" />
                ) : items.length === 0 ? (
                  <p className="px-1 pb-1 text-xs text-subtle">{t("week.free")}</p>
                ) : (
                  <ul className="space-y-1.5">
                    {items.map((a) => (
                      <li key={a.id}>
                        <WeekItem a={a} timeZone={timeZone} showAgent={showAgent} late={needsOutcome(a, now)} onOpen={onOpen} />
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            );
          })}
        </div>
      )}
      {week.data && total === 0 && !week.isPlaceholderData && <p className="text-sm text-muted">{t("week.empty")}</p>}
    </div>
  );
}

function WeekItem({ a, timeZone, showAgent, late, onOpen }: { a: Appointment; timeZone?: string; showAgent: boolean; late: boolean; onOpen: (id: string) => void }) {
  const t = useTranslations("calendar");
  const locale = useLocale() as AppLocale;
  const closed = CLOSED.includes(a.status);
  const tone = late ? "warning" : statusTone("appointment", a.status);
  return (
    <button
      type="button"
      onClick={() => onOpen(a.id)}
      className={cn(
        "block w-full rounded-control border border-default px-2 py-1.5 text-start text-sm hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
        closed && "opacity-70",
      )}
    >
      <time dateTime={a.scheduled_at} className="block font-semibold tabular-nums text-default">
        {formatTime(a.scheduled_at, { locale, timeZone })}
      </time>
      <span className={cn("line-clamp-2 block break-words font-medium text-default", closed && "line-through")}>
        {a.lead_name ? <bdi>{a.lead_name}</bdi> : t("unnamed")}
      </span>
      <span className="line-clamp-2 block break-words text-xs text-muted">{a.property_title ? <bdi>{a.property_title}</bdi> : t("noListing")}</span>
      {/* Own line: in a narrow column a " · name" suffix wrapped with the dot first, worst in right-to-left. */}
      {showAgent && a.agent_name && (
        <span className="block break-words text-xs text-muted">
          {t.rich("with", { agent: a.agent_name, name: (chunks) => <bdi>{chunks}</bdi> })}
        </span>
      )}
      <span className="mt-1 flex items-center gap-1.5 text-xs text-muted">
        <span aria-hidden className={cn("size-2 shrink-0 rounded-full", DOT[tone] ?? DOT.neutral)} />
        {late ? t("needsOutcome") : statusLabel(t, a.status)}
      </span>
    </button>
  );
}
