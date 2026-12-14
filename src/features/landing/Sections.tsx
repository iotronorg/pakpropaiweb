/**
 * Landing sections (UX-LND-002). Every claim was checked against the code and default feature flags
 * (docs/frontend/LANDING_PAGE_REDESIGN.md); copy lives in `messages/*.json` under `landing`.
 */
import {
  ArrowRight,
  BarChart3,
  BookOpen,
  Bot,
  BrainCircuit,
  CalendarCheck,
  CalendarClock,
  Check,
  FileText,
  Handshake,
  Inbox,
  KanbanSquare,
  Lock,
  MessageCircle,
  Route,
  Search,
  ShieldAlert,
  ShieldCheck,
  Star,
  UserRound,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { getLocale, getTranslations } from "next-intl/server";
import { buttonClasses } from "@/components/ui/Button";
import { listManuals } from "@/features/docs/manuals";
import { cn } from "@/lib/utils";
import { Reveal } from "./Reveal";

const card = "rounded-card border border-default bg-surface p-6 shadow-e1";
const textLink =
  "inline-flex items-center gap-1 rounded-control text-sm font-semibold text-brand-fg hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

function Section({ id, eyebrow, title, body, tone = "surface", children }: { id?: string; eyebrow: string; title: string; body?: string; tone?: "surface" | "canvas"; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={id ? `${id}-title` : undefined} className={cn("scroll-mt-16 px-4 py-20 sm:px-6 md:py-24", tone === "canvas" ? "bg-canvas" : "bg-surface")}>
      <div className="mx-auto max-w-6xl">
        <Reveal className="mb-12 max-w-2xl space-y-3">
          <p className="text-sm font-semibold text-brand-fg">{eyebrow}</p>
          <h2 id={id ? `${id}-title` : undefined} className="text-3xl font-semibold tracking-tight text-default md:text-4xl">
            {title}
          </h2>
          {body && <p className="text-lg leading-relaxed text-muted">{body}</p>}
        </Reveal>
        {children}
      </div>
    </section>
  );
}

function IconTile({ icon: Icon }: { icon: LucideIcon }) {
  return (
    <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-control bg-brand-subtle text-brand-fg">
      <Icon className="size-5" />
    </span>
  );
}

const ArrowEnd = () => <ArrowRight aria-hidden className="size-4 rtl:rotate-180" />;

/* ── How it works ─────────────────────────────────────────────────────────── */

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
    <Section id="how-it-works" eyebrow={t("eyebrow")} title={t("title")} body={t("body")} tone="canvas">
      <ol className="grid gap-4 md:grid-cols-5">
        {STEPS.map(([key, icon], i) => (
          <li key={key}>
            <Reveal delay={i * 0.06} className={cn(card, "h-full space-y-3")}>
              <div className="flex items-center justify-between">
                <IconTile icon={icon} />
                <span className="text-sm font-semibold text-subtle tabular-nums">{i + 1}</span>
              </div>
              <h3 className="font-semibold text-default">{t(`steps.${key}.title`)}</h3>
              <p className="text-sm leading-relaxed text-muted">{t(`steps.${key}.body`)}</p>
            </Reveal>
          </li>
        ))}
      </ol>
    </Section>
  );
}

/* ── Clients ──────────────────────────────────────────────────────────────── */

const CLIENT_POINTS = ["describe", "reasons", "honest", "media", "confirm", "person", "stop"] as const;

export async function Clients() {
  const t = await getTranslations("landing.clients");
  return (
    <Section id="clients" eyebrow={t("eyebrow")} title={t("title")} body={t("body")}>
      <Reveal className="grid gap-x-10 gap-y-4 md:grid-cols-2">
        <ul className="contents">
          {CLIENT_POINTS.map((key) => (
            <li key={key} className="flex items-start gap-3 text-default">
              <span aria-hidden className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-success-subtle text-success-fg">
                <Check className="size-3.5" />
              </span>
              <span className="leading-relaxed">{t(`points.${key}`)}</span>
            </li>
          ))}
        </ul>
      </Reveal>
      <p className="mt-8">
        <Link href="/docs/whatsapp-client-guide" className={textLink}>
          {t("guide")}
          <ArrowEnd />
        </Link>
      </p>
    </Section>
  );
}

/* ── Teams ────────────────────────────────────────────────────────────────── */

const FEATURES: [string, LucideIcon][] = [
  ["inbox", Inbox],
  ["score", Star],
  ["routing", Route],
  ["pipeline", KanbanSquare],
  ["viewings", CalendarCheck],
  ["listings", FileText],
  ["replies", Bot],
  ["knowledge", BrainCircuit],
  ["analytics", BarChart3],
];

export async function Teams() {
  const t = await getTranslations("landing.teams");
  return (
    <Section id="teams" eyebrow={t("eyebrow")} title={t("title")} body={t("body")} tone="canvas">
      <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map(([key, icon], i) => (
          <li key={key}>
            <Reveal delay={(i % 3) * 0.06} className={cn(card, "flex h-full gap-4")}>
              <IconTile icon={icon} />
              <div className="space-y-1">
                <h3 className="font-semibold text-default">{t(`features.${key}.title`)}</h3>
                <p className="text-sm leading-relaxed text-muted">{t(`features.${key}.body`)}</p>
              </div>
            </Reveal>
          </li>
        ))}
      </ul>
      <p className="mt-8">
        <Link href="/docs/organization-admin-guide" className={textLink}>
          {t("guide")}
          <ArrowEnd />
        </Link>
      </p>
    </Section>
  );
}

/* ── Agents and owners ────────────────────────────────────────────────────── */

export async function Roles() {
  const t = await getTranslations("landing.roles");
  return (
    <Section eyebrow={t("eyebrow")} title={t("title")}>
      <div className="grid gap-4 md:grid-cols-2">
        <Reveal className={cn(card, "flex flex-col gap-4")}>
          <IconTile icon={UserRound} />
          <h3 className="text-xl font-semibold text-default">{t("agent.title")}</h3>
          <p className="leading-relaxed text-muted">{t("agent.body")}</p>
          <div className="mt-auto flex flex-wrap items-center gap-4 pt-2">
            <Link href="/register" className={buttonClasses("primary", "md")}>
              {t("agent.cta")}
            </Link>
            <Link href="/docs/agent-guide" className={textLink}>
              {t("agent.guide")}
              <ArrowEnd />
            </Link>
          </div>
        </Reveal>
        <Reveal delay={0.08} className={cn(card, "flex flex-col gap-4")}>
          <IconTile icon={MessageCircle} />
          <h3 className="text-xl font-semibold text-default">{t("owner.title")}</h3>
          <p className="leading-relaxed text-muted">{t("owner.body")}</p>
          <div className="mt-auto pt-2">
            <Link href="/docs/seller-guide" className={textLink}>
              {t("owner.guide")}
              <ArrowEnd />
            </Link>
          </div>
        </Reveal>
      </div>
    </Section>
  );
}

/* ── Trust ────────────────────────────────────────────────────────────────── */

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
    <Section id="trust" eyebrow={t("eyebrow")} title={t("title")} tone="canvas">
      <ul className="grid gap-x-10 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
        {TRUST.map(([key, icon], i) => (
          <li key={key}>
            <Reveal delay={(i % 3) * 0.06} className="flex gap-4">
              <IconTile icon={icon} />
              <div className="space-y-1">
                <h3 className="font-semibold text-default">{t(`items.${key}.title`)}</h3>
                <p className="text-sm leading-relaxed text-muted">{t(`items.${key}.body`)}</p>
              </div>
            </Reveal>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/* ── Markets ──────────────────────────────────────────────────────────────── */

/** The launch markets (owner 2026-12-12: all five at launch). */
const MARKETS = ["PK", "AE", "GB", "US", "CA"] as const;
const FLAG_BASE = 0x1f1e6 - 65;
const flag = (code: string) => String.fromCodePoint(...[...code].map((c) => FLAG_BASE + c.charCodeAt(0)));

export async function Markets() {
  const t = await getTranslations("landing.markets");
  const locale = await getLocale();
  const names = new Intl.DisplayNames([locale], { type: "region" });
  return (
    <Section id="markets" eyebrow={t("eyebrow")} title={t("title")} body={t("body")}>
      <Reveal>
        <ul className="flex flex-wrap gap-3">
          {MARKETS.map((code) => (
            <li key={code} className="flex items-center gap-2 rounded-full border border-default bg-surface px-4 py-2 text-sm font-medium text-default shadow-e1">
              <span aria-hidden>{flag(code)}</span>
              {names.of(code)}
            </li>
          ))}
        </ul>
        {/* Each name isolated, so the two right-to-left names keep their order in any page direction. */}
        <p className="mt-6 text-sm text-muted">
          {t("languages")
            .split(" · ")
            .map((name, i) => (
              <span key={name}>
                {i > 0 && " · "}
                <bdi>{name}</bdi>
              </span>
            ))}
        </p>
      </Reveal>
    </Section>
  );
}

/* ── Help ─────────────────────────────────────────────────────────────────── */

export async function Help() {
  const t = await getTranslations("landing.help");
  const manuals = listManuals();
  return (
    <Section id="help" eyebrow={t("eyebrow")} title={t("title")} body={t("body")} tone="canvas">
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {manuals.map((m, i) => (
          <li key={m.slug}>
            <Reveal delay={(i % 4) * 0.05} className="h-full">
              <Link
                href={`/docs/${m.slug}`}
                lang="en"
                className="group flex h-full flex-col gap-2 rounded-card border border-default bg-surface p-5 transition-colors hover:border-brand-border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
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
    </Section>
  );
}

/* ── FAQ ──────────────────────────────────────────────────────────────────── */

export const FAQ_KEYS = ["person", "app", "number", "invent", "assign", "cost"] as const;

export async function Faq() {
  const t = await getTranslations("landing.faq");
  return (
    <Section id="faq" eyebrow={t("eyebrow")} title={t("title")}>
      <div className="max-w-3xl divide-y divide-default border-y border-default">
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
      <p className="mt-6">
        <Link href="/docs/faq" className={textLink}>
          {t("more")}
          <ArrowEnd />
        </Link>
      </p>
    </Section>
  );
}

/* ── Final call to action ─────────────────────────────────────────────────── */

const WHATSAPP = (process.env.NEXT_PUBLIC_WA_DEMO_NUMBER ?? "").replace(/\D/g, "");

export async function FinalCta() {
  const t = await getTranslations("landing.cta");
  return (
    <section className="bg-inverse px-4 py-20 sm:px-6">
      <Reveal className="mx-auto max-w-3xl space-y-6 text-center">
        <h2 className="text-3xl font-semibold tracking-tight text-inverse md:text-4xl">{t("title")}</h2>
        <p className="text-lg text-inverse/80">{t("body")}</p>
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link href="/register/organization" className={buttonClasses("primary", "lg")}>
            {t("org")}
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
    [t("product"), [[nav("howItWorks"), "#how-it-works"], [nav("clients"), "#clients"], [nav("teams"), "#teams"], [nav("pricing"), "#pricing"]]],
    [t("start"), [[nav("start"), "/register/organization"], [roles("agent.cta"), "/register"], [nav("signIn"), "/login"]]],
    [t("help"), [[t("helpCentre"), "/docs"], [t("whatsappGuide"), "/docs/whatsapp-client-guide"], [t("faq"), "/docs/faq"]]],
    [t("legal"), [[t("privacy"), "/privacy-policy"], [t("terms"), "/terms"]]],
  ];
  return (
    <footer className="border-t border-default bg-surface px-4 py-12 sm:px-6">
      <div className="mx-auto grid max-w-6xl gap-10 md:grid-cols-[1.4fr_repeat(4,1fr)]">
        <div className="space-y-3">
          <p className="flex items-center gap-2 font-semibold text-default">
            <span aria-hidden className="flex size-8 items-center justify-center rounded-control bg-brand-solid text-sm font-bold text-on-brand">
              R
            </span>
            <bdi>RealTron AI</bdi>
          </p>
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
