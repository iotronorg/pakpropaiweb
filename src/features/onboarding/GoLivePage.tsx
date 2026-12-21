"use client";

/**
 * SCR-ORG-003 go-live checklist (FE-ORG-006) at /w/[orgId]/onboarding/go-live. Readiness per item with a
 * link to fix it, then the WhatsApp going-live card (provisioning start / progress / retry, FE-ORG-003).
 * Only the WhatsApp Business Account ID and access token are required by the backend; the rest are
 * recommendations, shown as a warning before going live. A test message's delivery can't be confirmed
 * (FBG-069), so that item is a manual reminder.
 */
import { AlertTriangle, ArrowLeft, Check, HelpCircle, Info, Lock, Rocket } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { EmptyState } from "@/components/ui/EmptyState";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { StatusBadge, type Tone } from "@/components/ui/StatusBadge";
import { Alert, Card, CardHeader } from "@/components/ui/Surface";
import { WhatsAppGoLiveCard } from "@/features/settings";
import { useCapabilities } from "@/lib/permissions/react";
import { canStartGoLive, useSetupState } from "./readiness";

type ItemState = "done" | "todo" | "manual" | "unknown" | "loading";
const TONE: Record<ItemState, Tone> = { done: "success", todo: "warning", manual: "info", unknown: "neutral", loading: "neutral" };
const ICON: Record<ItemState, ReactNode> = {
  done: <Check className="size-4 text-success-fg" />,
  todo: <AlertTriangle className="size-4 text-warning-fg" />,
  manual: <Info className="size-4 text-info-fg" />,
  unknown: <HelpCircle className="size-4 text-muted" />,
  loading: <HelpCircle className="size-4 text-muted" />,
};

export function GoLivePage({ orgId }: { orgId: string }) {
  const t = useTranslations("goLiveChecklist");
  const caps = useCapabilities();
  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 md:p-6">
      <header>
        <Link
          href={`/w/${orgId}/onboarding`}
          className="mb-2 inline-flex items-center gap-1 text-sm text-muted hover:text-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
          {t("back")}
        </Link>
        <h1 className="flex items-center gap-2 text-2xl font-semibold text-default">
          <Rocket aria-hidden className="size-6 text-muted" />
          {t("title")}
        </h1>
        <p className="mt-1 text-sm text-muted">{t("subtitle")}</p>
      </header>
      {caps.has("org.settings") ? (
        <Checklist orgId={orgId} />
      ) : (
        <EmptyState icon={<Lock />} title={t("noAccess.title")} description={t("noAccess.body")} />
      )}
    </div>
  );
}

function Checklist({ orgId }: { orgId: string }) {
  const t = useTranslations("goLiveChecklist");
  const s = useSetupState(orgId);
  const state = (st: "loading" | "unknown" | "ok", ok: boolean): ItemState => (st === "ok" ? (ok ? "done" : "todo") : st);
  const items: { key: string; state: ItemState; href?: string; required?: boolean; detail?: string }[] = [
    { key: "credentials", required: true, state: state(s.waState, canStartGoLive(s.wa)), href: "settings/whatsapp" },
    { key: "webhook", state: state(s.waState, !!s.wa?.webhook_verified_at), href: "settings/whatsapp" },
    { key: "testMessage", state: "manual", href: "settings/whatsapp" },
    { key: "agents", state: state(s.teamState, (s.receivingAgents ?? 0) > 0), href: "routing", detail: s.receivingAgents != null ? t("agentsCount", { count: s.receivingAgents }) : undefined },
    { key: "listing", state: state(s.publishedState, (s.published ?? 0) > 0), href: s.published ? "listings" : "listings/new", detail: s.published != null ? t("listingCount", { count: s.published }) : undefined },
    { key: "plan", state: state(s.planState, !!s.plan), detail: s.plan ? t("planName", { plan: t.has(`plans.${s.plan}`) ? t(`plans.${s.plan}`) : s.plan }) : undefined },
  ];
  const missingRecommended = items.filter((i) => !i.required && i.state === "todo").length;
  const mode = s.provisioning.data?.operational_mode ?? "sandbox";

  return (
    <>
      <Card>
        <CardHeader level={2} title={t("listTitle")} description={t("listBody")} />
        <ul className="divide-y divide-[var(--ds-border-default)]">
          {items.map((i) => (
            <li key={i.key} className="flex items-start gap-3 px-4 py-3">
              <span aria-hidden className="mt-0.5">{ICON[i.state]}</span>
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-default">
                  {t(`items.${i.key}.title`)}
                  {i.required && <StatusBadge tone="neutral" label={t("required")} />}
                  <StatusBadge tone={TONE[i.state]} label={t(`state.${i.state}`)} />
                </p>
                <p className="mt-0.5 text-sm text-muted">
                  {i.detail ? `${i.detail} · ` : ""}
                  {t(`items.${i.key}.body`)}
                </p>
              </div>
              {i.href && i.state !== "done" && (
                <Link
                  href={`/w/${orgId}/${i.href}`}
                  aria-label={t("fixLabel", { item: t(`items.${i.key}.title`) })}
                  className="shrink-0 rounded-control text-sm font-medium text-[var(--ds-brand-fg)] underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                >
                  {i.state === "manual" ? t("open") : t("fix")}
                </Link>
              )}
            </li>
          ))}
        </ul>
      </Card>

      {missingRecommended > 0 && mode !== "production" && (
        <Alert tone="warning" title={t("warnTitle", { count: missingRecommended })}>
          {t("warnBody")}
        </Alert>
      )}

      {s.waState === "loading" ? (
        <SkeletonRows rows={3} />
      ) : s.wa ? (
        <WhatsAppGoLiveCard orgId={orgId} config={s.wa} />
      ) : (
        <Alert tone="info" title={t("noWhatsApp")}>
          {t("noWhatsAppBody")}
        </Alert>
      )}
    </>
  );
}
