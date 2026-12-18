"use client";

/**
 * UX-J-001: setup progress on Home for people who can change organization settings. A new organization's
 * admin used to land on Home with no way to the setup guide but Settings → Setup. Shows how far setup is and
 * the next step, and goes away when every step is done, not needed or skipped (same rules as the guide).
 */
import { ArrowRight, Rocket } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Surface";
import { setupProgress, useSetupState, useSkippedSteps } from "./readiness";

export function SetupProgressCard({ orgId }: { orgId: string }) {
  const t = useTranslations("setupGuide");
  const state = useSetupState(orgId);
  const [skipped] = useSkippedSteps(orgId);
  const { handled, total, loading, next } = setupProgress(state.steps, skipped, state.order);
  // Nothing while sources load (no flash of a card that may vanish) or when nothing is left to do.
  if (loading || !next) return null;
  return (
    <Card className="p-4">
      <section aria-labelledby="setup-progress-title" className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <span aria-hidden className="hidden size-10 shrink-0 items-center justify-center rounded-control bg-subtle text-muted sm:flex">
          <Rocket className="size-5" />
        </span>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <h2 id="setup-progress-title" className="font-semibold text-default">
              {t("home.title")}
            </h2>
            <span className="text-sm text-muted tabular-nums">{t("progress", { done: handled, total })}</span>
          </div>
          <div
            role="progressbar"
            aria-label={t("progressLabel")}
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={handled}
            className="h-1.5 overflow-hidden rounded-full bg-muted"
          >
            <div className="h-full rounded-full bg-brand-solid transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${(handled / total) * 100}%` }} />
          </div>
          <p className="text-sm text-muted">{t("home.next", { step: t(`steps.${next}.title`) })}</p>
        </div>
        <Link href={`/w/${orgId}/onboarding`} className={buttonClasses("primary", "md", "shrink-0 self-start sm:self-center")}>
          {t("home.continue")}
          <ArrowRight aria-hidden className="size-4 rtl:rotate-180" />
        </Link>
      </section>
    </Card>
  );
}
