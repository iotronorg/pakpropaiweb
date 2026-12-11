"use client";

/**
 * Settings hub at /w/[orgId]/settings. Lists the settings areas the member may open: organization profile,
 * branding and features (FE-ORG-002), WhatsApp (FE-ORG-003), API keys, integrations, compliance and — while deal
 * lock is on — deal payments (FE-ORG-P3), and what is still only on the legacy page (AI language, measurement,
 * notifications) — "Old version" for organization accounts that can open it, "Soon" otherwise.
 */
import { Building2, ChevronRight, KeyRound, Lock, MessageCircle, Palette, Plug, Rocket, Settings, ShieldCheck, SlidersHorizontal, ToggleRight, Wallet } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Card } from "@/components/ui/Surface";
import { useCapabilities } from "@/lib/permissions/react";
import { roleHomePath } from "@/lib/utils";
import { useSession } from "@/lib/session/use-session";

export function SettingsPage({ orgId }: { orgId: string }) {
  const t = useTranslations("settingsHub");
  const caps = useCapabilities();
  const { data: session } = useSession();
  const canWhatsApp = caps.has("whatsapp.configure");
  const canOrg = caps.has("org.settings");
  if (!canWhatsApp && !canOrg) {
    return (
      <div className="mx-auto max-w-4xl p-4 md:p-6">
        <EmptyState icon={<Lock />} title={t("noAccess.title")} description={t("noAccess.body")} headingLevel={1} />
      </div>
    );
  }
  // The legacy settings page lives under /organization, which the proxy opens to organization accounts only.
  const legacy = session && roleHomePath(session.user.accountType) === "/organization" ? "/organization/settings" : null;

  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4 md:p-6">
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-semibold text-default">
          <Settings aria-hidden className="size-6 text-muted" />
          {t("title")}
        </h1>
        <p className="mt-1 text-sm text-muted">{t("subtitle")}</p>
      </header>
      <ul className="space-y-3">
        {canOrg && (
          <>
            <li>
              <Area href={`/w/${orgId}/onboarding`} icon={<Rocket aria-hidden className="size-5" />} title={t("setup.title")} body={t("setup.body")} />
            </li>
            <li>
              <Area href={`/w/${orgId}/settings/profile`} icon={<Building2 aria-hidden className="size-5" />} title={t("profile.title")} body={t("profile.body")} />
            </li>
            <li>
              <Area href={`/w/${orgId}/settings/branding`} icon={<Palette aria-hidden className="size-5" />} title={t("branding.title")} body={t("branding.body")} />
            </li>
            <li>
              <Area href={`/w/${orgId}/settings/features`} icon={<ToggleRight aria-hidden className="size-5" />} title={t("features.title")} body={t("features.body")} />
            </li>
          </>
        )}
        {canWhatsApp && (
          <li>
            <Area href={`/w/${orgId}/settings/whatsapp`} icon={<MessageCircle aria-hidden className="size-5" />} title={t("whatsapp.title")} body={t("whatsapp.body")} />
          </li>
        )}
        {caps.has("api_keys.manage") && (
          <li>
            <Area href={`/w/${orgId}/settings/api-keys`} icon={<KeyRound aria-hidden className="size-5" />} title={t("apiKeys.title")} body={t("apiKeys.body")} />
          </li>
        )}
        {caps.has("integrations.manage") && (
          <li>
            <Area href={`/w/${orgId}/settings/integrations`} icon={<Plug aria-hidden className="size-5" />} title={t("integrations.title")} body={t("integrations.body")} />
          </li>
        )}
        {caps.has("compliance.org_view") && (
          <li>
            <Area href={`/w/${orgId}/settings/compliance`} icon={<ShieldCheck aria-hidden className="size-5" />} title={t("compliance.title")} body={t("compliance.body")} />
          </li>
        )}
        {caps.has("billing.manage") && caps.has("frozen.deal_lock") && (
          <li>
            <Area href={`/w/${orgId}/settings/payments`} icon={<Wallet aria-hidden className="size-5" />} title={t("payments.title")} body={t("payments.body")} />
          </li>
        )}
        {canOrg && (
          <li>
            <Area
              href={legacy}
              external={!!legacy}
              icon={<SlidersHorizontal aria-hidden className="size-5" />}
              title={t("organization.title")}
              body={t("organization.body")}
              badge={<StatusBadge tone="neutral" label={legacy ? t("oldVersion") : t("soon")} />}
            />
          </li>
        )}
      </ul>
    </div>
  );
}

function Area({ href, icon, title, body, badge, external }: { href: string | null; icon: ReactNode; title: string; body: string; badge?: ReactNode; external?: boolean }) {
  const inner = (
    <div className="flex items-start gap-3 p-4">
      <span className="mt-0.5 text-muted">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="flex flex-wrap items-center gap-2 text-base font-semibold text-default">
          {title}
          {badge}
        </span>
        <span className="mt-0.5 block text-sm text-muted">{body}</span>
      </span>
      {href && <ChevronRight aria-hidden className="mt-1 size-4 text-muted rtl:rotate-180" />}
    </div>
  );
  if (!href) return <Card className="opacity-80">{inner}</Card>;
  return (
    <Link
      href={href}
      prefetch={external ? false : undefined}
      className="block rounded-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      <Card interactive>{inner}</Card>
    </Link>
  );
}
