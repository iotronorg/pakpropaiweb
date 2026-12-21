/**
 * Landing sections (UX-LND-002, redesigned UX-LND-003). Every claim was checked against the code and default
 * feature flags (docs/frontend/LANDING_PAGE_PRODUCT_ANALYSIS.md); copy lives in `messages/*.json` under `landing`.
 */
import { BrandLogo } from "@/components/BrandLogo";
import {
  ArrowRight,
  BookOpen,
  Building2,
  CalendarClock,
  Check,
  ClipboardCheck,
  FileText,
  FlaskConical,
  Handshake,
  Lock,
  MessageCircle,
  Rocket,
  Search,
  ShieldAlert,
  ShieldCheck,
  Star,
  UserPlus,
  UserRound,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { getLocale, getTranslations } from "next-intl/server";
import { buttonClasses } from "@/components/ui/Button";
import { listManuals } from "@/features/docs/manuals";
import { cn } from "@/lib/utils";
import { CLIENT_GUIDE, ROLE_GUIDES, SETUP_GUIDE } from "./links";
import { Reveal } from "./Reveal";
import { SectionHeading } from "./SectionHeading";

const textLink =
  "inline-flex items-center gap-1 rounded-control text-sm font-semibold text-brand-fg hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";
const sectionPad = "scroll-mt-16 px-4 py-20 sm:px-6 md:py-28 lg:px-8";

const ArrowEnd = () => <ArrowRight aria-hidden className="size-4 rtl:rotate-180" />;

function IconTile({ icon: Icon, tone = "brand" }: { icon: LucideIcon; tone?: "brand" | "inverse" }) {
  return (
    <span
      aria-hidden
      className={cn("flex size-10 shrink-0 items-center justify-center rounded-control", tone === "brand" ? "bg-brand-subtle text-brand-fg" : "landing-inverse-tile text-inverse")}
    >
      <Icon className="size-5" />
    </span>
  );
}

/* ── How it works: a connected timeline ───────────────────────────────────── */

const STEPS: [string, LucideIcon][] = [
  ["discover", MessageCircle],
  ["answer", Search],
  ["qualify", Star],
  ["connect", Handshake],
  ["book", CalendarClock],
];

export async function HowItWorks() {
  const t = await getTranslations("landing.how");
  return (
    <section id="how-it-works" aria-labelledby="how-it-works-title" className={cn(sectionPad, "bg-surface")}>
      <div className="mx-auto max-w-6xl">
        <SectionHeading id="how-it-works-title" eyebrow={t("eyebrow")} title={t("title")} body={t("body")} />
        <div className="relative">
          {/* The line that joins the steps: across on large screens, down the side below. Fills as it scrolls past. */}
          <span aria-hidden className="absolute inset-x-[10%] top-5 hidden h-px bg-muted lg:block">
            <span className="landing-line block h-full bg-brand-solid" />
          </span>
          <span aria-hidden className="absolute bottom-6 start-5 top-5 w-px bg-muted lg:hidden">
            <span className="landing-line-y block h-full w-full bg-brand-solid" />
          </span>
          <ol className="relative grid gap-8 lg:grid-cols-5 lg:gap-6">
            {STEPS.map(([key, Icon], i) => (
              <li key={key} className="flex gap-4 lg:flex-col lg:items-center lg:text-center">
                <span aria-hidden className="relative flex size-10 shrink-0 items-center justify-center rounded-full border border-brand-border bg-surface text-brand-fg shadow-e1">
                  <Icon className="size-4.5" />
                </span>
                <Reveal delay={i * 0.06} className="space-y-1.5 pt-1 lg:pt-3">
                  <p className="text-xs font-semibold text-subtle tabular-nums">{String(i + 1).padStart(2, "0")}</p>
                  <h3 className="font-semibold text-default">{t(`steps.${key}.title`)}</h3>
                  <p className="text-sm leading-relaxed text-muted">{t(`steps.${key}.body`)}</p>
                </Reveal>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}

/* ── Clients ──────────────────────────────────────────────────────────────── */

const CLIENT_POINTS = ["describe", "reasons", "honest", "media", "confirm", "person", "stop"] as const;

/** What clients really type: the same request in each language the assistant understands. Examples. */
const SAMPLES = [
  { lang: "en", dir: "ltr", name: "English", text: "2-bed flat near Dubai Marina, up to AED 9,000 a month" },
  { lang: "ur-Latn", dir: "ltr", name: "Roman Urdu", text: "Gulberg mein 2 bed flat chahiye, 2 lakh tak" },
  { lang: "ur", dir: "rtl", name: "اردو", text: "ڈی ایچ اے لاہور میں پانچ مرلہ گھر چاہیے" },
  { lang: "ar", dir: "rtl", name: "العربية", text: "أبحث عن شقة بغرفتين قرب دبي مارينا" },
] as const;

export async function Clients() {
  const t = await getTranslations("landing.clients");
  const te = await getTranslations("landing.example");
  return (
    <section id="clients" aria-labelledby="clients-title" className={cn(sectionPad, "bg-canvas")}>
      <div className="mx-auto grid max-w-6xl items-center gap-14 lg:grid-cols-[1fr_minmax(0,26rem)]">
        <div>
          <SectionHeading id="clients-title" eyebrow={t("eyebrow")} title={t("title")} body={t("body")} />
          <Reveal>
            <ul className="grid gap-x-8 gap-y-4 sm:grid-cols-2">
              {CLIENT_POINTS.map((key) => (
                <li key={key} className="flex items-start gap-3 text-default">
                  <span aria-hidden className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-success-subtle text-success-fg">
                    <Check className="size-3.5" />
                  </span>
                  <span className="leading-relaxed">{t(`points.${key}`)}</span>
                </li>
              ))}
            </ul>
            <p className="mt-8">
              <Link href={CLIENT_GUIDE} className={textLink}>
                {t("guide")}
                <ArrowEnd />
              </Link>
            </p>
          </Reveal>
        </div>
        <Reveal delay={0.1}>
          <figure className="mx-auto w-full max-w-sm rounded-[2rem] border border-default bg-surface p-3 shadow-e2">
            <div className="overflow-hidden rounded-[1.4rem] border border-default">
              <div className="flex items-center justify-between gap-2 border-b border-default bg-subtle px-4 py-3">
                <p className="text-sm font-semibold text-default">{t("samplesLabel")}</p>
                <span className="rounded-badge bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted">{te("label")}</span>
              </div>
              <ul className="space-y-3 bg-canvas p-4">
                {SAMPLES.map((s, i) => (
                  <li key={s.lang} className={cn("landing-reveal flex flex-col gap-1", i % 2 ? "items-start" : "items-end")}>
                    <span className="text-[11px] font-semibold text-subtle">
                      <bdi>{s.name}</bdi>
                    </span>
                    <p lang={s.lang} dir={s.dir} className="max-w-[90%] rounded-card bg-success-subtle px-3 py-2 text-sm leading-relaxed text-default shadow-e1">
                      {s.text}
                    </p>
                  </li>
                ))}
              </ul>
            </div>
            <figcaption className="px-2 pb-1 pt-3 text-center text-xs text-subtle">{t("samplesCaption")}</figcaption>
          </figure>
        </Reveal>
      </div>
    </section>
  );
}

/* ── Roles ────────────────────────────────────────────────────────────────── */

const ROLES: { key: keyof typeof ROLE_GUIDES; icon: LucideIcon }[] = [
  { key: "owner", icon: Building2 },
  { key: "manager", icon: Users },
  { key: "agent", icon: UserRound },
  { key: "owners", icon: MessageCircle },
];

export async function Roles() {
  const t = await getTranslations("landing.roles");
  return (
    <section id="roles" aria-labelledby="roles-title" className={cn(sectionPad, "bg-surface")}>
      <div className="mx-auto max-w-6xl">
        <SectionHeading id="roles-title" eyebrow={t("eyebrow")} title={t("title")} />
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {ROLES.map(({ key, icon }, i) => (
            <li key={key}>
              <Reveal delay={(i % 4) * 0.06} className="h-full">
              <div className="landing-lift flex h-full flex-col gap-4 rounded-card border border-default bg-surface p-6 shadow-e1">
                <IconTile icon={icon} />
                <h3 className="text-lg font-semibold text-default">{t(`${key}.title`)}</h3>
                <ul className="space-y-2.5 text-sm leading-relaxed text-muted">
                  {(["a", "b", "c"] as const).map((p) => (
                    <li key={p} className="flex items-start gap-2">
                      <Check aria-hidden className="mt-1 size-3.5 shrink-0 text-brand-fg" />
                      {t(`${key}.points.${p}`)}
                    </li>
                  ))}
                </ul>
                <div className="mt-auto flex flex-wrap items-center gap-4 pt-2">
                  {key === "agent" && (
                    <Link href="/register" className={buttonClasses("primary", "sm")}>
                      {t("agent.cta")}
                    </Link>
                  )}
                  <Link href={ROLE_GUIDES[key]} className={textLink}>
                    {t(`${key}.guide`)}
                    <ArrowEnd />
                  </Link>
                </div>
              </div>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ── Trust: a dark band ───────────────────────────────────────────────────── */

const TRUST: [string, LucideIcon][] = [
  ["facts", FileText],
  ["person", UserRound],
  ["yes", Check],
  ["moderation", ShieldCheck],
  ["scams", ShieldAlert],
  ["data", Lock],
];

export async function Trust() {
  const t = await getTranslations("landing.trust");
  return (
    <section id="trust" aria-labelledby="trust-title" className={cn(sectionPad, "relative isolate overflow-hidden bg-inverse")}>
      <div aria-hidden className="landing-glow-inverse absolute inset-0 -z-10 opacity-60" />
      <div className="mx-auto max-w-6xl">
        <SectionHeading id="trust-title" eyebrow={t("eyebrow")} title={t("title")} inverse />
        <ul className="landing-inverse-grid grid gap-px overflow-hidden rounded-card sm:grid-cols-2 lg:grid-cols-3">
          {TRUST.map(([key, icon], i) => (
            <li key={key} className="bg-inverse">
              <Reveal delay={(i % 3) * 0.06} className="flex h-full flex-col gap-4 p-6 md:p-8">
                <IconTile icon={icon} tone="inverse" />
                <h3 className="font-semibold text-inverse">{t(`items.${key}.title`)}</h3>
                <p className="text-sm leading-relaxed text-inverse/75">{t(`items.${key}.body`)}</p>
              </Reveal>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/* ── Markets ──────────────────────────────────────────────────────────────── */

/** The launch markets (owner 2026-12-12: all five at launch), currency and area units as seeded
 *  (`apps/markets/migrations/0002_seed_markets.py`). */
const MARKETS = [
  ["PK", "PKR", ["marla", "kanal", "sqft", "sqm", "acre"]],
  ["AE", "AED", ["sqft", "sqm", "acre"]],
  ["GB", "GBP", ["sqft", "sqm", "acre"]],
  ["US", "USD", ["sqft", "sqm", "acre"]],
  ["CA", "CAD", ["sqft", "sqm", "acre"]],
] as const;
const FLAG_BASE = 0x1f1e6 - 65;
const flag = (code: string) => String.fromCodePoint(...[...code].map((c) => FLAG_BASE + c.charCodeAt(0)));

export async function Markets() {
  const t = await getTranslations("landing.markets");
  const tu = await getTranslations("admin.benchmarks.unit");
  const locale = await getLocale();
  const names = new Intl.DisplayNames([locale], { type: "region" });
  return (
    <section id="markets" aria-labelledby="markets-title" className={cn(sectionPad, "bg-canvas")}>
      <div className="mx-auto max-w-6xl">
        <SectionHeading id="markets-title" eyebrow={t("eyebrow")} title={t("title")} body={t("body")} />
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {MARKETS.map(([code, currency, units], i) => (
            <li key={code}>
              <Reveal delay={i * 0.05} className="h-full space-y-4 rounded-card border border-default bg-surface p-5 shadow-e1">
                <p className="flex items-center gap-2 font-semibold text-default">
                  <span aria-hidden className="text-xl">{flag(code)}</span>
                  {names.of(code)}
                </p>
                <dl className="space-y-2 text-sm">
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted">{t("currency")}</dt>
                    <dd className="font-semibold tabular-nums text-default">{currency}</dd>
                  </div>
                  <div className="space-y-1">
                    <dt className="text-muted">{t("units")}</dt>
                    <dd className="flex flex-wrap gap-1">
                      {units.map((u) => (
                        <span key={u} className="rounded-badge bg-muted px-1.5 py-0.5 text-xs text-default">
                          {tu(u)}
                        </span>
                      ))}
                    </dd>
                  </div>
                </dl>
              </Reveal>
            </li>
          ))}
        </ul>
        {/* Each name isolated, so the two right-to-left names keep their order in any page direction. */}
        <p className="mt-8 text-sm text-muted">
          {t("languages")
            .split(" · ")
            .map((name, i) => (
              <span key={name}>
                {i > 0 && " · "}
                <bdi>{name}</bdi>
              </span>
            ))}
        </p>
      </div>
    </section>
  );
}

/* ── Get started: the real path from sign-up to live ──────────────────────── */

const START: [string, LucideIcon][] = [
  ["register", UserPlus],
  ["setup", ClipboardCheck],
  ["sandbox", FlaskConical],
  ["live", Rocket],
];

export async function GetStarted() {
  const t = await getTranslations("landing.start");
  return (
    <section id="start" aria-labelledby="start-title" className={cn(sectionPad, "bg-surface")}>
      <div className="mx-auto max-w-6xl">
        <SectionHeading id="start-title" eyebrow={t("eyebrow")} title={t("title")} body={t("body")} />
        <ol className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
          {START.map(([key, icon], i) => (
            <li key={key}>
              <Reveal delay={i * 0.06} className="relative h-full space-y-3 rounded-card border border-default bg-canvas p-6">
                <div className="flex items-center justify-between">
                  <IconTile icon={icon} />
                  <span className="text-3xl font-semibold text-muted tabular-nums" aria-hidden>
                    {i + 1}
                  </span>
                </div>
                <h3 className="font-semibold text-default">{t(`steps.${key}.title`)}</h3>
                <p className="text-sm leading-relaxed text-muted">{t(`steps.${key}.body`)}</p>
              </Reveal>
            </li>
          ))}
        </ol>
        <div className="mt-10 flex flex-wrap items-center gap-5">
          <Link href="/register/organization" className={buttonClasses("primary", "lg")}>
            {t("cta")}
            <ArrowEnd />
          </Link>
          <Link href={SETUP_GUIDE} className={textLink}>
            {t("guide")}
            <ArrowEnd />
          </Link>
        </div>
      </div>
    </section>
  );
}

/* ── Help ─────────────────────────────────────────────────────────────────── */

export async function Help() {
  const t = await getTranslations("landing.help");
  const manuals = listManuals();
  return (
    <section id="help" aria-labelledby="help-title" className={cn(sectionPad, "bg-surface")}>
      <div className="mx-auto max-w-6xl">
        <SectionHeading id="help-title" eyebrow={t("eyebrow")} title={t("title")} body={t("body")} />
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {manuals.map((m, i) => (
            <li key={m.slug}>
              <Reveal delay={(i % 4) * 0.05} className="h-full">
                <Link
                  href={`/docs/${m.slug}`}
                  lang="en"
                  className="landing-lift group flex h-full flex-col gap-2 rounded-card border border-default bg-surface p-5 transition-colors hover:border-brand-border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                >
                  <BookOpen aria-hidden className="size-5 text-brand-fg" />
                  <span className="font-semibold text-default">{m.title}</span>
                  <span className="text-sm text-muted">{m.audience}</span>
                </Link>
              </Reveal>
            </li>
          ))}
        </ul>
        <div className="mt-8 flex flex-wrap items-center gap-4">
          <Link href="/docs" className={buttonClasses("secondary", "md")}>
            {t("all")}
          </Link>
          <p className="text-sm text-subtle">{t("englishOnly")}</p>
        </div>
      </div>
    </section>
  );
}

/* ── FAQ ──────────────────────────────────────────────────────────────────── */

export const FAQ_KEYS = ["person", "app", "number", "setup", "languages", "invent", "assign", "cost"] as const;

export async function Faq() {
  const t = await getTranslations("landing.faq");
  return (
    <section id="faq" aria-labelledby="faq-title" className={cn(sectionPad, "bg-canvas")}>
      <div className="mx-auto grid max-w-6xl gap-x-16 lg:grid-cols-[minmax(0,20rem)_1fr]">
        <div>
          <SectionHeading id="faq-title" eyebrow={t("eyebrow")} title={t("title")} />
          <p className="-mt-6 mb-10 lg:mb-0">
            <Link href="/docs/faq" className={textLink}>
              {t("more")}
              <ArrowEnd />
            </Link>
          </p>
        </div>
        <div className="divide-y divide-default border-y border-default">
          {FAQ_KEYS.map((key) => (
            <details key={key} className="group py-1">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 rounded-control py-4 font-semibold text-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus [&::-webkit-details-marker]:hidden">
                {t(`items.${key}.q`)}
                <span aria-hidden className="text-xl leading-none text-subtle transition-transform group-open:rotate-45 motion-reduce:transition-none">
                  +
                </span>
              </summary>
              <p className="pb-4 leading-relaxed text-muted">{t(`items.${key}.a`)}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

/* ── Final call to action ─────────────────────────────────────────────────── */

const WHATSAPP = (process.env.NEXT_PUBLIC_WA_DEMO_NUMBER ?? "").replace(/\D/g, "");

export async function FinalCta() {
  const t = await getTranslations("landing.cta");
  return (
    <section aria-labelledby="cta-title" className="relative isolate overflow-hidden bg-inverse px-4 py-24 sm:px-6 md:py-28">
      <div aria-hidden className="landing-glow-inverse absolute inset-0 -z-10" />
      <Reveal className="mx-auto max-w-3xl space-y-6 text-center">
        <p className="text-sm font-semibold text-inverse/80">{t("eyebrow")}</p>
        <h2 id="cta-title" className="text-3xl font-semibold tracking-tight text-inverse md:text-5xl">
          {t("title")}
        </h2>
        <p className="text-lg text-inverse/80">{t("body")}</p>
        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <Link href="/register/organization" className={buttonClasses("primary", "lg")}>
            {t("org")}
            <ArrowEnd />
          </Link>
          <Link href="/register" className={buttonClasses("secondary", "lg")}>
            {t("agent")}
          </Link>
        </div>
        {WHATSAPP && (
          <p className="text-sm text-inverse/80">
            <a href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-inverse underline underline-offset-4">
              <MessageCircle aria-hidden className="size-4" />
              {t("whatsapp")}
            </a>{" "}
            · {t("whatsappHelp")}
          </p>
        )}
      </Reveal>
    </section>
  );
}

/* ── Footer ───────────────────────────────────────────────────────────────── */

export async function Footer() {
  const t = await getTranslations("landing.footer");
  const nav = await getTranslations("landing.nav");
  const roles = await getTranslations("landing.roles");
  const groups: [string, [string, string][]][] = [
    [t("product"), [[nav("product"), "/#product"], [nav("howItWorks"), "/#how-it-works"], [nav("clients"), "/#clients"], [nav("pricing"), "/#pricing"]]],
    [t("start"), [[nav("start"), "/register/organization"], [roles("agent.cta"), "/register"], [nav("signIn"), "/login"]]],
    [t("help"), [[t("helpCentre"), "/docs"], [t("whatsappGuide"), "/docs/whatsapp-client-guide"], [t("faq"), "/docs/faq"]]],
    [t("legal"), [[t("privacy"), "/privacy-policy"], [t("terms"), "/terms"]]],
  ];
  return (
    <footer className="border-t border-default bg-surface px-4 py-14 sm:px-6 lg:px-8">
      <div className="mx-auto grid max-w-6xl gap-10 md:grid-cols-[1.4fr_repeat(4,1fr)]">
        <div className="space-y-3">
          <BrandLogo label="RealTron AI" className="h-9 w-auto" />
          <p className="max-w-xs text-sm text-muted">{t("tagline")}</p>
        </div>
        {groups.map(([title, links]) => (
          <nav key={title} aria-label={title} className="space-y-3">
            <h2 className="text-sm font-semibold text-default">{title}</h2>
            <ul className="space-y-2">
              {links.map(([label, href]) => (
                <li key={href + label}>
                  <Link href={href} className="rounded-control text-sm text-muted hover:text-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
                    {label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </div>
      <p className="mx-auto mt-10 max-w-6xl border-t border-default pt-6 text-xs text-subtle">{t("rights", { year: new Date().getFullYear() })}</p>
    </footer>
  );
}
