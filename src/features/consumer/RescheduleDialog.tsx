"use client";

/**
 * Move the viewing to another free time of the same listing. Times are the property's wall clock
 * (`local_start`, `timezone`), a week at a time, up to MAX_WEEKS ahead. A one-page link session can't
 * read free times (`viewing-slots/` is outside its scope): the visitor is asked to sign in. A listing that is no
 * longer open for bookings (sold, withdrawn, expired: `viewing-slots/` answers 404) gets its own message and a way
 * to the enquiry, not a retry that cannot help (UX-AUD-108).
 */
import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Dialog, DialogContent } from "@/components/ui/Dialog";
import { Skeleton } from "@/components/ui/Skeleton";
import { Alert } from "@/components/ui/Surface";
import { toApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { formatDate, formatDayLong, formatZoneName, type AppLocale } from "@/lib/format";
import { cn } from "@/lib/utils";
import { SLOT_DAYS, useRescheduleViewing, useSlots, type Viewing } from "./api";

export const MAX_WEEKS = 8;

/** YYYY-MM-DD of `date` on the property's calendar. */
export function dayIn(zone: string, date: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: zone, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

type Props = { open: boolean; onOpenChange: (open: boolean) => void; viewing: Viewing; onMoved: (v: Viewing) => void };

export function RescheduleDialog({ open, onOpenChange, viewing, onMoved }: Props) {
  const t = useTranslations("consumer");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && <Picker viewing={viewing} t={t} onClose={() => onOpenChange(false)} onMoved={onMoved} />}
    </Dialog>
  );
}

function Picker({ viewing, t, onClose, onMoved }: { viewing: Viewing; t: ReturnType<typeof useTranslations>; onClose: () => void; onMoved: (v: Viewing) => void }) {
  const errorMessage = useErrorMessage();
  const locale = useLocale() as AppLocale;
  const pathname = usePathname();
  // Mounted when the dialog opens: the first day is today on the property's calendar.
  const [today] = useState(() => dayIn(viewing.timezone, new Date()));
  const [week, setWeek] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const from = addDays(today, week * SLOT_DAYS);
  const slots = useSlots(viewing.listing, from, true);
  const move = useRescheduleViewing(viewing.id);
  const scoped = slots.isError && toApiError(slots.error).code === "link_scope";
  const taken = move.isError && toApiError(move.error).code === "viewing.slot_taken";
  const gone = !viewing.listing || (slots.isError && toApiError(slots.error).kind === "not_found");

  const days = new Map<string, { id: string; time: string }[]>();
  for (const s of slots.data?.slots ?? []) {
    const [day, time] = s.local_start.split("T") as [string, string];
    if (!days.has(day)) days.set(day, []);
    days.get(day)!.push({ id: s.id, time });
  }
  const zone = slots.data?.timezone ?? viewing.timezone;

  return (
    <DialogContent
      title={t("move.title")}
      description={gone ? undefined : t("move.zone", { zone: formatZoneName(zone, locale) })}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            {t("move.close")}
          </Button>
          {!gone && <Button
            disabled={!picked}
            loading={move.isPending}
            onClick={() =>
              picked &&
              move.mutate(picked, {
                onSuccess: (v) => {
                  onMoved(v);
                  onClose();
                },
                onError: () => {
                  setPicked(null);
                  void slots.refetch();
                },
              })
            }
          >
            {t("move.confirm")}
          </Button>}
        </>
      }
    >
      <div className="space-y-4">
        {!gone && <div className="flex items-center justify-between gap-2">
          <Button variant="ghost" size="sm" disabled={week === 0} onClick={() => setWeek((w) => w - 1)} icon={<ChevronLeft aria-hidden className="size-4 rtl:rotate-180" />}>
            {t("move.earlier")}
          </Button>
          <p className="text-sm font-medium tabular-nums text-default" aria-live="polite">
            {formatDate(`${from}T12:00:00Z`, { locale, timeZone: "UTC" })} – {formatDate(`${addDays(from, SLOT_DAYS - 1)}T12:00:00Z`, { locale, timeZone: "UTC" })}
          </p>
          <Button variant="ghost" size="sm" disabled={week >= MAX_WEEKS - 1} onClick={() => setWeek((w) => w + 1)} icon={<ChevronRight aria-hidden className="size-4 rtl:rotate-180" />}>
            {t("move.later")}
          </Button>
        </div>}

        {move.isError && <Alert tone="danger" title={taken ? t("move.taken") : errorMessage(move.error)} />}

        {gone ? (
          <div className="space-y-3">
            <Alert tone="info" title={t("move.goneTitle")}>
              {viewing.thread ? t("move.goneBody") : t("move.goneBodyNoThread")}
            </Alert>
            {viewing.thread && (
              <Link href={`/threads/${encodeURIComponent(viewing.thread)}`} className={buttonClasses("primary")}>
                {t("move.goneMessage")}
              </Link>
            )}
          </div>
        ) : scoped ? (
          <div className="space-y-3">
            <Alert tone="info" title={t("move.signInTitle")}>
              {t("move.signInBody")}
            </Alert>
            <Link href={`/login?next=${encodeURIComponent(pathname)}`} className={buttonClasses("primary")}>
              {t("signIn")}
            </Link>
          </div>
        ) : slots.isError ? (
          <Alert tone="danger" title={errorMessage(slots.error)} action={<Button variant="secondary" size="sm" onClick={() => void slots.refetch()}>{t("retry")}</Button>} />
        ) : !slots.data ? (
          <div className="space-y-2">
            <Skeleton className="h-6 w-32" />
            <Skeleton className="h-9 w-full" />
            <Skeleton className="h-9 w-full" />
          </div>
        ) : days.size === 0 ? (
          <p className="text-sm text-muted">{t("move.none")}</p>
        ) : (
          <div className="space-y-4">
            {[...days.entries()].map(([day, list]) => (
              <fieldset key={day} className="space-y-2">
                <legend className="text-sm font-medium text-default">{formatDayLong(`${day}T12:00:00Z`, { locale, timeZone: "UTC" })}</legend>
                <div className="flex flex-wrap gap-2">
                  {list.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      aria-pressed={picked === s.id}
                      onClick={() => setPicked(s.id)}
                      className={cn(
                        "h-9 min-w-16 rounded-control border px-3 text-sm tabular-nums focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
                        picked === s.id ? "border-[var(--ds-brand-solid)] bg-brand-solid text-on-brand" : "border-default bg-surface text-default hover:bg-subtle",
                      )}
                    >
                      <span dir="ltr">{s.time}</span>
                    </button>
                  ))}
                </div>
              </fieldset>
            ))}
          </div>
        )}
      </div>
    </DialogContent>
  );
}
