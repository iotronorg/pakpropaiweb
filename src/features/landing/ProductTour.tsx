/**
 * Product tour (UX-LND-003): six workspace views, each a labelled Example drawn with the design-system
 * tokens and the app's own labels (`inbox.*`, `lead.*`, `routing.*`, `analytics.*`, `home.*`), so the tour
 * says what the product says, in every language. Every panel is rendered (force-mounted) so the whole tour
 * is in the HTML; the inactive ones are hidden. Showing a panel replays its short scene (CSS, globals.css
 * `.landing-step`, `.tour-*`); with reduced motion each scene simply shows its end state.
 *
 * Behaviour shown is the product's: hand-off flag and Take over (inbox), the five score parts and maxima
 * (lead), moving a card to the next stage (pipeline), a viewing being confirmed (calendar), routing checks
 * then best match (routing), and the period funnel (analytics). Names and figures are samples.
 */
import { ArrowRight, Bot, Check, CheckCheck, Info, Search, Sparkles, X } from "lucide-react";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { cn } from "@/lib/utils";
import { AppFrame, step, type FrameView } from "./Frame";
import { TOUR_GUIDES } from "./links";
import { SCORE_PARTS } from "./Hero";
import { Reveal } from "./Reveal";
import { SectionHeading } from "./SectionHeading";

const VIEWS = ["inbox", "lead", "pipeline", "calendar", "routing", "analytics"] as const;
type View = (typeof VIEWS)[number];

/** Where each view's real screenshot and steps live in the public guides. */
const GUIDES: Record<View, string> = TOUR_GUIDES;

const card = "rounded-card border border-default bg-surface shadow-e1";
const chip = "inline-flex max-w-full items-center gap-1 overflow-hidden text-ellipsis whitespace-nowrap rounded-badge border px-1.5 py-0.5 text-[11px] font-semibold";

export async function ProductTour() {
  const t = await getTranslations("landing.tour");
  return (
    <section id="product" aria-labelledby="product-title" className="scroll-mt-16 bg-canvas px-4 py-20 sm:px-6 md:py-28 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <SectionHeading id="product-title" eyebrow={t("eyebrow")} title={t("title")} body={t("body")} />
        <Reveal>
          <Tabs defaultValue="inbox">
            <TabsList variant="segmented" aria-label={t("tabsLabel")} className="mb-8 flex max-w-full overflow-x-auto bg-muted">
              {VIEWS.map((v) => (
                <TabsTrigger key={v} value={v} className="px-4 py-2 text-sm group-data-[variant=segmented]:px-4 group-data-[variant=segmented]:py-1.5">
                  {t(`views.${v}.tab`)}
                </TabsTrigger>
              ))}
            </TabsList>
            {VIEWS.map((v) => (
              <TabsContent key={v} value={v} forceMount className="rounded-dialog data-[state=inactive]:hidden">
                <TourPanel view={v} />
              </TabsContent>
            ))}
          </Tabs>
        </Reveal>
      </div>
    </section>
  );
}

async function TourPanel({ view }: { view: View }) {
  const t = await getTranslations("landing.tour");
  const scene: Record<View, ReactNode> = {
    inbox: <InboxScene />,
    lead: <LeadScene />,
    pipeline: <PipelineScene />,
    calendar: <CalendarScene />,
    routing: <RoutingScene />,
    analytics: <AnalyticsScene />,
  };
  const frameTitle = view === "lead" ? "Usman Tariq" : t(`views.${view}.tab`);
  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,22rem)_1fr] lg:gap-12">
      <div className="space-y-5 lg:pt-4">
        <h3 className="text-2xl font-semibold tracking-tight text-default">{t(`views.${view}.title`)}</h3>
        <p className="leading-relaxed text-muted">{t(`views.${view}.body`)}</p>
        <ul className="space-y-3">
          {(["a", "b", "c"] as const).map((p) => (
            <li key={p} className="flex items-start gap-3 text-sm leading-relaxed text-default">
              <span aria-hidden className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-brand-subtle text-brand-fg">
                <Check className="size-3" />
              </span>
              {t(`views.${view}.points.${p}`)}
            </li>
          ))}
        </ul>
        {view === "routing" && (
          <p className="flex items-start gap-2 rounded-card border border-info-border bg-info-subtle p-3 text-sm text-info-fg">
            <Info aria-hidden className="mt-0.5 size-4 shrink-0" />
            {t("views.routing.note")}
          </p>
        )}
        <Link
          href={GUIDES[view]}
          className="inline-flex items-center gap-1 rounded-control text-sm font-semibold text-brand-fg hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          {t(`views.${view}.guide`)}
          <ArrowRight aria-hidden className="size-4 rtl:rotate-180" />
        </Link>
      </div>
      <figure className="min-w-0">
        <AppFrame view={view as FrameView} title={`Crescent Homes · ${frameTitle}`} label={t("label")}>
          {scene[view]}
        </AppFrame>
        <figcaption className="mt-3 text-xs text-subtle">{t("caption")}</figcaption>
      </figure>
    </div>
  );
}

/* ── Inbox: the client asks for a person, the chat is flagged, Take over ─────── */

const CHATS = [
  { name: "Hira Saleem", key: "inboxPerson", time: "15:50", flagged: true },
  { name: "Usman Tariq", key: "previewBooked", time: "15:31", unread: 3 },
  { name: "Ahmed Nawaz", key: "previewOffer", time: "13:58", unread: 2 },
] as const;

async function InboxScene() {
  const t = await getTranslations("landing.tour.scenes");
  const ti = await getTranslations("inbox");
  const bubble = "max-w-[85%] rounded-card px-3 py-2 text-[13px] leading-relaxed";
  return (
    <div className="grid min-h-[22rem] gap-3 md:grid-cols-[14rem_1fr]">
      <div className={cn(card, "hidden flex-col md:flex")}>
        <div className="flex flex-wrap gap-1 border-b border-default p-2">
          {(["all", "needs_reply", "ai"] as const).map((f, i) => (
            <span key={f} className={cn("rounded-full border px-2 py-0.5 text-[11px] font-medium", i === 0 ? "border-brand-solid bg-brand-solid text-on-brand" : "border-default text-default")}>
              {ti(`filters.${f}`)}
            </span>
          ))}
        </div>
        <p className="flex items-center gap-1.5 border-b border-default px-3 py-2 text-[11px] text-subtle">
          <Search aria-hidden className="size-3" />
          {t("search")}
        </p>
        <ul>
          {CHATS.map((c) => (
            <li key={c.name} className={cn("space-y-1 border-b border-default px-3 py-2.5", "flagged" in c && "bg-subtle")}>
              <p className="flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-default">{c.name}</span>
                <span className="text-subtle tabular-nums">{c.time}</span>
              </p>
              <p className="truncate text-[11px] text-muted">{t(c.key)}</p>
              {"flagged" in c ? (
                <span style={step(3)} className={cn(chip, "landing-step border-warning-border bg-warning-subtle text-warning-fg")}>
                  {ti("filters.needs_reply")}
                </span>
              ) : (
                <span className="flex items-center gap-1 text-[11px] text-subtle">
                  <Bot aria-hidden className="size-3" />
                  {t("assistant")}
                </span>
              )}
            </li>
          ))}
        </ul>
      </div>
      <div className={cn(card, "flex flex-col")}>
        <div className="flex items-center justify-between gap-2 border-b border-default px-3 py-2">
          <p className="text-sm font-semibold text-default">Hira Saleem</p>
          <span className="rounded-control border border-default px-2 py-0.5 text-[11px] font-medium text-default">{t("assistant")}</span>
        </div>
        <ol className="flex-1 space-y-2 p-3">
          <li style={step(0)} className="landing-step flex justify-start">
            <p className={cn(bubble, "border border-default bg-surface text-default")}>{t("inboxAsk")}</p>
          </li>
          <li style={step(1)} className="landing-step flex justify-end">
            <p className={cn(bubble, "border border-ai-border bg-surface text-default")}>
              {t("inboxReply")}
              <span className="mt-1 flex items-center justify-end gap-1 text-[10px] text-subtle">
                <Bot aria-hidden className="size-3" />
                {t("assistant")} · 15:48
                <CheckCheck aria-hidden className="size-3 text-info-fg" />
              </span>
            </p>
          </li>
          <li style={step(2)} className="landing-step flex justify-start">
            <p className={cn(bubble, "border border-default bg-surface text-default")}>{t("inboxPerson")}</p>
          </li>
        </ol>
        <div className="space-y-2 border-t border-default p-3">
          <div style={step(3)} className="landing-step flex items-start gap-2 rounded-card border border-info-border bg-info-subtle p-2.5 text-xs text-info-fg">
            <Info aria-hidden className="mt-0.5 size-3.5 shrink-0" />
            <p>
              <span className="block font-semibold">{ti("reply.handoff")}</span>
              {ti("reply.handoffBody")}
            </p>
          </div>
          <div className="flex items-center justify-between gap-3">
            <p className="text-[11px] text-muted">{ti("reply.control.unknown")}</p>
            <span style={step(4)} className="tour-ring shrink-0 rounded-control bg-brand-solid px-3 py-1.5 text-xs font-semibold text-on-brand">
              {ti("reply.takeOver")}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Lead: header, stage / status / agent, the five score parts ──────────────── */

async function LeadScene() {
  const t = await getTranslations("landing.tour.scenes");
  const tl = await getTranslations("lead");
  const tp = await getTranslations("pipeline");
  const score = SCORE_PARTS.reduce((s, [, n]) => s + n, 0);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-lg font-semibold text-default">Usman Tariq</p>
          <p className="text-xs text-brand-fg" dir="ltr">+92 300 555 0201</p>
        </div>
        <div className="flex gap-1.5">
          <span className={cn(chip, "border-success-border bg-success-subtle text-success-fg tabular-nums")}>{tp("score", { score })}</span>
          <span className={cn(chip, "border-success-border bg-success-subtle text-success-fg")}>{t("stages.qualified")}</span>
        </div>
      </div>
      <div className={cn(card, "grid grid-cols-3 gap-3 p-3 text-xs")}>
        {([["stageLabel", t("stages.viewing")], ["statusLabel", t("stages.qualified")], ["agentLabel", "Ayesha Khan"]] as const).map(([k, v]) => (
          <div key={k} className="min-w-0 space-y-1">
            <p className="text-subtle">{t(k)}</p>
            <p className="truncate rounded-control border border-default px-2 py-1 font-medium text-default">{v}</p>
          </div>
        ))}
      </div>
      <p aria-hidden className="flex gap-4 overflow-hidden border-b border-default text-xs">
        {(["overview", "conversation", "tasks", "viewings", "offers", "activity"] as const).map((k, i) => (
          <span key={k} className={cn("shrink-0 pb-2", i === 0 ? "border-b-2 border-brand-solid font-semibold text-default" : "text-muted")}>
            {tl(`tabs.${k}`)}
          </span>
        ))}
      </p>
      <div className="grid gap-3 md:grid-cols-2">
        <div className={cn(card, "space-y-3 p-3")}>
          <p className="flex items-center gap-1.5 text-xs font-semibold text-default">
            <Sparkles aria-hidden className="size-3.5 text-ai-fg" />
            {t("leadLooking")}: {t("leadBuy")}
          </p>
          <dl className="space-y-1.5 text-xs">
            <div className="flex justify-between gap-2">
              <dt className="text-muted">{tl("factors.budget")}</dt>
              <dd className="text-end font-medium text-default">{t("leadBudget")}</dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-muted">{tl("factors.location")}</dt>
              <dd className="font-medium text-default">{t("leadArea")}</dd>
            </div>
          </dl>
        </div>
        <div className={cn(card, "space-y-2 p-3")}>
          <p className="text-xs font-semibold text-default">{tl("factors.title")}</p>
          {SCORE_PARTS.map(([key, n, max], i) => (
            <div key={key} className="space-y-1">
              <p className="flex justify-between text-[11px]">
                <span className="text-muted">{tl(`factors.${key}`)}</span>
                <span className="tabular-nums text-default">{tl("factors.points", { value: n, max })}</span>
              </p>
              <p className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                <span className="landing-bar block h-full rounded-full bg-brand-solid" style={{ width: `${(n / max) * 100}%`, ...step(i * 0.5) }} />
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ── Pipeline: a card moves from Contacted to Qualified ──────────────────────── */

function PipeCard({ name, budget, score, className, style }: { name: string; budget: string; score: string; className?: string; style?: CSSProperties }) {
  return (
    <div style={style} className={cn(card, "space-y-1.5 p-2.5", className)}>
      <p className="flex items-center justify-between gap-2">
        <span className="truncate text-xs font-semibold text-default">{name}</span>
        <span className={cn(chip, "shrink-0 border-success-border bg-success-subtle text-success-fg tabular-nums")}>{score}</span>
      </p>
      <p className="truncate text-[11px] text-muted">{budget}</p>
      <p className="text-[11px] text-subtle">Ayesha Khan</p>
    </div>
  );
}

function PipeColumn({ title, count, children, className }: { title: string; count: number; children: ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0 space-y-2 rounded-card border border-default bg-subtle p-2", className)}>
      <p className="flex items-center justify-between px-1 text-xs font-semibold text-default">
        {title}
        <span className="rounded-full bg-surface px-1.5 text-[10px] tabular-nums text-muted">{count}</span>
      </p>
      {children}
    </div>
  );
}

async function PipelineScene() {
  const t = await getTranslations("landing.tour.scenes");
  const tp = await getTranslations("pipeline");
  return (
    <div className="grid min-h-[18rem] grid-cols-2 gap-2 md:grid-cols-4">
      <PipeColumn title={t("stages.new")} count={2} className="hidden md:block">
        <PipeCard name="Mariam Javed" budget="PKR 1.5 crore" score={tp("score", { score: 81 })} />
        <PipeCard name="Zara Ahmed" budget={t("leadArea")} score={tp("score", { score: 70 })} />
      </PipeColumn>
      <PipeColumn title={t("stages.contacted")} count={0}>
        {/* The card leaves; an empty dashed slot stays where it was. */}
        <div className="relative">
          <div aria-hidden className="h-[4.75rem] rounded-card border border-dashed border-strong" />
          <PipeCard name="Hira Saleem" budget="PKR 2 lakh" score={tp("score", { score: 74 })} className="tour-from absolute inset-0" style={step(0)} />
        </div>
      </PipeColumn>
      <PipeColumn title={t("stages.qualified")} count={1}>
        <PipeCard name="Hira Saleem" budget="PKR 2 lakh" score={tp("score", { score: 74 })} className="tour-to border-brand-border ring-1 ring-brand-solid" style={step(1)} />
      </PipeColumn>
      <PipeColumn title={t("stages.viewing")} count={1} className="hidden md:block">
        <PipeCard name="Usman Tariq" budget="PKR 3.5 crore" score={tp("score", { score: 93 })} />
      </PipeColumn>
      <p className="col-span-2 text-xs text-muted md:col-span-4">
        <span className="landing-step inline-block" style={step(1.5)}>
          {tp("moved", { name: "Hira Saleem", stage: t("stages.qualified") })}
        </span>
      </p>
    </div>
  );
}

/* ── Calendar: the week, one viewing turns from Not confirmed to Confirmed ───── */

const MONDAY = new Date(Date.UTC(2026, 11, 14)); // a Monday; the workspace's weeks start on Monday

async function CalendarScene() {
  const t = await getTranslations("landing.tour.scenes");
  const th = await getTranslations("home.appointmentStatus");
  const tc = await getTranslations("calendar.views");
  const locale = await getLocale();
  const day = new Intl.DateTimeFormat(locale, { weekday: "short", timeZone: "UTC" });
  const date = new Intl.DateTimeFormat(locale, { day: "numeric", timeZone: "UTC" });
  const days = Array.from({ length: 7 }, (_, i) => new Date(MONDAY.getTime() + i * 86_400_000));
  /** Day index → viewings (time, client, place, agent, state). */
  const items: Record<number, { time: string; who: string; place: string; agent: string; change?: boolean; confirmed?: boolean }[]> = {
    1: [{ time: "11:00", who: "Usman Tariq", place: t("viewingPlace2"), agent: "Ayesha Khan", confirmed: true }],
    2: [{ time: "16:00", who: "Hira Saleem", place: t("viewingPlace"), agent: "Ayesha Khan", change: true }],
    4: [
      { time: "10:00", who: "Mariam Javed", place: t("viewingPlace2"), agent: "Faisal Raza", confirmed: true },
      { time: "15:30", who: "Zara Ahmed", place: t("viewingPlace"), agent: "Faisal Raza" },
    ],
  };
  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex gap-1 rounded-control bg-muted p-1 text-[11px] font-medium">
          <span className="rounded-[4px] px-2 py-0.5 text-muted">{tc("upcoming")}</span>
          <span className="rounded-[4px] bg-surface px-2 py-0.5 text-default shadow-e1">{tc("week")}</span>
        </span>
      </div>
      <ol className="grid grid-cols-3 gap-2 sm:grid-cols-5 xl:grid-cols-7">
        {days.map((d, i) => (
          <li key={i} className={cn("min-h-[15rem] min-w-0 space-y-2 rounded-card border border-default bg-surface p-2", i > 2 && "hidden sm:block", i > 4 && "sm:hidden xl:block")}>
            <p className="flex items-baseline justify-between text-[11px]">
              <span className="font-semibold text-default">{day.format(d)}</span>
              <span className="tabular-nums text-subtle">{date.format(d)}</span>
            </p>
            {(items[i] ?? []).map((v) => (
              <div key={v.time} className="space-y-1 rounded-control border border-default bg-subtle p-1.5 text-[11px]">
                <p className="font-semibold tabular-nums text-default">{v.time}</p>
                <p className="truncate text-default">{v.who}</p>
                <p className="truncate text-muted">{v.place}</p>
                {v.change ? (
                  <span className="grid items-start justify-items-start">
                    <span style={step(1)} className={cn(chip, "tour-from col-start-1 row-start-1 justify-self-start border-warning-border bg-warning-subtle text-warning-fg")}>
                      {th("scheduled")}
                    </span>
                    <span style={step(1.6)} className={cn(chip, "tour-to col-start-1 row-start-1 justify-self-start border-success-border bg-success-subtle text-success-fg")}>
                      {th("confirmed")}
                    </span>
                  </span>
                ) : (
                  <span className={cn(chip, v.confirmed ? "border-success-border bg-success-subtle text-success-fg" : "border-warning-border bg-warning-subtle text-warning-fg")}>
                    {th(v.confirmed ? "confirmed" : "scheduled")}
                  </span>
                )}
              </div>
            ))}
          </li>
        ))}
      </ol>
    </div>
  );
}

/* ── Routing: a new lead, the checks per agent, best match picks one ─────────── */

const AGENTS = [
  { name: "Ayesha Khan", city: true, language: true, available: true, open: 6 },
  { name: "Faisal Raza", city: true, language: true, available: true, open: 2, picked: true },
  { name: "Sara Malik", city: true, language: false, available: false, open: 1 },
] as const;

function CheckMark({ ok, s, label }: { ok: boolean; s: number; label: string }) {
  return (
    <span style={step(s)} className={cn("landing-step inline-flex size-4 items-center justify-center rounded-full", ok ? "bg-success-subtle text-success-fg" : "bg-danger-subtle text-danger-fg")}>
      {ok ? <Check aria-hidden className="size-3" /> : <X aria-hidden className="size-3" />}
      <span className="sr-only">{label}</span>
    </span>
  );
}

async function RoutingScene() {
  const t = await getTranslations("landing.tour.scenes");
  const tr = await getTranslations("routing");
  return (
    <div className="space-y-3">
      <div className={cn(card, "space-y-2 p-3")}>
        <p className="text-xs font-semibold text-default">{tr("strategy.title")}</p>
        <div className="grid gap-1.5 sm:grid-cols-3">
          {(["best_match", "least_loaded", "round_robin"] as const).map((s) => (
            <p key={s} className={cn("flex items-center gap-2 rounded-control border px-2 py-1.5 text-xs", s === "best_match" ? "border-brand-solid bg-brand-subtle font-semibold text-brand-fg" : "border-default text-muted")}>
              <span aria-hidden className={cn("size-3 shrink-0 rounded-full border-2", s === "best_match" ? "border-brand-solid bg-surface ring-2 ring-inset ring-brand-solid" : "border-strong")} />
              {tr(`strategy.${s}.label`)}
            </p>
          ))}
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="rounded-badge bg-ai-subtle px-2 py-0.5 font-semibold text-ai-fg">{t("newLead")}</span>
        <span className="font-semibold text-default">Bilal Chaudhry</span>
        <span className="text-muted">{t("leadWants")}</span>
      </div>
      <div className={cn(card, "overflow-hidden")}>
        <table className="w-full text-start text-xs">
          <thead className="bg-subtle text-[11px] text-muted">
            <tr>
              <th scope="col" className="px-3 py-2 text-start font-medium">{t("agentLabel")}</th>
              <th scope="col" className="px-2 py-2 font-medium">{t("checks.city")}</th>
              <th scope="col" className="px-2 py-2 font-medium">{t("checks.language")}</th>
              <th scope="col" className="px-2 py-2 font-medium">{t("checks.available")}</th>
              <th scope="col" className="hidden px-3 py-2 text-end font-medium sm:table-cell">{tr("limits.cap")}</th>
            </tr>
          </thead>
          <tbody>
            {AGENTS.map((a, i) => (
              <tr key={a.name} style={"picked" in a ? step(3) : undefined} className={cn("border-t border-default", "picked" in a && "tour-to bg-brand-subtle")}>
                <th scope="row" className="px-3 py-2.5 text-start font-medium text-default">
                  {a.name}
                  {"picked" in a && <span className="mt-0.5 block text-[11px] font-semibold text-brand-fg">{t("picked")}</span>}
                </th>
                <td className="px-2 text-center"><CheckMark ok={a.city} s={i * 0.3} label={t(a.city ? "checks.pass" : "checks.fail")} /></td>
                <td className="px-2 text-center"><CheckMark ok={a.language} s={0.9 + i * 0.3} label={t(a.language ? "checks.pass" : "checks.fail")} /></td>
                <td className="px-2 text-center"><CheckMark ok={a.available} s={1.8 + i * 0.3} label={t(a.available ? "checks.pass" : "checks.fail")} /></td>
                <td className="hidden px-3 text-end tabular-nums text-default sm:table-cell">{a.open}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[11px] text-muted">{tr("strategy.best_match.body")}</p>
    </div>
  );
}

/* ── Analytics: headline tiles and the period funnel ─────────────────────────── */

const FUNNEL = [
  ["leads", 31],
  ["qualified", 18],
  ["viewing", 11],
  ["offer", 5],
  ["won", 3],
] as const;

async function AnalyticsScene() {
  const t = await getTranslations("landing.tour.scenes");
  const ta = await getTranslations("analytics");
  const tiles = [
    [ta("kpi.received"), 48],
    [ta("kpi.assigned"), 31],
    [ta("kpi.viewings"), 11],
  ] as const;
  const max = FUNNEL[0][1];
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2">
        {tiles.map(([label, n], i) => (
          <div key={label} style={step(i * 0.3)} className={cn(card, "landing-step space-y-1 p-3")}>
            <p className="truncate text-[11px] text-muted">{label}</p>
            <p className="text-xl font-semibold tabular-nums text-default">{n}</p>
          </div>
        ))}
      </div>
      <div className={cn(card, "space-y-2.5 p-3")}>
        <p className="text-xs font-semibold text-default">{t("funnel")}</p>
        {FUNNEL.map(([key, n], i) => (
          <div key={key} className="grid grid-cols-[5.5rem_1fr_2rem] items-center gap-2 text-[11px]">
            <span className="truncate text-muted">{ta(`funnel.period.step.${key}`)}</span>
            <span className="h-5 overflow-hidden rounded-control bg-muted" aria-hidden>
              <span className={cn("landing-bar block h-full rounded-control", key === "won" ? "bg-success-solid" : "bg-brand-solid")} style={{ width: `${(n / max) * 100}%`, ...step(1 + i * 0.3) }} />
            </span>
            <span className="text-end tabular-nums text-default">{n}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
