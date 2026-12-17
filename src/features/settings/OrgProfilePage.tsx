"use client";

/**
 * SCR-ORG-100 Organization profile (FE-ORG-002) at /w/[orgId]/settings/profile, with the agency licence
 * (SCR-ORG-105) and the logo + colour used on property reports.
 *
 * One form for the text fields (changed fields only, client checks = backend checks, server field errors on
 * the fields, unsaved-changes prompt); the logo is uploaded / removed at once. Market, organization type
 * and time zone are read-only. `organizations/me/` only serves the owner on a developer account (FBG-072):
 * anyone else gets an explanation instead of the form — and never another organization's profile.
 */
import { Building2, ImagePlus, Lock, Trash2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { RadioGroup } from "@/components/ui/Choice";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Input, Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Alert, Card, CardHeader } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { toApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { licenceLabelKey, marketName, useMarketConfig } from "@/lib/market/api";
import { useCapabilities } from "@/lib/permissions/react";
import { useJustDone } from "@/lib/motion";
import { cn } from "@/lib/utils";
import {
  CITY_MAX,
  LANGUAGES,
  LICENCE_MAX,
  LOGO_TYPES,
  MEASUREMENT_SYSTEMS,
  NAME_MAX,
  PROFILE_FIELDS,
  logoFileProblem,
  mediaSrc,
  profileDiff,
  profileProblems,
  toOrgProfileDraft,
  useOrgProfile,
  useSaveOrgProfile,
  useUploadOrgLogo,
  type OrgProfile,
  type OrgProfileDraft,
  type ProfileField,
} from "./org-api";
import { ColorField, SettingsHeader, SettingsLayout, ltr, useUnsavedWarning } from "./parts";

export function OrgProfilePage({ orgId }: { orgId: string }) {
  const t = useTranslations("orgProfile");
  const caps = useCapabilities();
  return (
    <SettingsLayout>
      <SettingsHeader orgId={orgId} icon={<Building2 />} title={t("title")} subtitle={t("subtitle")} />
      {caps.has("org.settings") ? (
        <ProfileScreen orgId={orgId} />
      ) : (
        <EmptyState icon={<Lock />} title={t("noAccess.title")} description={t("noAccess.body")} />
      )}
    </SettingsLayout>
  );
}

function ProfileScreen({ orgId }: { orgId: string }) {
  const t = useTranslations("orgProfile");
  const q = useOrgProfile(orgId);
  // The save lives here: the form is rebuilt when the profile reloads after it, and the check must outlast that.
  const save = useSaveOrgProfile(orgId);
  const justDone = useJustDone(save.isSuccess);
  if (q.isPending) return <SkeletonRows rows={12} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} variant="page" />;
  if ("blocked" in q.data) {
    return <EmptyState icon={<Lock />} title={t(`blocked.${q.data.blocked}.title`)} description={t(`blocked.${q.data.blocked}.body`)} />;
  }
  const profile = q.data.profile;
  return (
    <>
      <LogoCard orgId={orgId} profile={profile} />
      {/* Keyed by the saved data so a save (or refetch) starts a clean form. */}
      <ProfileForm key={profile.updated_at ?? q.dataUpdatedAt} saved={profile} save={save} justDone={justDone} />
    </>
  );
}

/* ── Form ────────────────────────────────────────────────────────────────── */

function ProfileForm({ saved, save, justDone }: { saved: OrgProfile; save: ReturnType<typeof useSaveOrgProfile>; justDone: boolean }) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("orgProfile");
  const root = useTranslations();
  const locale = useLocale();
  const toast = useToast();
  const market = useMarketConfig(saved.country);
  const licenceRule = market.licence?.fields.find((f) => f.kind === "org") ?? null;
  // Only the fields this market uses are compared and sent (the licence only where the market has a rule).
  const fields = useMemo(() => PROFILE_FIELDS.filter((k) => k !== "license_number" || licenceRule), [licenceRule]);
  const initial = useMemo(() => toOrgProfileDraft(saved), [saved]);
  const [draft, setDraft] = useState<OrgProfileDraft>(initial);
  const [serverErrors, setServerErrors] = useState<Partial<Record<string, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [tried, setTried] = useState(false);

  const name = marketName(market.code, market.name, locale);
  const licenceKey = licenceRule && locale !== "en" ? licenceLabelKey(market.code, licenceRule.kind) : null;
  const licenceLabel = licenceKey && root.has(licenceKey as never) ? root(licenceKey as never) : (licenceRule?.label ?? "");
  const problems = profileProblems(draft, licenceRule);
  const changes = profileDiff(saved, draft, fields);
  const dirty = Object.keys(changes).length > 0;
  const blocked = fields.some((k) => problems[k]);
  useUnsavedWarning(dirty);

  const set = (k: ProfileField, v: string) => {
    setDraft((d) => ({ ...d, [k]: v }));
    setServerErrors(({ [k]: _gone, ...rest }) => (void _gone, rest));
  };

  // A field's own problem shows once it was touched (differs from saved) or a save was tried.
  const err = (k: ProfileField): ReactNode => {
    const p = problems[k];
    if (p && (tried || k in changes)) {
      if (p === "licence" && licenceRule) return t("licence.invalid", { label: licenceLabel, example: licenceRule.example });
      return t.rich(`problem.${p}`, { max: k === "name" ? NAME_MAX : k === "city" ? CITY_MAX : LICENCE_MAX, ltr });
    }
    return serverErrors[k];
  };

  function submit() {
    setTried(true);
    if (!dirty || blocked) return;
    setFormError(null);
    // mutateAsync: the form remounts on the saved data, and mutate() callbacks don't run once it unmounted.
    save.mutateAsync(changes).then(
      () => toast({ tone: "success", title: t("saved") }),
      (e) => {
        const apiErr = toApiError(e);
        const byField = Object.fromEntries(Object.entries(apiErr.fields).map(([k, v]) => [k, v[0] ?? ""]));
        setServerErrors(byField);
        setFormError(Object.keys(byField).some((k) => (PROFILE_FIELDS as readonly string[]).includes(k)) ? null : errorMessage(e));
      },
    );
  }

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <Card>
        <CardHeader level={2} title={t("details.title")} description={t("details.body")} />
        <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2">
          <Field label={t("name.label")} required error={err("name")} className="sm:col-span-2">
            <Input autoComplete="organization" maxLength={NAME_MAX + 20} value={draft.name} onChange={(e) => set("name", e.target.value)} />
          </Field>
          <Field label={t("phone.label")} helper={t.rich("phone.help", { ltr })} error={err("phone")}>
            <Input dir="ltr" type="tel" inputMode="tel" autoComplete="tel" placeholder="+971 4 123 4567" value={draft.phone} onChange={(e) => set("phone", e.target.value)} />
          </Field>
          <Field label={t("email.label")} error={err("email")}>
            <Input dir="ltr" type="email" autoComplete="email" value={draft.email} onChange={(e) => set("email", e.target.value)} />
          </Field>
          <Field label={t("website.label")} helper={t("website.help")} error={err("website")}>
            <Input dir="ltr" type="url" inputMode="url" autoComplete="url" placeholder="https://" value={draft.website} onChange={(e) => set("website", e.target.value)} />
          </Field>
          <Field label={t("city.label")} error={err("city")}>
            <Input autoComplete="address-level2" value={draft.city} onChange={(e) => set("city", e.target.value)} />
          </Field>
          <Field label={t("address.label")} error={err("address")} className="sm:col-span-2">
            <Textarea rows={2} autoComplete="street-address" value={draft.address} onChange={(e) => set("address", e.target.value)} />
          </Field>
        </div>
      </Card>

      <Card>
        <CardHeader level={2} title={t("market.title")} description={t("market.body")} />
        <div className="space-y-4 p-4">
          <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-3">
            <Fact label={t("market.market")}>
              {name} <span className="text-muted">({saved.country})</span>
            </Fact>
            <Fact label={t("market.timeZone")}>
              <bdi dir="ltr">{market.timeZone}</bdi>
            </Fact>
            <Fact label={t("market.type")}>{t.has(`orgType.${saved.org_type}`) ? t(`orgType.${saved.org_type}`) : saved.org_type}</Fact>
          </dl>
          <p className="text-xs text-muted">{t("market.readOnly")}</p>
          <Field label={t("language.label")} helper={t("language.help")} error={err("language")} className="max-w-xs">
            <Select
              value={draft.language}
              onValueChange={(v) => set("language", v)}
              options={LANGUAGES.map((l) => ({ value: l, label: t(`language.${l}`) }))}
            />
          </Field>
          <fieldset>
            <legend className="mb-1 text-sm font-medium text-default">{t("measurement.label")}</legend>
            <p className="mb-2 text-xs text-muted">{t("measurement.help")}</p>
            <RadioGroup
              name="measurement_system"
              value={draft.measurement_system}
              onValueChange={(v) => set("measurement_system", v)}
              options={MEASUREMENT_SYSTEMS.map((m) => ({ value: m, label: t(`measurement.${m}`), description: t(`measurement.${m}Body`) }))}
            />
            {err("measurement_system") && <p className="mt-1 text-sm text-danger-fg">{err("measurement_system")}</p>}
          </fieldset>
        </div>
      </Card>

      {licenceRule && (
        <Card>
          <CardHeader
            level={2}
            title={t("licence.title")}
            description={t("licence.body", { market: name })}
            actions={market.licence?.required_for_publish ? <StatusBadge tone="warning" label={t("licence.required")} /> : undefined}
          />
          <div className="p-4">
            <Field label={licenceLabel} helper={t("licence.help", { example: licenceRule.example })} error={err("license_number")} className="max-w-xs">
              <Input dir="ltr" autoComplete="off" spellCheck={false} className="font-mono" value={draft.license_number} onChange={(e) => set("license_number", e.target.value)} />
            </Field>
          </div>
        </Card>
      )}

      <Card>
        <CardHeader level={2} title={t("report.title")} description={t("report.body")} />
        <div className="p-4">
          <ColorField
            label={t("report.color")}
            pickerLabel={t("report.picker")}
            helper={t.rich("report.colorHelp", { ltr })}
            error={err("brand_color")}
            value={draft.brand_color}
            onChange={(v) => set("brand_color", v)}
          />
        </div>
      </Card>

      {formError && <Alert tone="danger" title={t("failed")}>{formError}</Alert>}

      <div className="sticky bottom-0 z-10 -mx-4 border-t border-default bg-surface/95 px-4 py-3 backdrop-blur md:static md:mx-0 md:rounded-card md:border md:bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className={cn("text-sm", dirty ? "font-medium text-default" : "text-muted")} aria-live="polite">
            {dirty ? t("unsaved") : t("upToDate")}
          </p>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              disabled={!dirty || save.isPending}
              onClick={() => {
                setDraft(initial);
                setServerErrors({});
                setFormError(null);
                setTried(false);
              }}
            >
              {t("discard")}
            </Button>
            <Button type="submit" loading={save.isPending} disabled={!dirty} justDone={justDone}>
              {t("save")}
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 text-default">{children}</dd>
    </div>
  );
}

/* ── Logo ────────────────────────────────────────────────────────────────── */

function LogoCard({ orgId, profile }: { orgId: string; profile: OrgProfile }) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("orgProfile.logo");
  const toast = useToast();
  const upload = useUploadOrgLogo(orgId);
  const save = useSaveOrgProfile(orgId);
  const input = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const src = mediaSrc(profile.logo);

  function pick(file: File | undefined) {
    if (!file) return;
    const p = logoFileProblem(file);
    if (p) {
      setProblem(t(`problem.${p}`));
      return;
    }
    setProblem(null);
    upload.mutate(file, {
      onSuccess: () => toast({ tone: "success", title: t("uploaded") }),
      onError: (e) => {
        const err = toApiError(e);
        setProblem(err.fieldError("logo") ?? errorMessage(e));
      },
    });
  }

  return (
    <Card>
      <CardHeader level={2} title={t("title")} description={t("body")} />
      <div className="flex flex-wrap items-center gap-4 p-4">
        <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-card border border-default bg-subtle">
          {src ? (
            // eslint-disable-next-line @next/next/no-img-element -- backend media host varies per deployment
            <img src={src} alt={t("alt", { name: profile.name })} className="size-full object-contain" />
          ) : (
            <Building2 aria-hidden className="size-8 text-subtle" />
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" icon={<ImagePlus aria-hidden className="size-4" />} loading={upload.isPending} onClick={() => input.current?.click()}>
              {src ? t("replace") : t("upload")}
            </Button>
            {src && (
              <Button variant="ghost" icon={<Trash2 aria-hidden className="size-4" />} disabled={upload.isPending || save.isPending} onClick={() => setConfirmRemove(true)}>
                {t("remove")}
              </Button>
            )}
          </div>
          <p className="text-xs text-muted">{t("help")}</p>
          <input
            ref={input}
            type="file"
            accept={LOGO_TYPES.join(",")}
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            onChange={(e) => {
              pick(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <div aria-live="polite">{problem && <Alert tone="danger" title={t("failed")}>{problem}</Alert>}</div>
        </div>
      </div>
      <ConfirmDialog
        open={confirmRemove}
        onOpenChange={setConfirmRemove}
        title={t("removeTitle")}
        description={t("removeBody")}
        confirmLabel={t("remove")}
        cancelLabel={t("cancel")}
        destructive
        onConfirm={() =>
          save
            .mutateAsync({ logo: null })
            .then(() => toast({ tone: "success", title: t("removed") }))
            .catch((e) => toast({ tone: "error", title: t("failed"), description: errorMessage(e) }))
        }
      />
    </Card>
  );
}
