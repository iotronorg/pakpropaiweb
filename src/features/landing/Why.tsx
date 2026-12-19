/**
 * "Why enquiries slip away" (UX-LND-003): four everyday problems, each answered by a capability that is
 * built and on by default (LANDING_PAGE_PRODUCT_ANALYSIS §5.1). No figures: there is no sourced data.
 */
import { ArrowRight, CalendarCheck, Inbox, MessageCircle, Star, X, type LucideIcon } from "lucide-react";
import { getTranslations } from "next-intl/server";
import { Reveal } from "./Reveal";
import { SectionHeading } from "./SectionHeading";

const ITEMS: [string, LucideIcon][] = [
  ["night", MessageCircle],
  ["same", Star],
  ["owner", Inbox],
  ["booking", CalendarCheck],
];

export async function Why() {
  const t = await getTranslations("landing.why");
  return (
    <section id="why" aria-labelledby="why-title" className="scroll-mt-16 border-y border-default bg-surface px-4 py-20 sm:px-6 md:py-28 lg:px-8">
      <div className="mx-auto max-w-6xl">
        <SectionHeading id="why-title" eyebrow={t("eyebrow")} title={t("title")} body={t("body")} />
        <div aria-hidden className="mb-3 hidden grid-cols-[1fr_2.5rem_1fr] gap-4 px-6 text-xs font-semibold text-subtle md:grid">
          <span>{t("without")}</span>
          <span />
          <span>{t("with")}</span>
        </div>
        <ul className="space-y-3">
          {ITEMS.map(([key, Icon], i) => (
            <li key={key}>
              <Reveal delay={i * 0.05} className="grid items-stretch gap-3 md:grid-cols-[1fr_2.5rem_1fr] md:gap-4">
                <div className="flex items-start gap-3 rounded-card border border-dashed border-strong bg-canvas p-5 md:p-6">
                  <span aria-hidden className="mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-subtle">
                    <X className="size-3.5" />
                  </span>
                  <p className="leading-relaxed text-muted">
                    <span className="sr-only">{t("without")}: </span>
                    {t(`items.${key}.problem`)}
                  </p>
                </div>
                <span aria-hidden className="hidden items-center justify-center text-brand-fg md:flex">
                  <ArrowRight className="size-5 rtl:rotate-180" />
                </span>
                <div className="flex items-start gap-3 rounded-card border border-brand-border bg-surface p-5 shadow-e1 md:p-6">
                  <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-control bg-brand-subtle text-brand-fg">
                    <Icon className="size-4.5" />
                  </span>
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-brand-fg">{t(`items.${key}.feature`)}</p>
                    <p className="leading-relaxed text-default">
                      <span className="sr-only">{t("with")}: </span>
                      {t(`items.${key}.answer`)}
                    </p>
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
