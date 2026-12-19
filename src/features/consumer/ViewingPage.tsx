"use client";

/**
 * SCR-PUB-012 the visitor's viewing: when (the property's time, and the visitor's own if it differs),
 * where, who, status; add to calendar, move to another free time, cancel. Feedback once it is over.
 * Never the agent's contact details or notes (the backend doesn't send them).
 */
import { CalendarPlus, CalendarClock, Clock, ExternalLink, MapPin, User, Users, Video, XCircle } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { StatusBadge, type Tone } from "@/components/ui/StatusBadge";
import { Alert, Card } from "@/components/ui/Surface";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { formatDateTime, formatNumber, type AppLocale } from "@/lib/format";
import { canGiveFeedback, downloadInvite, isOpen, useCancelViewing, type Viewing } from "./api";
import { ConsumerFrame } from "./ConsumerFrame";
import { RescheduleDialog } from "./RescheduleDialog";

export const TONE: Record<string, Tone> = {
  scheduled: "info",
  confirmed: "success",
  rescheduled: "info",
  completed: "neutral",
  cancelled: "danger",
  no_show: "warning",
};

/** Only web links open from the page. */
function safeUrl(url: string): string | null {
  try {
    const u = new URL(url);
    return u.protocol === "https:" || u.protocol === "http:" ? u.toString() : null;
  } catch {
    return null;
  }
}

function browserZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
}

export function ViewingPage({ viewing: v, at }: { viewing: Viewing; at: number }) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("consumer");
  const locale = useLocale() as AppLocale;
  const cancel = useCancelViewing(v.id);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [moving, setMoving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [inviteError, setInviteError] = useState<string | null>(null);
  const [savingInvite, setSavingInvite] = useState(false);

  const open = isOpen(v, at);
  const feedback = canGiveFeedback(v, at);
  const title = v.title || t("viewing.untitled");
  const when = formatDateTime(v.scheduled_at, { locale, timeZone: v.timezone, withZone: true, weekday: true });
  const zone = browserZone();
  const yours = zone && zone !== v.timezone ? formatDateTime(v.scheduled_at, { locale, timeZone: zone, withZone: true, weekday: true }) : null;
  const meeting = v.meeting_url ? safeUrl(v.meeting_url) : null;
  const people = Array.isArray(v.participants) ? (v.participants as unknown[]).filter((p): p is string => typeof p === "string" && !!p) : [];
  const status = t.has(`viewing.status.${v.status}`) ? t(`viewing.status.${v.status}`) : v.status;

  return (
    <ConsumerFrame>
      <header className="space-y-2">
        <p className="text-sm text-muted">{t("viewing.eyebrow")}</p>
        <h1 className="text-2xl font-semibold text-default">
          <bdi>{title}</bdi>
        </h1>
        <StatusBadge tone={TONE[v.status] ?? "neutral"} label={status} />
      </header>

      {notice && (
        <div role="status">
          <Alert tone="success" title={notice} />
        </div>
      )}
      {v.status === "cancelled" && <Alert tone="info" title={t("viewing.cancelledNote")} />}

      <Card className="space-y-4 p-4">
        <dl className="space-y-3 text-sm">
          <Row icon={<CalendarClock aria-hidden className="size-4" />} label={t("viewing.when")}>
            <span className="font-medium text-default">{when}</span>
            {yours && <span className="block text-muted">{t("viewing.yourTime", { time: yours })}</span>}
          </Row>
          <Row icon={<Clock aria-hidden className="size-4" />} label={t("viewing.duration")}>
            {t("viewing.minutes", { n: formatNumber(v.duration_minutes, { locale }) })}
          </Row>
          {v.location && (
            <Row icon={<MapPin aria-hidden className="size-4" />} label={t("viewing.where")}>
              <bdi>{v.location}</bdi>
            </Row>
          )}
          {meeting && (
            <Row icon={<Video aria-hidden className="size-4" />} label={t("viewing.online")}>
              <a href={meeting} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-[var(--ds-brand-fg)] underline">
                {t("viewing.joinOnline")}
                <ExternalLink aria-hidden className="size-3.5" />
              </a>
            </Row>
          )}
          {v.agent_name && (
            <Row icon={<User aria-hidden className="size-4" />} label={t("viewing.agent")}>
              <bdi>{v.agent_name}</bdi>
            </Row>
          )}
          {people.length > 0 && (
            <Row icon={<Users aria-hidden className="size-4" />} label={t("viewing.withYou")}>
              <bdi>{people.join(", ")}</bdi>
            </Row>
          )}
        </dl>
        {v.listing && (
          <Link href={`/listings/${encodeURIComponent(v.listing)}`} className="inline-block text-sm text-[var(--ds-brand-fg)] underline">
            {t("viewing.seeListing")}
          </Link>
        )}
      </Card>

      {open && (
        <section aria-label={t("viewing.actions")} className="flex flex-wrap gap-2">
          <Button
            variant="secondary"
            loading={savingInvite}
            icon={<CalendarPlus aria-hidden className="size-4" />}
            onClick={async () => {
              setInviteError(null);
              setSavingInvite(true);
              try {
                await downloadInvite(v.id);
              } catch (e) {
                setInviteError(errorMessage(e));
              } finally {
                setSavingInvite(false);
              }
            }}
          >
            {t("viewing.addToCalendar")}
          </Button>
          <Button variant="secondary" icon={<CalendarClock aria-hidden className="size-4" />} onClick={() => setMoving(true)} disabled={!v.listing}>
            {t("viewing.reschedule")}
          </Button>
          <Button variant="secondary" icon={<XCircle aria-hidden className="size-4" />} onClick={() => setConfirmCancel(true)}>
            {t("viewing.cancel")}
          </Button>
        </section>
      )}
      {inviteError && <Alert tone="danger" title={inviteError} />}

      {feedback && (
        <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
          <p className="text-sm text-default">{t("viewing.feedbackAsk")}</p>
          <Link href={`/viewings/${encodeURIComponent(v.id)}/feedback`} className={buttonClasses("primary")}>
            {t("viewing.feedbackAction")}
          </Link>
        </Card>
      )}

      <ConfirmDialog
        open={confirmCancel}
        onOpenChange={setConfirmCancel}
        title={t("viewing.cancelTitle")}
        description={t("viewing.cancelBody", { title, when })}
        confirmLabel={t("viewing.cancelConfirm")}
        cancelLabel={t("viewing.keep")}
        destructive
        onConfirm={async () => {
          await cancel.mutateAsync();
          setNotice(t("viewing.cancelled"));
        }}
      />
      {v.listing && (
        <RescheduleDialog
          open={moving}
          onOpenChange={setMoving}
          viewing={v}
          onMoved={(next) => setNotice(t("viewing.moved", { when: formatDateTime(next.scheduled_at, { locale, timeZone: next.timezone, withZone: true, weekday: true }) }))}
        />
      )}
    </ConsumerFrame>
  );
}

function Row({ icon, label, children }: { icon: React.ReactNode; label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[1rem_minmax(0,1fr)] gap-x-3">
      <dt className="contents text-muted">
        <span className="mt-0.5 text-muted">{icon}</span>
        <span className="text-muted">{label}</span>
      </dt>
      <dd className="col-start-2 text-default">{children}</dd>
    </div>
  );
}
