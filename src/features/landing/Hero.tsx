/**
 * Landing hero (UX-LND-002). The picture beside it is drawn with the design-system tokens and labelled
 * "Example": a WhatsApp exchange and the lead card it creates. No invented metrics (owner 2026-12-14).
 * The exchange plays once in order (UX-AUD-009); it is all in the HTML and still without motion.
 */
import { ArrowRight, CalendarCheck, CheckCheck, UserRound } from "lucide-react";
import type { CSSProperties } from "react";
import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { buttonClasses } from "@/components/ui/Button";
import { Reveal } from "./Reveal";

const PARTS = [
  ["intent", 20, 25],
  ["budget", 16, 20],
  ["location", 15, 15],
  ["engagement", 12, 25],
  ["recency", 9, 15],
] as const;
const SCORE = PARTS.reduce((sum, [, n]) => sum + n, 0);
const AGENT = "Sara";
/** UX-AUD-009 (option C): the example plays once, in order: `.landing-step` / `.landing-bar` in globals.css. */
const step = (n: number) => ({ "--step": n }) as CSSProperties;

export async function Hero() {
  const t = await getTranslations("landing.hero");
  return (
    <section className="relative overflow-hidden bg-[radial-gradient(ellipse_at_top,var(--ds-brand-subtle),transparent_65%)]">
      <div className="mx-auto grid max-w-6xl items-center gap-12 px-4 pb-20 pt-14 sm:px-6 md:pt-20 lg:grid-cols-[1.05fr_1fr] lg:pb-28">
        <Reveal enter className="space-y-6">
          <p className="inline-flex items-center gap-2 rounded-full border border-brand-border bg-surface px-3 py-1 text-xs font-semibold text-brand-fg">
            <span aria-hidden className="size-1.5 rounded-full bg-brand-solid" />
            {t("eyebrow")}
          </p>
          <h1 className="text-4xl font-semibold leading-tight tracking-tight text-default sm:text-5xl">{t("title")}</h1>
          <p className="max-w-xl text-lg leading-relaxed text-muted">{t("body")}</p>
          <div className="flex flex-wrap items-center gap-3">
            <Link href="/register/organization" className={buttonClasses("primary", "lg")}>
              {t("primary")}
              <ArrowRight aria-hidden className="size-4 rtl:rotate-180" />
            </Link>
            <Link href="#how-it-works" className={buttonClasses("secondary", "lg")}>
              {t("secondary")}
            </Link>
          </div>
          <p className="text-sm text-subtle">{t("note")}</p>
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
  const bubble = "max-w-[85%] rounded-card px-3 py-2 text-sm leading-relaxed shadow-e1";
  return (
    <figure className="relative mx-auto w-full max-w-md">
      <div className="space-y-4">
        <div className="rounded-dialog border border-default bg-surface p-4 shadow-e2">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-xs font-semibold text-muted">{t("chat")}</p>
            <span className="rounded-badge bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted">{t("label")}</span>
          </div>
          <ol className="space-y-2" aria-label={t("chat")}>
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

        <div style={step(5)} className="landing-step rounded-dialog border border-default bg-surface p-4 shadow-e2 sm:ms-10">
          <div className="mb-3 flex items-center justify-between">
            <p className="text-xs font-semibold text-muted">{t("workspace")}</p>
            <span className="rounded-badge bg-muted px-2 py-0.5 text-[11px] font-semibold text-muted">{t("label")}</span>
          </div>
          <div className="flex items-center justify-between gap-3">
            <p className="font-semibold text-default">{t("leadTitle")}</p>
            <p className="rounded-badge bg-brand-subtle px-2 py-0.5 text-sm font-semibold text-brand-fg tabular-nums">{t("score", { score: SCORE })}</p>
          </div>
          <dl className="mt-3 space-y-1.5">
            {PARTS.map(([key, n, max], i) => (
              <div key={key} className="grid grid-cols-[6.5rem_1fr_2.5rem] items-center gap-2 text-xs">
                <dt className="text-muted">{t(`parts.${key}`)}</dt>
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
