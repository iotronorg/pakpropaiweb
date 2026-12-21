"use client";

/**
 * SCR-ORG-042 Appointment detail (drawer) — FE-CAL-001.
 *
 * Who, what, when (in the property's time zone, with the viewer's own time
 * when it differs), where; status actions for the agent; feedback after the
 * viewing. Staff on the organization calendar read only (matrix §4.1:
 * `calendar.manage_own` is the agent's).
 */
import { ExternalLink, Phone, Star } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { ErrorState } from "@/components/ui/ErrorState";
import { Input, Textarea } from "@/components/ui/Input";
import { RadioGroup } from "@/components/ui/Choice";
import { Sheet, SheetContent } from "@/components/ui/Sheet";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { StatusBadge, statusTone } from "@/components/ui/StatusBadge";
import { Alert } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { toApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { formatDayLong, formatPhone, formatTime, formatZoneName, type AppLocale } from "@/lib/format";
import { useCapabilities } from "@/lib/permissions/react";
import {
  endsAt,
  isActive,
  needsOutcome,
  useAppointment,
  useAppointmentAction,
  useFeedback,
  useSaveFeedback,
  type Appointment,
  type AppointmentAction,
  type Feedback,
} from "./api";
import { statusLabel } from "./CalendarPage";
import { isoToWall, wallToIso } from "./time";

export function AppointmentDrawer({
  orgId,
  id,
  initial,
  timeZone,
  canManage,
  onClose,
}: {
  orgId: string;
  id: string | null;
  initial?: Appointment;
  timeZone?: string;
  canManage: boolean;
  onClose: () => void;
}) {
  const t = useTranslations("calendar.drawer");
  const query = useAppointment(orgId, id, initial);
  const a = query.data;
  return (
    <Sheet open={Boolean(id)} onOpenChange={(open) => !open && onClose()}>
      {id && (
        <SheetContent title={a?.lead_name ?? t("title")} width="md">
          {a ? (
            // Keyed so the reschedule/feedback forms start fresh for each appointment.
            <Details key={a.id} orgId={orgId} a={a} timeZone={timeZone} canManage={canManage} />
          ) : query.error ? (
            <ErrorState error={query.error} title={toApiError(query.error).kind === "not_found" ? t("notFound") : undefined} />
          ) : (
            <SkeletonRows rows={6} />
          )}
        </SheetContent>
      )}
    </Sheet>
  );
}

function Details({ orgId, a, timeZone, canManage }: { orgId: string; a: Appointment; timeZone?: string; canManage: boolean }) {
  const t = useTranslations("calendar.drawer");
  const tc = useTranslations("calendar");
  const locale = useLocale() as AppLocale;
  const caps = useCapabilities();
  const canOpenListing = caps.has("listings.view_org") || caps.has("listings.manage_own");
  const zone = a.timezone || timeZone;
  const end = endsAt(a);
  const otherZone = Boolean(a.timezone && timeZone && a.timezone !== timeZone) && formatTime(a.scheduled_at, { timeZone: a.timezone }) !== formatTime(a.scheduled_at, { timeZone });
  const finished = end < new Date() && (isActive(a) || a.status === "completed");

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2">
        <StatusBadge tone={statusTone("appointment", a.status)} label={statusLabel(tc, a.status)} />
        {needsOutcome(a) && <StatusBadge tone="warning" variant="solid" label={tc("needsOutcome")} />}
      </div>

      <dl className="grid grid-cols-[minmax(0,7rem)_1fr] gap-x-4 gap-y-3">
        <Row label={t("when")}>
          <p className="font-medium text-default">{formatDayLong(a.scheduled_at, { locale, timeZone: zone })}</p>
          <p>
            {/* Times and "GMT+5" read left to right in every locale. */}
            <bdi dir="ltr" className="whitespace-nowrap">
              {formatTime(a.scheduled_at, { locale, timeZone: zone })}–{formatTime(end, { locale, timeZone: zone, withZone: true })}
            </bdi>
            <span className="text-muted"> · {t("minutes", { count: a.duration_minutes })}</span>
          </p>
          {otherZone && (
            <p className="text-muted">{t("yourTime", { time: `\u2066${formatTime(a.scheduled_at, { locale, timeZone, withZone: true })}\u2069` })}</p>
          )}
        </Row>
        <Row label={t("client")}>
          <Link href={`/w/${orgId}/leads/${encodeURIComponent(a.lead)}`} className="font-medium text-brand-fg hover:underline">
            {a.lead_name ? <bdi>{a.lead_name}</bdi> : tc("unnamed")}
          </Link>
          {/* UX-AUD-110: the number sits on its own line under the name, as "number withheld" does; inline it ran into the name on a phone. */}
          {a.lead_phone ? (
            <a href={`tel:${a.lead_phone}`} className="mt-0.5 flex w-fit items-center gap-1 text-brand-fg hover:underline" dir="ltr">
              <Phone aria-hidden className="size-3.5" />
              {formatPhone(a.lead_phone)}
            </a>
          ) : (
            <p className="text-muted">{t("phoneWithheld")}</p>
          )}
        </Row>
        <Row label={t("listing")}>
          {a.property && a.property_title ? (
            canOpenListing ? (
              <Link href={`/w/${orgId}/listings/${encodeURIComponent(a.property)}`} className="text-brand-fg hover:underline">
                <bdi>{a.property_title}</bdi>
              </Link>
            ) : (
              <bdi>{a.property_title}</bdi>
            )
          ) : (
            <p className="text-muted">{tc("noListing")}</p>
          )}
        </Row>
        {a.agent_name && (
          <Row label={t("agent")}>
            <bdi>{a.agent_name}</bdi>
          </Row>
        )}
        {a.location && (
          <Row label={t("where")}>
            <p dir="auto" className="whitespace-pre-line">{a.location}</p>
          </Row>
        )}
        {a.meeting_url && (
          <Row label={t("online")}>
            <a href={a.meeting_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-brand-fg hover:underline">
              {t("joinLink")}
              <ExternalLink aria-hidden className="size-3.5" />
              <span className="sr-only">{t("newTab")}</span>
            </a>
          </Row>
        )}
        {a.participants?.length > 0 && (
          <Row label={t("participants")}>
            <ul>
              {a.participants.map((p, i) => (
                <li key={i}>
                  <bdi>{p}</bdi>
                </li>
              ))}
            </ul>
          </Row>
        )}
        {a.notes && (
          <Row label={t("notes")}>
            <p dir="auto" className="whitespace-pre-line">{a.notes}</p>
          </Row>
        )}
      </dl>

      {canManage && isActive(a) && <Actions orgId={orgId} a={a} zone={zone} />}
      {finished && <FeedbackSection orgId={orgId} a={a} canManage={canManage} />}
    </div>
  );
}

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <>
      <dt className="text-muted">{label}</dt>
      <dd className="min-w-0 text-default">{children}</dd>
    </>
  );
}

/* ── Status actions ──────────────────────────────────────────────────────── */

function Actions({ orgId, a, zone }: { orgId: string; a: Appointment; zone?: string }) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("calendar.actions");
  const toast = useToast();
  const action = useAppointmentAction(orgId, a.id);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [moving, setMoving] = useState(false);
  const started = new Date(a.scheduled_at) <= new Date();

  const run = (kind: AppointmentAction["kind"], done: string) => () =>
    action.mutate({ kind } as AppointmentAction, {
      onSuccess: () => toast({ tone: "success", title: done }),
      onError: (e) => toast({ tone: "error", title: t("failed"), description: errorMessage(e) }),
    });

  return (
    <section aria-labelledby="appt-actions" className="space-y-3 border-t border-default pt-4">
      <h3 id="appt-actions" className="text-sm font-semibold text-default">
        {t("title")}
      </h3>
      <div className="flex flex-wrap gap-2">
        {(a.status === "scheduled" || a.status === "rescheduled") && !started && (
          <Button size="sm" onClick={run("confirm", t("confirmed"))} disabled={action.isPending}>
            {t("confirm")}
          </Button>
        )}
        {started && (
          <>
            <Button size="sm" onClick={run("complete", t("completedDone"))} disabled={action.isPending}>
              {t("complete")}
            </Button>
            <Button size="sm" variant="secondary" onClick={run("no-show", t("noShowDone"))} disabled={action.isPending}>
              {t("noShow")}
            </Button>
          </>
        )}
        <Button size="sm" variant="secondary" onClick={() => setMoving((m) => !m)} aria-expanded={moving} disabled={action.isPending}>
          {t("reschedule")}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setConfirmCancel(true)} disabled={action.isPending}>
          {t("cancel")}
        </Button>
      </div>
      {moving && <RescheduleForm a={a} zone={zone} action={action} onDone={() => setMoving(false)} />}
      <ConfirmDialog
        open={confirmCancel}
        onOpenChange={setConfirmCancel}
        title={t("cancelTitle")}
        description={t("cancelBody", { name: a.lead_name ?? t("theClient") })}
        confirmLabel={t("cancelConfirm")}
        cancelLabel={t("keep")}
        destructive
        onConfirm={() => action.mutateAsync({ kind: "cancel" }).then(() => toast({ tone: "success", title: t("cancelled") }))}
      />
    </section>
  );
}

function RescheduleForm({
  a,
  zone,
  action,
  onDone,
}: {
  a: Appointment;
  zone?: string;
  action: ReturnType<typeof useAppointmentAction>;
  onDone: () => void;
}) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("calendar.actions");
  const locale = useLocale() as AppLocale;
  const toast = useToast();
  const [wall, setWall] = useState(() => isoToWall(new Date(Math.max(Date.now() + 3_600_000, new Date(a.scheduled_at).getTime())), zone));
  const [error, setError] = useState<string | null>(null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const iso = wallToIso(wall, zone);
    if (!iso) return setError(t("pickTime"));
    if (new Date(iso) <= new Date()) return setError(t("future"));
    setError(null);
    action.mutate(
      { kind: "reschedule", scheduled_at: iso },
      {
        onSuccess: () => {
          toast({ tone: "success", title: t("moved") });
          onDone();
        },
        onError: (err) => setError(errorMessage(err)),
      },
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-3 rounded-card border border-default bg-subtle p-3">
      <Field label={t("newTime")} helper={zone ? t("zoneHelper", { zone: formatZoneName(zone, locale) }) : undefined} error={error ?? undefined} required>
        <Input type="datetime-local" value={wall} onChange={(e) => setWall(e.target.value)} invalid={Boolean(error)} />
      </Field>
      <div className="flex gap-2">
        <Button type="submit" size="sm" loading={action.isPending}>
          {t("move")}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={onDone}>
          {t("keep")}
        </Button>
      </div>
    </form>
  );
}

/* ── Feedback ────────────────────────────────────────────────────────────── */

function FeedbackSection({ orgId, a, canManage }: { orgId: string; a: Appointment; canManage: boolean }) {
  const t = useTranslations("calendar.feedback");
  const query = useFeedback(orgId, a.id, true);
  const items = query.data ?? [];
  const mine = items.find((f) => f.side === "agent");
  const client = items.find((f) => f.side === "user"); // the visitor's side
  const [editing, setEditing] = useState(false);

  return (
    <section aria-labelledby="appt-feedback" className="space-y-3 border-t border-default pt-4">
      <h3 id="appt-feedback" className="text-sm font-semibold text-default">
        {t("title")}
      </h3>
      {query.isPending ? (
        <SkeletonRows rows={2} />
      ) : query.error ? (
        <ErrorState error={query.error} onRetry={() => query.refetch()} />
      ) : (
        <>
          <FeedbackCard label={t("client")} f={client} empty={t("clientNone")} />
          {canManage && (editing || !mine) ? (
            <FeedbackForm orgId={orgId} id={a.id} current={mine} onDone={() => setEditing(false)} />
          ) : (
            <FeedbackCard
              label={t("agent")}
              f={mine}
              empty={t("agentNone")}
              action={canManage && mine ? <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>{t("edit")}</Button> : undefined}
            />
          )}
        </>
      )}
    </section>
  );
}

function FeedbackCard({ label, f, empty, action }: { label: string; f?: Feedback; empty: string; action?: ReactNode }) {
  const t = useTranslations("calendar.feedback");
  return (
    <div className="rounded-card border border-default p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs font-medium text-muted">{label}</p>
        {action}
      </div>
      {f ? (
        <div className="mt-1 space-y-1">
          <p className="flex items-center gap-1 font-medium text-default">
            <Star aria-hidden className="size-4 fill-current text-[var(--amber-500)]" />
            {t("rating", { rating: f.rating })}
            {f.interested != null && <span className="font-normal text-muted"> · {f.interested ? t("interested") : t("notInterested")}</span>}
          </p>
          {f.notes && <p dir="auto" className="whitespace-pre-line text-default">{f.notes}</p>}
        </div>
      ) : (
        <p className="mt-1 text-muted">{empty}</p>
      )}
    </div>
  );
}

function FeedbackForm({ orgId, id, current, onDone }: { orgId: string; id: string; current?: Feedback; onDone: () => void }) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("calendar.feedback");
  const toast = useToast();
  const save = useSaveFeedback(orgId, id);
  const [rating, setRating] = useState(current ? String(current.rating) : "");
  const [interested, setInterested] = useState(current?.interested == null ? "unknown" : current.interested ? "yes" : "no");
  const [notes, setNotes] = useState(current?.notes ?? "");
  const [error, setError] = useState<string | null>(null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!rating) return setError(t("ratingNeeded"));
    setError(null);
    save.mutate(
      { rating: Number(rating), interested: interested === "unknown" ? null : interested === "yes", notes: notes.trim() },
      {
        onSuccess: () => {
          toast({ tone: "success", title: t("saved") });
          onDone();
        },
        onError: (err) => setError(errorMessage(err)),
      },
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-3 rounded-card border border-default p-3">
      <p className="text-xs font-medium text-muted">{t("agent")}</p>
      <Field group label={t("ratingLabel")} required error={error === t("ratingNeeded") ? error : undefined}>
        <RadioGroup
          name="rating"
          orientation="horizontal"
          value={rating}
          onValueChange={setRating}
          options={[1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: String(n) }))}
        />
      </Field>
      <Field group label={t("interestedLabel")}>
        <RadioGroup
          name="interested"
          orientation="horizontal"
          value={interested}
          onValueChange={setInterested}
          options={[
            { value: "yes", label: t("yes") },
            { value: "no", label: t("no") },
            { value: "unknown", label: t("notSure") },
          ]}
        />
      </Field>
      <Field label={t("notesLabel")} helper={t("notesHelper")}>
        <Textarea rows={3} maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>
      {error && error !== t("ratingNeeded") && <Alert tone="danger" title={error} />}
      <div className="flex gap-2">
        <Button type="submit" size="sm" loading={save.isPending}>
          {t("save")}
        </Button>
        {current && (
          <Button type="button" size="sm" variant="ghost" onClick={onDone}>
            {t("cancel")}
          </Button>
        )}
      </div>
    </form>
  );
}
