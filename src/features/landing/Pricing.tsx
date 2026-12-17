"use client";

/**
 * Landing pricing (UX-LND-002): read from the public plan catalogue (`GET billing/plans/`, AllowAny),
 * never hard-coded. A plan without a price says "Price to be announced"; the trial plan is free.
 * Owner decision 2026-12-14: no invented prices or plan features on public pages.
 */
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Check } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { buttonClasses } from "@/components/ui/Button";
import { priceFor, type CataloguePlan, type PlanCatalogue } from "@/features/billing/billing-api";
import { api } from "@/lib/api";
import { formatMoney, formatNumber, type AppLocale } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Reveal } from "./Reveal";

const LIMIT_KEYS = ["max_agents", "max_inventory", "monthly_wa_tokens"] as const;

export function usePublicPlans() {
  return useQuery({
    queryKey: ["public", "billing", "plans"],
    queryFn: ({ signal }) => api.get<PlanCatalogue>("/billing/plans/", { signal }).then((r) => r.data.results),
    staleTime: 5 * 60_000,
  });
}

/** The catalogue lists the platform's default currency first; every plan is shown in that one currency. */
function displayCurrency(plans: CataloguePlan[]): string {
  return plans.flatMap((p) => p.prices)[0]?.currency ?? "";
}

function PlanCard({ plan, currency, highlight }: { plan: CataloguePlan; currency: string; highlight: boolean }) {
  const t = useTranslations("billing");
  const tl = useTranslations("landing.pricing");
  const tn = useTranslations("billing.plans");
  const locale = useLocale() as AppLocale;
  const name = tn.has(plan.code) ? tn(plan.code) : plan.name;
  const price = priceFor(plan, currency);
  const priceText =
    plan.code === "trial" ? t("free") : price?.amount != null ? formatMoney(price.amount, price.currency, { locale, period: "month" }) : t("priceTba");
  const limit = (v: number | null | undefined) => (v == null ? t("limits.unlimited") : formatNumber(v, { locale }));
  return (
    <div className={cn("landing-lift flex h-full flex-col gap-5 rounded-card border bg-surface p-6 shadow-e1", highlight ? "border-brand-solid ring-1 ring-brand-solid" : "border-default")}>
      <h3 className="text-lg font-semibold text-default">{name}</h3>
      <p className="text-2xl font-semibold tabular-nums text-default">{priceText}</p>
      <ul className="space-y-2.5 text-sm">
        {LIMIT_KEYS.map((k) => (
          <li key={k} className="flex items-center gap-2 text-muted">
            <Check aria-hidden className="size-4 shrink-0 text-brand-fg" />
            <span>
              {t(`limits.${k}`)}: <span className="font-semibold tabular-nums text-default">{limit(plan.limits[k])}</span>
            </span>
          </li>
        ))}
      </ul>
      {plan.contact_sales && <p className="text-xs text-subtle">{t("contactSales")}</p>}
      <Link href="/register/organization" className={buttonClasses(highlight ? "primary" : "secondary", "md", "mt-auto w-full")}>
        {plan.code === "trial" ? tl("trialCta") : tl("planCta")}
        <ArrowRight aria-hidden className="size-4 rtl:rotate-180" />
      </Link>
    </div>
  );
}

export function Pricing() {
  const t = useTranslations("landing.pricing");
  const plans = usePublicPlans();
  const currency = plans.data ? displayCurrency(plans.data) : "";
  return (
    <section id="pricing" aria-labelledby="pricing-title" className="scroll-mt-16 bg-surface px-4 py-20 sm:px-6 md:py-24">
      <div className="mx-auto max-w-6xl">
        <Reveal className="mb-12 max-w-2xl space-y-3">
          <p className="text-sm font-semibold text-brand-fg">{t("eyebrow")}</p>
          <h2 id="pricing-title" className="text-3xl font-semibold tracking-tight text-default md:text-4xl">
            {t("title")}
          </h2>
          <p className="text-lg leading-relaxed text-muted">{t("body")}</p>
        </Reveal>

        {plans.isPending && (
          <ul aria-busy="true" aria-label={t("loading")} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <li key={i} className="h-72 animate-pulse rounded-card border border-default bg-subtle motion-reduce:animate-none" />
            ))}
          </ul>
        )}

        {plans.isError && (
          <p className="text-muted" role="status">
            {t("error")}{" "}
            <button type="button" onClick={() => void plans.refetch()} className="rounded-control font-semibold text-brand-fg underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
              {t("retry")}
            </button>
          </p>
        )}

        {plans.data && (
          <>
            <ul className="grid items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {plans.data.map((plan, i) => (
                <li key={plan.code}>
                  <Reveal delay={(i % 4) * 0.06} className="h-full">
                    <PlanCard plan={plan} currency={currency} highlight={plan.code === "trial"} />
                  </Reveal>
                </li>
              ))}
            </ul>
            {currency && <p className="mt-8 text-sm text-subtle">{t("currency", { currency })}</p>}
          </>
        )}
      </div>
    </section>
  );
}
