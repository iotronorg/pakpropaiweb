"use client";

/**
 * SCR-ORG-040 Calendar (FE-CAL-001) — viewings as an agenda grouped by day.
 *
 * Views: Upcoming (soonest first), Past (newest first, optional status) and
 * Week (UX-AUD-113: seven days from Monday, `?week=YYYY-MM-DD`, `WeekView`).
 * Staff who see the whole organization can narrow every view to one agent
 * (`?agent=<id>`, FBG-008). The open appointment is in the URL (`?open=`),
 * so `/w/{org}/calendar/{id}` links land on it.
 *
 * Scope (FBG-002): staff on developer accounts see the organization's
 * viewings read-only; agents (and solo) see and manage their own.
 */
import { CalendarDays, CalendarPlus, Clock, History, Lock } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useMemo, useState } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Select } from "@/components/ui/Select";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { StatusBadge, statusTone } from "@/components/ui/StatusBadge";
import { Card } from "@/components/ui/Surface";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { useTeamAgents } from "@/features/tasks/api";
import { dayKey, formatDayLong, formatTime, type AppLocale } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useCan, useCapabilities } from "@/lib/permissions/react";
import { useSession } from "@/lib/session/use-session";
import {
  APPOINTMENT_STATUSES,
  endsAt,
  needsOutcome,
  useAgenda,
  type AgendaView,
  type Appointment,
  type PastFilter,
} from "./api";
import { AppointmentDrawer } from "./AppointmentDrawer";
import { NewAppointmentDialog } from "./NewAppointmentDialog";
import { mondayOf } from "./time";
import { WeekView } from "./WeekView";

const VIEWS: readonly AgendaView[] = ["upcoming", "past", "week"];
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const ANY = "__any";

export function useCalendarAllowed() {
  const caps = useCapabilities();
  return caps.has("calendar.view_all") || caps.has("calendar.view_own");
}

export function CalendarPage({ orgId }: { orgId: string }) {
  const allowed = useCalendarAllowed();
  const t = useTranslations("calendar");
  if (!allowed) {
    return (
      <div className="mx-auto max-w-5xl p-4 md:p-6">
        <EmptyState icon={<Lock />} title={t("noAccess.title")} description={t("noAccess.body")} headingLevel={1} />
      </div>
    );
  }
  return <CalendarScreen orgId={orgId} />;
}

function CalendarScreen({ orgId }: { orgId: string }) {
  const t = useTranslations("calendar");
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const { data: session } = useSession();
  const timeZone = session?.timeZone ?? undefined;
  const orgWide = useCan("calendar.view_all");
  const canManage = useCan("calendar.manage_own");
  const canSetHours = useCan("availability.manage_own");

  const view: AgendaView = (VIEWS as readonly string[]).includes(search.get("view") ?? "") ? (search.get("view") as AgendaView) : "upcoming";
  const rawStatus = search.get("status");
  const status: PastFilter = (APPOINTMENT_STATUSES as readonly string[]).includes(rawStatus ?? "") ? (rawStatus as PastFilter) : null;
  const openId = search.get("open");
  // UX-AUD-019: "Book a viewing" on a lead or chat links here with ?book=<leadId>.
  const bookLead = search.get("book");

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

  const agents = useTeamAgents(orgId, orgWide);
  const rawAgent = search.get("agent");
  const agent = orgWide && rawAgent && /^\d+$/.test(rawAgent) ? rawAgent : null;
  const thisMonday = mondayOf(dayKey(new Date(), timeZone));
  const rawWeek = search.get("week");
  const monday = rawWeek && DAY.test(rawWeek) ? mondayOf(rawWeek) : thisMonday;

  const agenda = useAgenda(orgId, view, status, agent);
  const rows = useMemo(() => agenda.data?.pages.flatMap((p) => p.items) ?? [], [agenda.data]);
  const opened = rows.find((a) => a.id === openId);
  const [creating, setCreating] = useState(false);
  const booking = creating || (canManage && bookLead != null);

  return (
    <div className={cn("mx-auto space-y-4 p-4 md:p-6", view === "week" ? "max-w-7xl" : "max-w-5xl")}>
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold text-default">{t("title")}</h1>
          <p className="mt-1 text-sm text-muted">{orgWide ? t("subtitleOrg") : t("subtitleOwn")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {canSetHours && (
            <Link href={`/w/${orgId}/availability`} className={buttonClasses("secondary")}>
              <Clock aria-hidden className="size-4" />
              {t("hours")}
            </Link>
          )}
          {canManage && (
            <Button onClick={() => setCreating(true)}>
              <CalendarPlus aria-hidden className="size-4" />
              {t("new.button")}
            </Button>
          )}
        </div>
      </header>

      <Tabs value={view} onValueChange={(v) => setParams({ view: v === "upcoming" ? null : v, status: null, week: null })}>
        <div className="flex flex-wrap items-end justify-between gap-3">
          <TabsList aria-label={t("viewsLabel")}>
            {VIEWS.map((v) => (
              <TabsTrigger key={v} value={v}>
                {t(`views.${v}`)}
              </TabsTrigger>
            ))}
          </TabsList>
          <div className="flex flex-wrap gap-2">
            {orgWide && agents.data && agents.data.length > 1 && (
              <Select
                aria-label={t("agentFilter")}
                className="w-48"
                value={agent ?? ANY}
                onValueChange={(v) => setParams({ agent: v === ANY ? null : v })}
                options={[{ value: ANY, label: t("anyAgent") }, ...agents.data.map((a) => ({ value: String(a.id), label: a.name }))]}
              />
            )}
            {view === "past" && (
              <Select
                aria-label={t("statusFilter")}
                className="w-48"
                value={status ?? ANY}
                onValueChange={(v) => setParams({ status: v === ANY ? null : v })}
                options={[{ value: ANY, label: t("anyStatus") }, ...APPOINTMENT_STATUSES.map((s) => ({ value: s, label: t(`status.${s}`) }))]}
              />
            )}
          </div>
        </div>

        <TabsContent value={view} className="mt-4">
          {view === "week" ? (
            <WeekView
              orgId={orgId}
              monday={monday}
              thisMonday={thisMonday}
              agent={agent}
              timeZone={timeZone}
              showAgent={orgWide && !agent}
              onWeek={(m) => setParams({ week: m })}
              onOpen={(id) => setParams({ open: id })}
            />
          ) : agenda.isPending ? (
            <Card className="p-4">
              <SkeletonRows rows={5} />
            </Card>
          ) : agenda.error ? (
            <ErrorState error={agenda.error} onRetry={() => agenda.refetch()} />
          ) : rows.length === 0 ? (
            <EmptyState
              icon={view === "upcoming" ? <CalendarDays /> : <History />}
              title={t(view === "upcoming" ? "empty.upcoming" : status ? "empty.pastFiltered" : "empty.past")}
              description={view === "upcoming" ? t(canManage ? "empty.upcomingBodyManage" : "empty.upcomingBody") : undefined}
            />
          ) : (
            <Agenda rows={rows} timeZone={timeZone} showAgent={orgWide && !agent} onOpen={(id) => setParams({ open: id })} />
          )}
          {view !== "week" && agenda.hasNextPage && (
            <div className="mt-4 flex justify-center">
              <Button variant="secondary" onClick={() => agenda.fetchNextPage()} loading={agenda.isFetchingNextPage}>
                {view === "upcoming" ? t("loadLater") : t("loadEarlier")}
              </Button>
            </div>
          )}
        </TabsContent>
      </Tabs>

      <AppointmentDrawer
        orgId={orgId}
        id={openId}
        initial={opened}
        timeZone={timeZone}
        canManage={canManage}
        onClose={() => setParams({ open: null })}
      />
      {canManage && (
        <NewAppointmentDialog
          orgId={orgId}
          open={booking}
          onOpenChange={(o) => {
            setCreating(o);
            if (!o && bookLead != null) setParams({ book: null });
          }}
          timeZone={timeZone}
          lead={bookLead || undefined}
          onCreated={(a) => setParams({ open: a.id, view: null, status: null, book: null })}
        />
      )}
    </div>
  );
}

function Agenda({
  rows,
  timeZone,
  showAgent,
  onOpen,
}: {
  rows: Appointment[];
  timeZone?: string;
  showAgent: boolean;
  onOpen: (id: string) => void;
}) {
  const t = useTranslations("calendar");
  const locale = useLocale() as AppLocale;
  const groups = useMemo(() => {
    const out: Array<{ day: string; items: Appointment[] }> = [];
    for (const a of rows) {
      const day = dayKey(a.scheduled_at, timeZone);
      const last = out[out.length - 1];
      if (last?.day === day) last.items.push(a);
      else out.push({ day, items: [a] });
    }
    return out;
  }, [rows, timeZone]);

  const now = new Date();
  const today = dayKey(now, timeZone);
  const tomorrow = dayKey(new Date(now.getTime() + 86_400_000), timeZone);
  const yesterday = dayKey(new Date(now.getTime() - 86_400_000), timeZone);

  return (
    <div className="space-y-6">
      {groups.map((g) => {
        const label = formatDayLong(g.items[0]!.scheduled_at, { locale, timeZone });
        const relative = g.day === today ? t("today") : g.day === tomorrow ? t("tomorrow") : g.day === yesterday ? t("yesterday") : null;
        return (
          <section key={g.day} aria-labelledby={`day-${g.day}`}>
            <h2 id={`day-${g.day}`} className="mb-2 text-sm font-semibold text-default">
              {relative ? (
                <>
                  {relative} <span className="font-normal text-muted">· {label}</span>
                </>
              ) : (
                label
              )}
            </h2>
            <Card>
              <ul className="divide-y divide-default">
                {g.items.map((a) => (
                  <li key={a.id}>
                    <AgendaRow a={a} timeZone={timeZone} showAgent={showAgent} onOpen={onOpen} now={now} />
                  </li>
                ))}
              </ul>
            </Card>
          </section>
        );
      })}
    </div>
  );
}

function AgendaRow({
  a,
  timeZone,
  showAgent,
  onOpen,
  now,
}: {
  a: Appointment;
  timeZone?: string;
  showAgent: boolean;
  onOpen: (id: string) => void;
  now: Date;
}) {
  const t = useTranslations("calendar");
  const locale = useLocale() as AppLocale;
  const late = needsOutcome(a, now);
  return (
    <button
      type="button"
      onClick={() => onOpen(a.id)}
      className="flex w-full items-start gap-3 px-4 py-3 text-start hover:bg-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
    >
      <span className="w-24 shrink-0 pt-0.5 text-sm tabular-nums text-default">
        <time dateTime={a.scheduled_at} className="font-semibold">
          {formatTime(a.scheduled_at, { locale, timeZone })}
        </time>
        <span className="text-muted">
          {"–"}
          <time dateTime={endsAt(a).toISOString()}>{formatTime(endsAt(a), { locale, timeZone })}</time>
        </span>
      </span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 block break-words text-sm font-medium text-default">
          {a.lead_name ? <bdi>{a.lead_name}</bdi> : t("unnamed")}
        </span>
        {/* Clamp rather than truncate: an English title in an RTL row would lose its start. */}
        <span className="line-clamp-2 block break-words text-sm text-muted">
          {a.property_title ? <bdi>{a.property_title}</bdi> : t("noListing")}
          {showAgent && a.agent_name && (
            <>
              {" · "}
              {t.rich("with", { agent: a.agent_name, name: (chunks) => <bdi>{chunks}</bdi> })}
            </>
          )}
        </span>
      </span>
      <span className="flex shrink-0 flex-col items-end gap-1">
        <StatusBadge tone={statusTone("appointment", a.status)} label={statusLabel(t, a.status)} />
        {late && <StatusBadge tone="warning" variant="solid" label={t("needsOutcome")} />}
      </span>
    </button>
  );
}

type T = ReturnType<typeof useTranslations<"calendar">>;
export function statusLabel(t: T, s: string) {
  return (APPOINTMENT_STATUSES as readonly string[]).includes(s) ? t(`status.${s as (typeof APPOINTMENT_STATUSES)[number]}`) : s;
}
