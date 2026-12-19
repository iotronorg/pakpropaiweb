/**
 * Landing hero (UX-LND-002, redesigned UX-LND-003). Beside the headline, a labelled "Example": a WhatsApp
 * exchange with a valid YES, and the lead card it creates (score parts add up to the total; labels are the
 * lead page's own, `lead.factors`). No invented metrics (owner 2026-12-14). The exchange plays once in order
 * (UX-AUD-009 option C); it is all in the HTML and complete without motion.
 */
import { ArrowRight, CalendarCheck, Check, CheckCheck, UserRound } from "lucide-react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { buttonClasses } from "@/components/ui/Button";
import { ExampleBadge, step } from "./Frame";
import { Reveal } from "./Reveal";

/** Score parts in the backend's order and maxima (`apps/leads/utils.compute_score_factors`). */
export const SCORE_PARTS = [
  ["intent", 20, 25],
  ["budget", 16, 20],
  ["location", 15, 15],
  ["engagement", 12, 25],
  ["recency", 9, 15],
] as const;
const SCORE = SCORE_PARTS.reduce((sum, [, n]) => sum + n, 0);
const AGENT = "Sara";
const FACTS = ["number", "languages", "yes", "person"] as const;

export async function Hero() {
  const t = await getTranslations("landing.hero");
  return (
    <section className="relative isolate overflow-hidden">
      <div aria-hidden className="landing-glow absolute inset-0 -z-10" />
      <div aria-hidden className="landing-grid absolute inset-0 -z-10" />
      <div className="mx-auto grid max-w-7xl items-center gap-14 px-4 pb-20 pt-12 sm:px-6 md:pt-20 lg:grid-cols-[1.1fr_1fr] lg:gap-10 lg:px-8 lg:pb-28">
        <Reveal enter className="space-y-7">
          <p className="inline-flex items-center gap-2 rounded-full border border-brand-border bg-surface px-3 py-1 text-xs font-semibold text-brand-fg shadow-e1">
            <span aria-hidden className="size-1.5 rounded-full bg-brand-solid" />
            {t("eyebrow")}
          </p>
          <h1 className="text-4xl font-semibold leading-[1.1] tracking-tight text-default sm:text-5xl xl:text-[3.5rem]">{t("title")}</h1>
          <p className="max-w-xl text-lg leading-relaxed text-muted">{t("body")}</p>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/register/organization" className={buttonClasses("primary", "lg")}>
              {t("primary")}
              <ArrowRight aria-hidden className="size-4 rtl:rotate-180" />
            </Link>
            <Link href="#product" className={buttonClasses("secondary", "lg")}>
              {t("secondary")}
            </Link>
          </div>
          <p className="text-sm text-subtle">{t("note")}</p>
          <ul aria-label={t("factsLabel")} className="grid max-w-xl gap-x-6 gap-y-2.5 border-t border-default pt-6 sm:grid-cols-2">
            {FACTS.map((key) => (
              <li key={key} className="flex items-start gap-2 text-sm text-default">
                <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-success-fg" />
                {t(`facts.${key}`)}
              </li>
            ))}
          </ul>
        </Reveal>
        <Reveal enter delay={0.12}>
          <HeroExample />
        </Reveal>
      </div>
    </section>
  );
}

async function HeroExample() {
  const t = await getTranslations("landing.example");
  const tf = await getTranslations("lead.factors");
  const bubble = "max-w-[85%] rounded-card px-3 py-2 text-sm leading-relaxed shadow-e1";
  return (
    <figure className="relative mx-auto w-full max-w-md lg:max-w-lg">
      <div className="relative">
        {/* WhatsApp side: what the client sees. */}
        <div className="overflow-hidden rounded-dialog border border-default bg-surface shadow-e2 lg:me-12">
          <div className="flex items-center gap-3 border-b border-default bg-subtle px-4 py-3">
            <span aria-hidden className="flex size-9 items-center justify-center rounded-full bg-brand-solid text-xs font-semibold text-on-brand">
              CH
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-default">{t("agency")}</p>
              <p className="text-xs text-muted">{t("chat")}</p>
            </div>
            <ExampleBadge label={t("label")} />
          </div>
          <ol className="space-y-2 bg-canvas p-4 lg:pb-12" aria-label={t("chat")}>
            <li style={step(0)} className="landing-step flex justify-end">
              <p className={`${bubble} bg-success-subtle text-default`}>{t("client")}</p>
            </li>
            <li style={step(1)} className="landing-step flex justify-start">
              <p className={`${bubble} border border-default bg-surface text-default`}>{t("assistant")}</p>
            </li>
            <li style={step(2)} className="landing-step flex justify-start">
              <p className={`${bubble} border border-default bg-surface text-default`}>{t("slot")}</p>
            </li>
            <li style={step(3)} className="landing-step flex justify-end">
              <p className={`${bubble} flex items-center gap-1 bg-success-subtle font-semibold text-default`}>
                {t("clientYes")}
                <CheckCheck aria-hidden className="size-3.5 text-info-fg" />
              </p>
            </li>
            <li style={step(4)} className="landing-step flex justify-start">
              <p className={`${bubble} flex items-center gap-2 border border-success-border bg-surface text-success-fg`}>
                <CalendarCheck aria-hidden className="size-4 shrink-0" />
                {t("booked", { name: AGENT })}
              </p>
            </li>
          </ol>
        </div>

        {/* Workspace side: the lead it creates. On large screens it overlaps only the chat's empty bottom padding. */}
        <div style={step(5)} className="landing-step relative mt-4 rounded-dialog border border-default bg-surface p-4 shadow-e2 sm:ms-10 lg:-mt-8 lg:ms-auto lg:w-80">
          <div className="mb-3 flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-muted">{t("workspace")}</p>
            <ExampleBadge label={t("label")} />
          </div>
          <div className="flex items-center justify-between gap-3">
            <p className="font-semibold text-default">{t("leadTitle")}</p>
            <p className="rounded-badge bg-brand-subtle px-2 py-0.5 text-sm font-semibold text-brand-fg tabular-nums">{t("score", { score: SCORE })}</p>
          </div>
          <dl className="mt-3 space-y-1.5">
            {SCORE_PARTS.map(([key, n, max], i) => (
              <div key={key} className="grid grid-cols-[6.5rem_1fr_2.5rem] items-center gap-2 text-xs">
                <dt className="truncate text-muted">{tf(key)}</dt>
                <dd className="h-1.5 overflow-hidden rounded-full bg-muted" aria-hidden>
                  <span className="landing-bar block h-full rounded-full bg-brand-solid" style={{ width: `${(n / max) * 100}%`, ...step(6 + i * 0.4) }} />
                </dd>
                <dd className="text-end tabular-nums text-default">
                  {n}/{max}
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-3 flex items-center gap-2 border-t border-default pt-3 text-sm text-muted">
            <UserRound aria-hidden className="size-4" />
            {t("assigned", { name: AGENT })}
          </p>
        </div>
      </div>
      <figcaption className="mt-3 text-center text-xs text-subtle">{t("caption")}</figcaption>
    </figure>
  );
}
