"use client";

/**
 * SCR-ORG-041 Viewing hours (FE-CAL-002) — when clients can book viewings
 * with this agent (WhatsApp slot booking reads these hours).
 *
 * Weekly hours per day (several ranges), one slot length, and dated
 * exceptions (off all day / off part of the day / extra hours). Everything is
 * saved at once (PUT replaces); booked viewings are not changed. Times are in
 * the agent's zone.
 *
 * Not here: the slot preview per listing (`viewing-slots/?listing=`) — it
 * needs a listing picker; the calendar's new-viewing flow covers booking.
 */
import { ArrowLeft, CalendarOff, Clock, Copy, Lock, Plus, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Switch } from "@/components/ui/Choice";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { Alert, Card, IconButton } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { toApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { dayKey, formatNumber, formatZoneName, type AppLocale } from "@/lib/format";
import { useCan } from "@/lib/permissions/react";
import { useSession } from "@/lib/session/use-session";
import { useJustDone } from "@/lib/motion";
import { cn } from "@/lib/utils";
import { useAvailability, useSaveAvailability } from "./api";
import {
  fromApi,
  newId,
  SLOT_CHOICES,
  toApi,
  validate,
  WEEKDAYS,
  weeklyMinutes,
  type DayOff,
  type ExceptionKind,
  type Hours,
  type Problem,
} from "./model";

const INTL: Record<AppLocale, string> = { en: "en-GB", ur: "ur-PK", ar: "ar-AE" };
/** 0 = Monday (2024-01-01 was a Monday). */
const weekdayName = (day: number, locale: AppLocale) =>
  new Intl.DateTimeFormat(INTL[locale], { weekday: "long", timeZone: "UTC" }).format(new Date(Date.UTC(2024, 0, 1 + day)));

export function AvailabilityPage({ orgId }: { orgId: string }) {
  const t = useTranslations("availability");
  const allowed = useCan("availability.manage_own");
  const query = useAvailability(allowed);
  // The save lives here: the editor is rebuilt when the hours reload after it, and the check must outlast that.
  const save = useSaveAvailability();
  const justDone = useJustDone(save.isSuccess);

  if (!allowed) {
    // The page keeps its heading so the no-access state is announced as part of this page (FE-QA-003).
    return (
      <div className="mx-auto max-w-5xl space-y-4 p-4 md:p-6">
        <h1 className="text-2xl font-semibold text-default">{t("title")}</h1>
        <EmptyState icon={<Lock />} title={t("noAccess.title")} description={t("noAccess.body")} />
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4 md:p-6">
      <Link href={`/w/${orgId}/calendar`} className="inline-flex min-h-6 items-center gap-1 text-sm text-muted hover:text-default">
        <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
        {t("back")}
      </Link>
      <header>
        <h1 className="text-2xl font-semibold text-default">{t("title")}</h1>
        <p className="mt-1 text-sm text-muted">{t("subtitle")}</p>
      </header>
      {query.isPending ? (
        <Card className="p-4">
          <SkeletonRows rows={7} />
        </Card>
      ) : query.error ? (
        toApiError(query.error).kind === "forbidden" ? (
          <EmptyState icon={<Lock />} title={t("noProfile.title")} description={t("noProfile.body")} />
        ) : (
          <ErrorState error={query.error} onRetry={() => query.refetch()} />
        )
      ) : (
        // Keyed by the saved data's time so a save (or refetch) starts a clean editor.
        <Editor key={query.dataUpdatedAt} initial={fromApi(query.data)} save={save} justDone={justDone} />
      )}
    </div>
  );
}

function Editor({ initial, save, justDone }: { initial: Hours; save: ReturnType<typeof useSaveAvailability>; justDone: boolean }) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("availability");
  const locale = useLocale() as AppLocale;
  const toast = useToast();
  const { data: session } = useSession();
  const zone = initial.timeZone ?? session?.timeZone ?? null;
  const [hours, setHours] = useState<Hours>(initial);
  const [shown, setShown] = useState<Problem[] | null>(null);
  const [serverError, setServerError] = useState<string | null>(null);

  const today = dayKey(new Date(), zone ?? undefined);
  const dirty = useMemo(() => JSON.stringify(toApi(hours)) !== JSON.stringify(toApi(initial)), [hours, initial]);
  // Re-check live once the user has tried to save.
  const problems = shown ? validate(hours, today) : [];

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const setDay = (day: number, f: (spans: Hours["days"][number]) => Hours["days"][number]) =>
    setHours((h) => ({ ...h, days: h.days.map((s, i) => (i === day ? f(s) : s)) }));
  const setException = (id: string, patch: Partial<DayOff>) =>
    setHours((h) => ({ ...h, exceptions: h.exceptions.map((x) => (x.id === id ? { ...x, ...patch } : x)) }));

  function submit() {
    const found = validate(hours, today);
    setShown(found);
    setServerError(null);
    if (found.length > 0) return;
    save.mutate(toApi({ ...hours, timeZone: initial.timeZone }), {
      onSuccess: () => toast({ tone: "success", title: t("saved") }),
      onError: (e) => setServerError(errorMessage(e)),
    });
  }

  const spanProblem = (id: string) => problems.find((p) => p.where === "span" && p.id === id)?.code;
  const dayProblem = (day: number) => problems.some((p) => p.where === "day" && p.day === day);
  const exceptionProblem = (id: string) => problems.find((p) => p.where === "exception" && p.id === id)?.code;
  const minutes = weeklyMinutes(hours);

  return (
    <>
      {zone && (
        <p className="flex items-center gap-1.5 text-sm text-muted">
          <Clock aria-hidden className="size-4" />
          {t("zone", { zone: formatZoneName(zone, locale) })}
        </p>
      )}
      {problems.some((p) => p.where === "all") && <Alert tone="danger" title={t("errors.tooMany")} />}
      {serverError && <Alert tone="danger" title={t("errors.server")}>{serverError}</Alert>}

      <Card className="p-4 md:p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-default">{t("weekly.title")}</h2>
            <p className="mt-0.5 text-sm text-muted">{t("weekly.body")}</p>
          </div>
          <label className="flex items-center gap-2 text-sm text-default">
            {t("weekly.slot")}
            <Select
              className="w-32"
              aria-label={t("weekly.slot")}
              value={String(hours.slotMinutes)}
              onValueChange={(v) => setHours((h) => ({ ...h, slotMinutes: Number(v) }))}
              options={SLOT_CHOICES.map((m) => ({ value: String(m), label: t("minutes", { count: m }) }))}
            />
          </label>
        </div>

        <ul className="mt-4 divide-y divide-default">
          {WEEKDAYS.map((day) => {
            const spans = hours.days[day] ?? [];
            const name = weekdayName(day, locale);
            const on = spans.length > 0;
            return (
              <li key={day} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-start">
                <div className="flex w-44 shrink-0 items-center gap-3 pt-1.5">
                  <Switch
                    label={name}
                    checked={on}
                    onCheckedChange={(next) => setDay(day, () => (next ? [{ id: newId(), start: "10:00", end: "18:00" }] : []))}
                  />
                </div>
                <div className="min-w-0 flex-1 space-y-2">
                  {!on && <p className="pt-1.5 text-sm text-muted">{t("weekly.closed")}</p>}
                  {spans.map((s, i) => {
                    const problem = spanProblem(s.id);
                    return (
                      <div key={s.id}>
                        <div className="flex flex-wrap items-center gap-2">
                          <Input
                            type="time"
                            className="w-32"
                            value={s.start}
                            invalid={Boolean(problem) || dayProblem(day)}
                            aria-label={t("weekly.from", { day: name, n: i + 1 })}
                            onChange={(e) => setDay(day, (all) => all.map((x) => (x.id === s.id ? { ...x, start: e.target.value } : x)))}
                          />
                          <span aria-hidden className="text-muted">–</span>
                          <Input
                            type="time"
                            className="w-32"
                            value={s.end}
                            invalid={Boolean(problem) || dayProblem(day)}
                            aria-label={t("weekly.to", { day: name, n: i + 1 })}
                            onChange={(e) => setDay(day, (all) => all.map((x) => (x.id === s.id ? { ...x, end: e.target.value } : x)))}
                          />
                          <IconButton
                            aria-label={t("weekly.remove", { day: name, n: i + 1 })}
                            onClick={() => setDay(day, (all) => all.filter((x) => x.id !== s.id))}
                          >
                            <Trash2 aria-hidden className="size-4" />
                          </IconButton>
                        </div>
                        {problem && <p className="mt-1 text-sm text-[var(--ds-danger-fg)]">{t(`errors.span.${problem}`)}</p>}
                      </div>
                    );
                  })}
                  {dayProblem(day) && <p className="text-sm text-[var(--ds-danger-fg)]">{t("errors.overlap")}</p>}
                  {on && (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setDay(day, (all) => [...all, { id: newId(), start: all.at(-1)?.end ?? "10:00", end: "20:00" }])}
                      >
                        <Plus aria-hidden className="size-4" />
                        {t("weekly.add")}
                      </Button>
                      {day === 0 && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            setHours((h) => ({
                              ...h,
                              days: h.days.map((s, i) => (i >= 1 && i <= 4 ? h.days[0]!.map((x) => ({ ...x, id: newId() })) : s)),
                            }))
                          }
                        >
                          <Copy aria-hidden className="size-4" />
                          {t("weekly.copy")}
                        </Button>
                      )}
                    </div>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </Card>

      <Card className="p-4 md:p-5">
        <h2 className="text-base font-semibold text-default">{t("dates.title")}</h2>
        <p className="mt-0.5 text-sm text-muted">{t("dates.body")}</p>
        {hours.exceptions.length === 0 ? (
          <p className="mt-4 flex items-center gap-2 text-sm text-muted">
            <CalendarOff aria-hidden className="size-4" />
            {t("dates.none")}
          </p>
        ) : (
          <ul className="mt-4 divide-y divide-default">
            {hours.exceptions.map((x, i) => {
              const problem = exceptionProblem(x.id);
              return (
                <li key={x.id} className="py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Input
                      type="date"
                      className="w-44"
                      value={x.date}
                      min={today}
                      invalid={problem === "date" || problem === "past" || problem === "duplicate"}
                      aria-label={t("dates.date", { n: i + 1 })}
                      onChange={(e) => setException(x.id, { date: e.target.value })}
                    />
                    <Select
                      className="w-52"
                      aria-label={t("dates.kind", { n: i + 1 })}
                      value={x.kind}
                      onValueChange={(v) => setException(x.id, { kind: v as ExceptionKind })}
                      options={(["off", "offPart", "extra"] as const).map((k) => ({ value: k, label: t(`dates.kinds.${k}`) }))}
                    />
                    {x.kind !== "off" && (
                      <>
                        <Input
                          type="time"
                          className="w-32"
                          value={x.start}
                          invalid={problem === "order"}
                          aria-label={t("dates.from", { n: i + 1 })}
                          onChange={(e) => setException(x.id, { start: e.target.value })}
                        />
                        <span aria-hidden className="text-muted">–</span>
                        <Input
                          type="time"
                          className="w-32"
                          value={x.end}
                          invalid={problem === "order"}
                          aria-label={t("dates.to", { n: i + 1 })}
                          onChange={(e) => setException(x.id, { end: e.target.value })}
                        />
                      </>
                    )}
                    <IconButton
                      aria-label={t("dates.remove", { n: i + 1 })}
                      onClick={() => setHours((h) => ({ ...h, exceptions: h.exceptions.filter((e) => e.id !== x.id) }))}
                    >
                      <Trash2 aria-hidden className="size-4" />
                    </IconButton>
                  </div>
                  {problem && <p className="mt-1 text-sm text-[var(--ds-danger-fg)]">{t(`errors.date.${problem}`)}</p>}
                </li>
              );
            })}
          </ul>
        )}
        <Button
          size="sm"
          variant="secondary"
          className="mt-3"
          onClick={() =>
            setHours((h) => ({ ...h, exceptions: [...h.exceptions, { id: newId(), date: today, kind: "off", start: "10:00", end: "13:00" }] }))
          }
        >
          <Plus aria-hidden className="size-4" />
          {t("dates.add")}
        </Button>
      </Card>

      {/* Save bar stays in reach on long pages and above the mobile bottom bar. */}
      <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 -mx-4 border-t border-default bg-surface px-4 py-3 md:bottom-0 md:mx-0 md:rounded-card md:border">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className={cn("text-sm", dirty ? "font-medium text-default" : "text-muted")} aria-live="polite">
            {dirty ? t("unsaved") : t("summary", { hours: formatNumber(minutes / 60, { locale, maximumFractionDigits: 1 }) })}
          </p>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              disabled={!dirty || save.isPending}
              onClick={() => {
                setHours(initial);
                setShown(null);
                setServerError(null);
              }}
            >
              {t("discard")}
            </Button>
            <Button onClick={submit} loading={save.isPending} disabled={!dirty} justDone={justDone}>
              {t("save")}
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}
