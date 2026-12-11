"use client";

/**
 * SCR-ORG-104 Features (FE-ORG-002) at /w/[orgId]/settings/features.
 *
 * One switch per organization feature flag (`organizations/me/config/`), saved at once. A flag the
 * organization changed shows "Your setting" with "Use default" (DELETE → platform value). Platform-only
 * flags (`platform_only_keys`, e.g. deal lock) can't be switched on by an organization: shown read-only,
 * resettable if the organization had switched them off. Saving refreshes the session so capabilities that
 * depend on a flag follow at once.
 */
import { Lock, RotateCcw, ToggleRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Switch } from "@/components/ui/Choice";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Card, CardHeader } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { useCapabilities } from "@/lib/permissions/react";
import { orderedFeatureKeys, useFeatureChange, useOrgFeatures, type FeatureChange, type OrgFeatures } from "./org-api";
import { SettingsHeader, SettingsLayout } from "./parts";

export function FeaturesPage({ orgId }: { orgId: string }) {
  const t = useTranslations("orgFeatures");
  const caps = useCapabilities();
  return (
    <SettingsLayout>
      <SettingsHeader orgId={orgId} icon={<ToggleRight />} title={t("title")} subtitle={t("subtitle")} />
      {caps.has("org.settings") ? (
        <FeaturesScreen orgId={orgId} />
      ) : (
        <EmptyState icon={<Lock />} title={t("noAccess.title")} description={t("noAccess.body")} />
      )}
    </SettingsLayout>
  );
}

function FeaturesScreen({ orgId }: { orgId: string }) {
  const t = useTranslations("orgFeatures");
  const q = useOrgFeatures(orgId);
  const change = useFeatureChange(orgId);
  if (q.isPending) return <SkeletonRows rows={10} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} variant="page" />;
  if ("blocked" in q.data) return <EmptyState icon={<Lock />} title={t("blocked.title")} description={t("blocked.body")} />;
  return <FeatureList config={q.data.config} change={change} />;
}

/** "feature_voice_messages" → "Voice messages" for keys this version doesn't know yet. */
const humanize = (key: string) => {
  const s = key.replace(/^feature_/, "").replace(/_/g, " ");
  return s.charAt(0).toUpperCase() + s.slice(1);
};

/**
 * The switch list, also used by the platform console for any organization (FE-ADMIN-003): the caller
 * passes the mutation for its endpoint (same payloads, same platform-only rule).
 */
export function FeatureList({
  config,
  change,
  labels,
}: {
  config: OrgFeatures;
  change: FeatureChange;
  /** Wording for someone who isn't the organization (the platform console). */
  labels?: { title: string; body: string; overridden: string };
}) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("orgFeatures");
  const toast = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const keys = orderedFeatureKeys(config);

  function run(key: string, payload: { key: string; value: boolean } | { key: string; reset: true }, done: string) {
    setBusy(key);
    change.mutate(payload, {
      onSuccess: () => toast({ tone: "success", title: done }),
      onError: (e) => toast({ tone: "error", title: t("failed"), description: errorMessage(e) }),
      onSettled: () => setBusy(null),
    });
  }

  return (
    <Card>
      <CardHeader level={2} title={labels?.title ?? t("list.title")} description={labels?.body ?? t("list.body")} />
      <ul className="divide-y divide-[var(--ds-border-default)]">
        {keys.map((key) => {
          const on = config.features[key] === true;
          const overridden = config.overrides.includes(key);
          const platformOnly = config.platform_only_keys.includes(key);
          const label = t.has(`keys.${key}.label`) ? t(`keys.${key}.label`) : humanize(key);
          const description = t.has(`keys.${key}.body`) ? t(`keys.${key}.body`) : undefined;
          return (
            <li key={key} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 flex-1">
                <Switch
                  label={
                    <span className="inline-flex flex-wrap items-center gap-2 font-medium">
                      {label}
                      {platformOnly ? (
                        <StatusBadge tone="neutral" label={t("platformOnly")} />
                      ) : overridden ? (
                        <StatusBadge tone="brand" label={labels?.overridden ?? t("yourSetting")} />
                      ) : (
                        <StatusBadge tone="neutral" label={t("default")} />
                      )}
                    </span>
                  }
                  description={platformOnly ? `${description ? `${description} ` : ""}${t("platformOnlyBody")}` : description}
                  checked={on}
                  disabled={busy !== null || (platformOnly && !on)}
                  onCheckedChange={(next) => run(key, { key, value: next }, next ? t("turnedOn", { feature: label }) : t("turnedOff", { feature: label }))}
                />
              </div>
              {overridden && (
                <Button
                  variant="ghost"
                  size="sm"
                  className="self-start sm:mt-1"
                  icon={<RotateCcw aria-hidden className="size-4" />}
                  loading={busy === key && change.isPending}
                  disabled={busy !== null}
                  aria-label={t("resetLabel", { feature: label })}
                  onClick={() => run(key, { key, reset: true }, t("resetDone", { feature: label }))}
                >
                  {t("reset")}
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
