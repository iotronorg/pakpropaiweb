"use client";

/**
 * SCR-ORG-002 setup guide (FE-ORG-006) at /w/[orgId]/onboarding. The spec's stepper (profile → market &
 * licence → branding → WhatsApp → team → routing → listing) as a guided list: each step shows whether it's
 * done — read from the screen that owns it — and opens that screen, so nothing is edited twice. Steps can be
 * skipped (remembered in this browser). Ends with the go-live checklist.
 */
import { ArrowRight, Check, Circle, CircleDashed, HelpCircle, Lock, Rocket } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusBadge, type Tone } from "@/components/ui/StatusBadge";
import { Card } from "@/components/ui/Surface";
import { useCapabilities } from "@/lib/permissions/react";
import { cn } from "@/lib/utils";
import { SETUP_STEPS, STEP_HREF, useSetupState, useSkippedSteps, type SetupStep, type StepStatus } from "./readiness";

type Shown = StepStatus | "skipped";
const TONE: Record<Shown, Tone> = { done: "success", notNeeded: "neutral", skipped: "neutral", todo: "warning", unknown: "neutral", loading: "neutral" };

export function SetupGuidePage({ orgId }: { orgId: string }) {
  const t = useTranslations("setupGuide");
  const caps = useCapabilities();
  if (!caps.has("org.settings")) {
    return (
      <div className="mx-auto max-w-3xl p-4 md:p-6">
        <EmptyState icon={<Lock />} title={t("noAccess.title")} description={t("noAccess.body")} headingLevel={1} />
      </div>
    );
  }
  return <SetupGuide orgId={orgId} />;
}

function SetupGuide({ orgId }: { orgId: string }) {
  const t = useTranslations("setupGuide");
  const state = useSetupState(orgId);
  const [skipped, setSkipped] = useSkippedSteps(orgId);
  const shown = (s: SetupStep): Shown => (state.steps[s] === "todo" && skipped.has(s) ? "skipped" : state.steps[s]);
  const handled = SETUP_STEPS.filter((s) => ["done", "notNeeded", "skipped"].includes(shown(s))).length;
  const loading = SETUP_STEPS.some((s) => state.steps[s] === "loading");

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 md:p-6">
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-semibold text-default">
          <Rocket aria-hidden className="size-6 text-muted" />
          {t("title")}
        </h1>
        <p className="mt-1 text-sm text-muted">{t("subtitle")}</p>
      </header>

      <div aria-live="polite">
        <div className="flex items-center justify-between text-sm">
          <span className="font-medium text-default">{loading ? t("checking") : t("progress", { done: handled, total: SETUP_STEPS.length })}</span>
        </div>
        <div
          role="progressbar"
          aria-label={t("progressLabel")}
          aria-valuemin={0}
          aria-valuemax={SETUP_STEPS.length}
          aria-valuenow={handled}
          className="mt-2 h-2 overflow-hidden rounded-full bg-muted"
        >
          <div className="h-full rounded-full bg-[var(--ds-brand-solid)] transition-[width]" style={{ width: `${(handled / SETUP_STEPS.length) * 100}%` }} />
        </div>
      </div>

      <ol className="space-y-3">
        {SETUP_STEPS.map((step, i) => {
          const s = shown(step);
          const icon =
            s === "done" || s === "notNeeded" ? <Check className="size-4" /> : s === "unknown" ? <HelpCircle className="size-4" /> : s === "skipped" ? <CircleDashed className="size-4" /> : <Circle className="size-4" />;
          const body = step === "profile" && s === "unknown" ? t("profileBlocked") : step === "licence" && s === "unknown" ? t("profileBlocked") : t(`steps.${step}.body`);
          return (
            <li key={step}>
              <Card>
                <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start">
                  <span
                    aria-hidden
                    className={cn(
                      "flex size-8 shrink-0 items-center justify-center rounded-full text-sm font-semibold",
                      s === "done" || s === "notNeeded" ? "bg-success-subtle text-success-fg" : "bg-subtle text-muted",
                    )}
                  >
                    {s === "todo" || s === "loading" ? i + 1 : icon}
                  </span>
                  <div className="min-w-0 flex-1">
                    <h2 className="flex flex-wrap items-center gap-2 text-base font-semibold text-default">
                      {t(`steps.${step}.title`)}
                      <StatusBadge tone={TONE[s]} label={t(`status.${s}`)} />
                    </h2>
                    <p className="mt-1 text-sm text-muted">{body}</p>
                  </div>
                  <div className="flex shrink-0 flex-wrap gap-2 sm:justify-end">
                    {s === "todo" && (
                      <Button variant="ghost" size="sm" onClick={() => setSkipped(step, true)} aria-label={t("skipLabel", { step: t(`steps.${step}.title`) })}>
                        {t("skip")}
                      </Button>
                    )}
                    {s === "skipped" && (
                      <Button variant="ghost" size="sm" onClick={() => setSkipped(step, false)} aria-label={t("unskipLabel", { step: t(`steps.${step}.title`) })}>
                        {t("unskip")}
                      </Button>
                    )}
                    {s !== "notNeeded" && (
                      <Link
                        href={`/w/${orgId}/${STEP_HREF[step]}`}
                        aria-label={t("openLabel", { step: t(`steps.${step}.title`) })}
                        className="inline-flex h-8 items-center gap-1 rounded-control border border-default bg-surface px-3 text-[13px] font-medium text-default hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                      >
                        {s === "done" ? t("review") : t("open")}
                        <ArrowRight aria-hidden className="size-4 rtl:rotate-180" />
                      </Link>
                    )}
                  </div>
                </div>
              </Card>
            </li>
          );
        })}
      </ol>

      <Card>
        <div className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
          <div className="min-w-0 flex-1">
            <h2 className="text-base font-semibold text-default">{t("goLive.title")}</h2>
            <p className="mt-1 text-sm text-muted">{t("goLive.body")}</p>
          </div>
          <Link
            href={`/w/${orgId}/onboarding/go-live`}
            className="inline-flex h-9 items-center gap-2 rounded-control bg-[var(--ds-brand-solid)] px-4 text-sm font-medium text-on-brand hover:bg-[var(--ds-brand-solid-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            <Rocket aria-hidden className="size-4" />
            {t("goLive.open")}
          </Link>
        </div>
      </Card>
    </div>
  );
}
