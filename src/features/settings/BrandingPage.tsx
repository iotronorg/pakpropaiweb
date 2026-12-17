"use client";

/**
 * SCR-ORG-101 Branding (FE-ORG-002) at /w/[orgId]/settings/branding.
 *
 * The white-label brand colour (`organizations/me/theme/` primary_color). It fills primary buttons with
 * white text, so a colour under 4.5:1 can't be saved and the nearest passing shade is offered
 * (FRONTEND_DESIGN_SYSTEM §2.6). The preview draws real components with the draft colour. The saved colour
 * is applied by the root layout for visitors on the organization's own web address (the theme is resolved
 * from the host) — never in RealTron's shared address.
 */
import { Check, Lock, Palette, RotateCcw } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, type CSSProperties } from "react";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Alert, Card, CardHeader } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { toApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { MIN_BRAND_CONTRAST, WHITE, brandTokens, contrastRatio, nearestPassingShade, normalizeHex } from "@/lib/color";
import { formatDateTime, formatNumber, type AppLocale } from "@/lib/format";
import { useCapabilities } from "@/lib/permissions/react";
import { useJustDone } from "@/lib/motion";
import { useSession } from "@/lib/session/use-session";
import { REALTRON_BRAND, useOrgTheme, useSaveOrgTheme, type OrgTheme } from "./org-api";
import { ColorField, SettingsHeader, SettingsLayout, ltr, useUnsavedWarning } from "./parts";

export function BrandingPage({ orgId }: { orgId: string }) {
  const t = useTranslations("orgBranding");
  const caps = useCapabilities();
  return (
    <SettingsLayout>
      <SettingsHeader orgId={orgId} icon={<Palette />} title={t("title")} subtitle={t("subtitle")} />
      {caps.has("org.settings") ? (
        <BrandingScreen orgId={orgId} />
      ) : (
        <EmptyState icon={<Lock />} title={t("noAccess.title")} description={t("noAccess.body")} />
      )}
    </SettingsLayout>
  );
}

function BrandingScreen({ orgId }: { orgId: string }) {
  const q = useOrgTheme(orgId);
  // The save lives here: the form is rebuilt when the theme reloads after it, and the check must outlast that.
  const save = useSaveOrgTheme(orgId);
  const justDone = useJustDone(save.isSuccess);
  if (q.isPending) return <SkeletonRows rows={8} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} variant="page" />;
  return <BrandingForm key={q.data.updated_at ?? "default"} saved={q.data} save={save} justDone={justDone} />;
}

/** The colour the workspace shows today: a saved theme that passes, else RealTron's. */
export function effectiveBrand(theme: OrgTheme): { color: string; custom: boolean; rejected: boolean } {
  const saved = normalizeHex(theme.primary_color ?? "");
  if (!theme.updated_at || !saved) return { color: REALTRON_BRAND, custom: false, rejected: false };
  if (contrastRatio(saved, WHITE) < MIN_BRAND_CONTRAST) return { color: REALTRON_BRAND, custom: false, rejected: true };
  return { color: saved, custom: saved !== REALTRON_BRAND, rejected: false };
}

/** The draft colour as `--ds-brand-*` overrides on the preview's wrapper. */
function previewVars(hex: string): CSSProperties {
  const b = brandTokens(hex);
  return { "--ds-brand-solid": b.solid, "--ds-brand-solid-hover": b.hover, "--ds-brand-subtle": b.subtle, "--ds-brand-fg": b.fg } as CSSProperties;
}

function BrandingForm({ saved, save, justDone }: { saved: OrgTheme; save: ReturnType<typeof useSaveOrgTheme>; justDone: boolean }) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("orgBranding");
  const locale = useLocale() as AppLocale;
  const timeZone = useSession().data?.timeZone ?? undefined;
  const toast = useToast();
  const current = effectiveBrand(saved);
  // A rejected (too light) saved colour is shown so it can be fixed; with nothing saved, RealTron's.
  const initial = current.rejected ? (normalizeHex(saved.primary_color) ?? REALTRON_BRAND) : current.color;
  const [draft, setDraft] = useState(initial);
  const [error, setError] = useState<string | null>(null);

  const hex = normalizeHex(draft);
  const ratio = hex ? contrastRatio(hex, WHITE) : null;
  const passes = ratio != null && ratio >= MIN_BRAND_CONTRAST;
  const suggestion = hex && !passes ? nearestPassingShade(hex) : null;
  const dirty = !!hex && hex !== initial;
  useUnsavedWarning(draft !== initial);

  const preview = hex && passes ? previewVars(hex) : undefined;

  function submit(color: string) {
    setError(null);
    // mutateAsync: the form remounts on the saved theme, and mutate() callbacks don't run once it unmounted.
    save.mutateAsync({ saved, primary: color }).then(
      () => toast({ tone: "success", title: t("saved") }),
      (e) => setError(toApiError(e).fieldError("primary_color") ?? errorMessage(e)),
    );
  }

  return (
    <>
      {current.rejected && (
        <Alert tone="warning" title={t("rejected.title")}>
          {t("rejected.body", { color: saved.primary_color })}
        </Alert>
      )}
      <Card>
        <CardHeader
          level={2}
          title={t("color.title")}
          description={t("color.body")}
          actions={<StatusBadge tone={current.custom ? "brand" : "neutral"} label={current.custom ? t("color.custom") : t("color.default")} />}
        />
        <form
          className="space-y-4 p-4"
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (hex && passes && dirty) submit(hex);
          }}
        >
          <ColorField
            label={t("color.label")}
            pickerLabel={t("color.picker")}
            error={hex ? undefined : t.rich("color.invalid", { ltr })}
            helper={
              ratio != null && (
                <span aria-live="polite">
                  <StatusBadge
                    tone={passes ? "success" : "danger"}
                    label={t(passes ? "color.passes" : "color.fails", { ratio: formatNumber(Math.floor(ratio * 10) / 10, { locale, maximumFractionDigits: 1 }) })}
                  />
                </span>
              )
            }
            value={draft}
            onChange={(v) => {
              setDraft(v);
              setError(null);
            }}
          />

          {suggestion && (
            <Alert tone="warning" title={t("color.lowTitle")}>
              <p>{t("color.lowBody", { min: formatNumber(MIN_BRAND_CONTRAST, { locale }) })}</p>
              <Button
                variant="secondary"
                size="sm"
                className="mt-2"
                icon={<span aria-hidden className="size-4 rounded-full border border-default" style={{ background: suggestion }} />}
                onClick={() => setDraft(suggestion)}
              >
                {t("color.useSuggestion", { color: suggestion })}
              </Button>
            </Alert>
          )}

          {error && <Alert tone="danger" title={t("failed")}>{error}</Alert>}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-default pt-4">
            <p className="text-sm text-muted">
              {saved.updated_at ? t("savedAt", { time: formatDateTime(saved.updated_at, { locale, timeZone, withZone: true }) }) : t("neverSaved")}
            </p>
            <div className="flex flex-wrap gap-2">
              {current.custom && (
                <Button variant="ghost" icon={<RotateCcw aria-hidden className="size-4" />} disabled={save.isPending} onClick={() => submit(REALTRON_BRAND)}>
                  {t("reset")}
                </Button>
              )}
              {draft !== initial && (
                <Button variant="secondary" disabled={save.isPending} onClick={() => setDraft(initial)}>
                  {t("discard")}
                </Button>
              )}
              <Button type="submit" loading={save.isPending} disabled={!hex || !passes || !dirty} justDone={justDone}>
                {t("save")}
              </Button>
            </div>
          </div>
        </form>
      </Card>

      <Card>
        <CardHeader level={2} title={t("preview.title")} description={passes ? t("preview.body") : t("preview.blocked")} />
        <div style={preview} className="space-y-4 p-4">
          <div className="flex flex-wrap items-center gap-3">
            <Button tabIndex={-1} aria-hidden>
              {t("preview.button")}
            </Button>
            <Button variant="link" tabIndex={-1} aria-hidden>
              {t("preview.link")}
            </Button>
            <StatusBadge tone="brand" label={t("preview.badge")} />
          </div>
          <div aria-hidden className="max-w-xs overflow-hidden rounded-card border border-default">
            {["one", "two", "three"].map((k, i) => (
              <div
                key={k}
                className={i === 0 ? "flex items-center gap-2 border-s-2 border-[var(--ds-brand-solid)] bg-brand-subtle px-3 py-2 text-sm font-medium text-brand-fg" : "flex items-center gap-2 border-s-2 border-transparent px-3 py-2 text-sm text-default"}
              >
                {i === 0 && <Check className="size-4" />}
                {t(`preview.nav.${k}`)}
              </div>
            ))}
          </div>
        </div>
      </Card>

      <p className="text-sm text-muted">{t("where")}</p>
    </>
  );
}
