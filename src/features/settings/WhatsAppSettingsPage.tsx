"use client";

/**
 * SCR-ORG-102 WhatsApp settings (FE-ORG-003 part 1) at /w/[orgId]/settings/whatsapp.
 *
 * Overview (connection state, number, webhook, sandbox/live) with Verify connection and Send test
 * message; the integration on/off switch (saved at once, turning off asks first); connection details form
 * (secrets are write-only: typing replaces, leaving empty keeps); business profile (greeting, category —
 * the fields the backend uses) with Send to Meta; going live (provisioning start / progress / retry); setup
 * guide with this deployment's webhook URL. Owner and org admin only (`whatsapp.configure`, FBG-047).
 */
import { ArrowLeft, Check, ChevronDown, Copy, Lock, MessageCircle, X } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { RadioGroup, Switch } from "@/components/ui/Choice";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Input, Textarea } from "@/components/ui/Input";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { StatusBadge, type Tone } from "@/components/ui/StatusBadge";
import { Alert, Card, CardHeader } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { toApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { formatDateTime, formatNumber, formatPhone } from "@/lib/format";
import type { AppLocale } from "@/lib/format";
import { useJustDone } from "@/lib/motion";
import { useCapabilities } from "@/lib/permissions/react";
import { useSession } from "@/lib/session/use-session";
import { cn } from "@/lib/utils";
import {
  CONNECTION_FIELDS,
  GREETING_MAX,
  SECRET_FIELDS,
  VERTICALS,
  connectionDiff,
  connectionState,
  displayPhoneMangled,
  isSecretSet,
  savedDisplayPhone,
  isUpstreamFailure,
  numberProblem,
  profilePayload,
  sameProfile,
  toConnectionDraft,
  toProfileDraft,
  useProvisioning,
  useProvisioningAction,
  useSaveWaConfig,
  useSendTestMessage,
  useSyncProfile,
  useVerifyConnection,
  useWaConfig,
  validDisplayPhone,
  validNumericId,
  type ConnectionDraft,
  type ConnectionState,
  type ProfileDraft,
  type ProvisioningRecord,
  type WaConfig,
} from "./whatsapp-api";

export function WhatsAppSettingsPage({ orgId }: { orgId: string }) {
  const t = useTranslations("waSettings");
  const caps = useCapabilities();
  if (!caps.has("whatsapp.configure")) {
    return (
      <div className="mx-auto max-w-4xl p-4 md:p-6">
        <EmptyState icon={<Lock />} title={t("noAccess.title")} description={t("noAccess.body")} headingLevel={1} />
      </div>
    );
  }
  return <WhatsAppScreen orgId={orgId} />;
}

function useFmt() {
  const locale = useLocale() as AppLocale;
  const timeZone = useSession().data?.timeZone ?? undefined;
  return (v: string | null | undefined) => formatDateTime(v, { locale, timeZone, withZone: true });
}

function WhatsAppScreen({ orgId }: { orgId: string }) {
  const t = useTranslations("waSettings");
  const config = useWaConfig(orgId);
  // The two forms' saves live here: each form is rebuilt when the config reloads after a save, and the
  // check must outlast that. One mutation each, so only the form that saved shows it.
  const connectionSave = useSaveWaConfig(orgId);
  const connectionDone = useJustDone(connectionSave.isSuccess);
  const profileSave = useSaveWaConfig(orgId);
  const profileDone = useJustDone(profileSave.isSuccess);
  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4 md:p-6">
      <header>
        <Link
          href={`/w/${orgId}/settings`}
          className="mb-2 inline-flex items-center gap-1 text-sm text-muted hover:text-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
          {t("back")}
        </Link>
        <h1 className="flex items-center gap-2 text-2xl font-semibold text-default">
          <MessageCircle aria-hidden className="size-6 text-muted" />
          {t("title")}
        </h1>
        <p className="mt-1 text-sm text-muted">{t("subtitle")}</p>
      </header>
      {config.isPending ? (
        <SkeletonRows rows={10} />
      ) : config.error ? (
        <ErrorState error={config.error} onRetry={() => config.refetch()} variant="page" />
      ) : (
        <>
          <Overview orgId={orgId} config={config.data} />
          <IntegrationSwitch orgId={orgId} config={config.data} />
          {/* Keyed by the saved data's time so a save (or refetch) starts a clean form. */}
          <ConnectionForm key={`c${config.dataUpdatedAt}`} saved={config.data} save={connectionSave} justDone={connectionDone} />
          <ProfileForm key={`p${config.dataUpdatedAt}`} saved={config.data} save={profileSave} justDone={profileDone} />
          <GoLive orgId={orgId} config={config.data} />
          <SetupGuide />
        </>
      )}
    </div>
  );
}

/* ── Overview ────────────────────────────────────────────────────────────── */

const STATE_TONE: Record<ConnectionState, Tone> = {
  not_configured: "neutral",
  missing_credentials: "warning",
  inactive: "warning",
  number_unconfirmed: "warning",
  webhook_unverified: "warning",
  connected: "success",
};

function Overview({ orgId, config }: { orgId: string; config: WaConfig }) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("waSettings");
  const fmt = useFmt();
  const phone = useSession().data?.user.phone ?? "";
  const verify = useVerifyConnection(orgId);
  const test = useSendTestMessage();
  const provisioning = useProvisioning(orgId);
  const state = connectionState(config);
  const hasCredentials = !!config.phone_number_id && isSecretSet(config.access_token);
  const mode = provisioning.data?.operational_mode;
  const problem = verify.isError ? numberProblem(verify.error) : null;

  return (
    <Card>
      <CardHeader level={2} title={t("overview.title")} actions={<StatusBadge tone={STATE_TONE[state]} label={t(`state.${state}`)} />} />
      <div className="space-y-4 p-4">
        <p className="text-sm text-default">{t(`state.${state}Body`)}</p>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-2">
          <Fact label={t("overview.number")}>
            {savedDisplayPhone(config) ? <bdi dir="ltr">{formatPhone(savedDisplayPhone(config))}</bdi> : t("overview.none")}
          </Fact>
          <Fact label={t("overview.webhook")}>
            {config.webhook_verified_at ? t("overview.webhookAt", { time: fmt(config.webhook_verified_at) }) : t("overview.webhookNever")}
          </Fact>
          <Fact label={t("overview.mode")}>
            {provisioning.isPending ? "…" : t(`mode.${mode && ["provisioning", "production", "failed"].includes(mode) ? mode : "sandbox"}`)}
          </Fact>
        </dl>

        <div className="flex flex-wrap gap-2 border-t border-default pt-4">
          <Button
            variant="secondary"
            loading={verify.isPending}
            disabled={!hasCredentials}
            onClick={() => {
              test.reset();
              verify.mutate();
            }}
          >
            {t("overview.verify")}
          </Button>
          <Button
            variant="secondary"
            loading={test.isPending}
            disabled={!hasCredentials || !phone}
            onClick={() => {
              verify.reset();
              test.mutate();
            }}
          >
            {t("overview.test")}
          </Button>
        </div>
        <p className="text-xs text-muted">
          {!hasCredentials
            ? t("overview.needCredentials")
            : phone
              ? t.rich("overview.testTo", { phone: () => <bdi dir="ltr">{formatPhone(phone)}</bdi> })
              : t("overview.noPhone")}
        </p>

        <div aria-live="polite">
          {verify.isSuccess && (
            <Alert tone={verify.data.ok ? "success" : "danger"} title={verify.data.ok ? t("overview.verifyOk") : t("overview.verifyFailed")}>
              {!verify.data.ok ? verify.data.detail : verify.data.receives_messages === false ? t("overview.verifyOkNoNumber") : t("overview.verifyOkBody")}
            </Alert>
          )}
          {verify.isError && (
            <Alert tone="danger" title={t("overview.verifyFailed")}>
              {isUpstreamFailure(verify.error) ? t("overview.metaUnreachable") : problem ? t(`overview.numberProblem.${problem}`) : errorMessage(verify.error)}
            </Alert>
          )}
          {test.isSuccess && (
            <Alert tone="success" title={t("overview.testSent")}>
              {t("overview.testSentBody")}
            </Alert>
          )}
          {test.isError && (
            <Alert tone="danger" title={t("overview.testFailed")}>
              {isUpstreamFailure(test.error) ? t("overview.testUpstream") : errorMessage(test.error)}
            </Alert>
          )}
        </div>
      </div>
    </Card>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 text-default">{children}</dd>
    </div>
  );
}

/* ── Integration switch (saved at once) ──────────────────────────────────
 * AI and automatic replies follow the backend's rules (FBG-066): no automatic replies means no AI either.
 */

function IntegrationSwitch({ orgId, config }: { orgId: string; config: WaConfig }) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("waSettings.switch");
  const toast = useToast();
  const save = useSaveWaConfig(orgId);
  const [confirmOff, setConfirmOff] = useState(false);

  const apply = (value: boolean) =>
    save.mutateAsync({ is_active: value }).then(() => toast({ tone: "success", title: value ? t("onToast") : t("offToast") }));

  const setReply = (key: "ai_enabled" | "auto_reply_enabled", value: boolean) =>
    save
      .mutateAsync({ [key]: value })
      .then(() => toast({ tone: "success", title: t(`${key === "ai_enabled" ? "ai" : "auto"}.${value ? "on" : "off"}`) }))
      .catch((e) => toast({ tone: "error", title: t("failed"), description: errorMessage(e) }));

  return (
    <Card>
      <div className="px-4 py-2">
        <Switch
          className="py-2 md:py-2"
          label={<span className="font-medium">{t("label")}</span>}
          description={t("body")}
          checked={config.is_active}
          disabled={save.isPending}
          onCheckedChange={(next) => {
            if (next) apply(true).catch((e) => toast({ tone: "error", title: t("failed"), description: errorMessage(e) }));
            else setConfirmOff(true);
          }}
        />
      </div>
      <div className="border-t border-default px-4 py-2">
        <Switch
          className="py-2 md:py-2"
          label={<span className="font-medium">{t("auto.label")}</span>}
          description={t("auto.body")}
          checked={config.auto_reply_enabled}
          disabled={save.isPending}
          onCheckedChange={(v) => setReply("auto_reply_enabled", v)}
        />
      </div>
      <div className="border-t border-default px-4 py-2">
        <Switch
          className="py-2 md:py-2"
          label={<span className="font-medium">{t("ai.label")}</span>}
          description={config.auto_reply_enabled ? t("ai.body") : t("ai.needsAuto")}
          checked={config.ai_enabled && config.auto_reply_enabled}
          disabled={save.isPending || !config.auto_reply_enabled}
          onCheckedChange={(v) => setReply("ai_enabled", v)}
        />
      </div>
      <ConfirmDialog
        open={confirmOff}
        onOpenChange={setConfirmOff}
        title={t("confirmTitle")}
        description={t("confirmBody")}
        confirmLabel={t("turnOff")}
        cancelLabel={t("cancel")}
        destructive
        onConfirm={() => apply(false)}
      />
    </Card>
  );
}

/* ── Connection details ──────────────────────────────────────────────────── */

type FormSave = { save: ReturnType<typeof useSaveWaConfig>; justDone: boolean };

function ConnectionForm({ saved, save, justDone }: { saved: WaConfig } & FormSave) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("waSettings.connection");
  const toast = useToast();
  const initial = useMemo(() => toConnectionDraft(saved), [saved]);
  const [draft, setDraft] = useState<ConnectionDraft>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const local: Record<string, string> = {};
  if (!validDisplayPhone(draft.display_phone)) local.display_phone = t("display_phone.invalid");
  for (const k of ["phone_number_id", "waba_id", "app_id"] as const) if (!validNumericId(draft[k])) local[k] = t("idInvalid");
  const changes = connectionDiff(saved, draft);
  const dirty = Object.keys(changes).length > 0;
  const blocked = Object.keys(local).length > 0;

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const set = (k: keyof ConnectionDraft, v: string) => {
    setDraft((d) => ({ ...d, [k]: v }));
    setErrors(({ [k]: _gone, ...rest }) => (void _gone, rest));
  };

  function submit() {
    if (!dirty || blocked) return;
    setFormError(null);
    const payload = { ...changes };
    if (payload.display_phone) payload.display_phone = payload.display_phone.replace(/[\s-]/g, "");
    save.mutate(payload, {
      onSuccess: () => toast({ tone: "success", title: t("saved") }),
      onError: (e) => {
        const err = toApiError(e);
        const fields = Object.fromEntries(Object.entries(err.fields).map(([k, v]) => [k, v[0] ?? ""]));
        setErrors(fields);
        const known: string[] = [...CONNECTION_FIELDS, ...SECRET_FIELDS];
        setFormError(Object.keys(fields).some((k) => known.includes(k)) ? null : errorMessage(e));
      },
    });
  }

  const err = (k: string) => local[k] ?? errors[k];

  return (
    <Card>
      <CardHeader level={2} title={t("title")} description={t("body")} />
      <form
        className="space-y-4 p-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field
            label={t("display_phone.label")}
            helper={displayPhoneMangled(saved) && !draft.display_phone ? t("display_phone.mangled") : t("display_phone.help")}
            error={err("display_phone")}
          >
            <Input dir="ltr" inputMode="tel" autoComplete="off" value={draft.display_phone} placeholder="+923001234567" onChange={(e) => set("display_phone", e.target.value)} />
          </Field>
          <Field label={t("phone_number_id.label")} helper={t("phone_number_id.help")} error={err("phone_number_id")}>
            <Input dir="ltr" inputMode="numeric" autoComplete="off" className="font-mono" value={draft.phone_number_id} onChange={(e) => set("phone_number_id", e.target.value)} />
          </Field>
          <Field label={t("waba_id.label")} helper={t("waba_id.help")} error={err("waba_id")}>
            <Input dir="ltr" inputMode="numeric" autoComplete="off" className="font-mono" value={draft.waba_id} onChange={(e) => set("waba_id", e.target.value)} />
          </Field>
          <Field label={t("app_id.label")} helper={t("app_id.help")} error={err("app_id")}>
            <Input dir="ltr" inputMode="numeric" autoComplete="off" className="font-mono" value={draft.app_id} onChange={(e) => set("app_id", e.target.value)} />
          </Field>
        </div>

        <fieldset className="space-y-4 rounded-card border border-default p-4">
          <legend className="px-1 text-sm font-medium text-default">{t("secrets.title")}</legend>
          <p className="text-sm text-muted">{t("secrets.body")}</p>
          {SECRET_FIELDS.map((k) => {
            const isSet = isSecretSet(saved[k]);
            return (
              <Field
                key={k}
                label={
                  <span className="inline-flex items-center gap-2">
                    {t(`${k}.label`)}
                    <StatusBadge tone={isSet ? "success" : "neutral"} label={isSet ? t("secrets.set") : t("secrets.notSet")} />
                  </span>
                }
                helper={isSet ? t("secrets.replaceHelp") : t(`${k}.help`)}
                error={errors[k]}
              >
                <Input
                  type="password"
                  dir="ltr"
                  autoComplete="new-password"
                  className="font-mono"
                  value={draft[k]}
                  placeholder={isSet ? t("secrets.keepPlaceholder") : ""}
                  onChange={(e) => set(k, e.target.value)}
                />
              </Field>
            );
          })}
        </fieldset>

        <Field label={t("otp_template_name.label")} helper={t("otp_template_name.help")} error={errors.otp_template_name} className="max-w-md">
          <Input dir="ltr" autoComplete="off" value={draft.otp_template_name} onChange={(e) => set("otp_template_name", e.target.value)} />
        </Field>

        {formError && <Alert tone="danger" title={t("failed")}>{formError}</Alert>}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-default pt-4">
          <p className={cn("text-sm", dirty ? "font-medium text-default" : "text-muted")} aria-live="polite">
            {dirty ? t("unsaved") : t("upToDate")}
          </p>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              disabled={!dirty || save.isPending}
              onClick={() => {
                setDraft(initial);
                setErrors({});
                setFormError(null);
              }}
            >
              {t("discard")}
            </Button>
            <Button type="submit" loading={save.isPending} disabled={!dirty || blocked} justDone={justDone}>
              {t("save")}
            </Button>
          </div>
        </div>
      </form>
    </Card>
  );
}

/* ── Business profile ────────────────────────────────────────────────────── */

function ProfileForm({ saved, save, justDone }: { saved: WaConfig } & FormSave) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("waSettings.profile");
  const fmt = useFmt();
  const toast = useToast();
  const sync = useSyncProfile();
  const initial = useMemo(() => toProfileDraft(saved), [saved]);
  const [draft, setDraft] = useState<ProfileDraft>(initial);
  const [formError, setFormError] = useState<string | null>(null);

  const length = draft.greeting.trim().length;
  const tooLong = length > GREETING_MAX;
  const dirty = !sameProfile(initial, draft);
  const hasCredentials = !!saved.phone_number_id && isSecretSet(saved.access_token);

  function submit() {
    if (!dirty || tooLong) return;
    setFormError(null);
    save.mutate(profilePayload(saved, draft), {
      onSuccess: () => toast({ tone: "success", title: t("saved"), description: hasCredentials ? t("savedPushed") : undefined }),
      onError: (e) => setFormError(errorMessage(e)),
    });
  }

  return (
    <Card>
      <CardHeader
        level={2}
        title={t("title")}
        description={t("body")}
        actions={
          <Button
            size="sm"
            variant="secondary"
            loading={sync.isPending}
            disabled={!hasCredentials || dirty}
            title={!hasCredentials ? t("syncNeedsCredentials") : dirty ? t("syncSaveFirst") : undefined}
            onClick={() =>
              sync.mutate(undefined, {
                onSuccess: () => toast({ tone: "success", title: t("syncQueued"), description: t("syncQueuedBody") }),
                onError: (e) => toast({ tone: "error", title: t("syncFailed"), description: errorMessage(e) }),
              })
            }
          >
            {t("sync")}
          </Button>
        }
      />
      <form
        className="space-y-5 p-4"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <p className="text-xs text-muted">
          {saved.meta_profile_synced_at ? t("syncedAt", { time: fmt(saved.meta_profile_synced_at) }) : t("neverSynced")}
        </p>

        <Field
          label={t("greeting.label")}
          helper={tooLong ? undefined : t("greeting.help", { count: formatNumber(length), max: formatNumber(GREETING_MAX) })}
          error={tooLong ? t("greeting.tooLong", { max: formatNumber(GREETING_MAX) }) : undefined}
        >
          <Textarea rows={3} dir="auto" value={draft.greeting} placeholder={t("greeting.placeholder")} onChange={(e) => setDraft((d) => ({ ...d, greeting: e.target.value }))} />
        </Field>

        <Field label={t("category.label")} helper={t("category.help")} group>
          <RadioGroup
            name="wa-vertical"
            orientation="horizontal"
            value={draft.vertical}
            onValueChange={(v) => setDraft((d) => ({ ...d, vertical: v }))}
            options={[{ value: "", label: t("category.none") }, ...VERTICALS.map((v) => ({ value: v, label: t(`category.${v}`) }))]}
          />
        </Field>

        {formError && <Alert tone="danger" title={t("failed")}>{formError}</Alert>}

        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-default pt-4">
          <p className={cn("text-sm", dirty ? "font-medium text-default" : "text-muted")} aria-live="polite">
            {dirty ? t("unsaved") : t("upToDate")}
          </p>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              disabled={!dirty || save.isPending}
              onClick={() => {
                setDraft(initial);
                setFormError(null);
              }}
            >
              {t("discard")}
            </Button>
            <Button type="submit" loading={save.isPending} disabled={!dirty || tooLong} justDone={justDone}>
              {t("save")}
            </Button>
          </div>
        </div>
      </form>
    </Card>
  );
}

/* ── Going live (provisioning) ───────────────────────────────────────────── */

const STEPS = ["waba", "webhook", "templates", "data"] as const;
const STEP_FIELD: Record<(typeof STEPS)[number], keyof ProvisioningRecord> = {
  waba: "waba_verified_at",
  webhook: "webhook_verified_at",
  templates: "templates_approved_at",
  data: "data_migrated_at",
};

export function GoLive({ orgId, config }: { orgId: string; config: WaConfig }) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("waSettings.goLive");
  const fmt = useFmt();
  const toast = useToast();
  const status = useProvisioning(orgId);
  const action = useProvisioningAction(orgId);
  const [confirm, setConfirm] = useState(false);
  const ready = !!config.waba_id && isSecretSet(config.access_token);

  const record = status.data ?? null;
  const mode = record?.operational_mode ?? "sandbox";
  const detail = record?.error_detail ?? "";
  const safeReason = /token=|EAA|https?:/i.test(detail) ? "" : detail;

  return (
    <Card>
      <CardHeader level={2} title={t("title")} description={t("body")} />
      <div className="space-y-4 p-4">
        {status.isPending ? (
          <SkeletonRows rows={3} />
        ) : status.error ? (
          <ErrorState error={status.error} onRetry={() => status.refetch()} />
        ) : (
          <>
            {mode === "production" && <Alert tone="success" title={t("live")}>{t("liveBody")}</Alert>}
            {mode === "provisioning" && <Alert tone="info" title={t("running")}>{t("runningBody")}</Alert>}
            {mode === "failed" && (
              // Safe text since FBG-068; texts that could still hold a token stay hidden.
              <Alert tone="danger" title={t("failedTitle")}>
                {t("failedBody")}
                {safeReason && <span dir="auto" className="mt-1 block">{t("reason", { reason: safeReason })}</span>}
              </Alert>
            )}
            {(mode === "sandbox" || !["production", "provisioning", "failed"].includes(mode)) && (
              <p className="text-sm text-default">{t("sandboxBody")}</p>
            )}

            {record && (
              <ol className="space-y-2" aria-label={t("stepsLabel")}>
                {STEPS.map((s) => {
                  const at = record[STEP_FIELD[s]] as string | null;
                  // `last_step` is the step being worked on (or the one that failed); a retry resumes there.
                  const current = mode === "provisioning" && !at && record.last_step === s;
                  const failedHere = mode === "failed" && !at && record.last_step === s;
                  return (
                    <li key={s} className="flex items-start gap-3 text-sm">
                      <span
                        aria-hidden
                        className={cn(
                          "mt-0.5 inline-flex size-5 shrink-0 items-center justify-center rounded-full border",
                          at ? "border-success-border bg-success-subtle text-success-fg" : failedHere ? "border-danger-border bg-danger-subtle text-danger-fg" : "border-default text-muted",
                        )}
                      >
                        {at ? <Check className="size-3" /> : failedHere ? <X className="size-3" /> : null}
                      </span>
                      <span className="min-w-0">
                        <span className="font-medium text-default">{t(`steps.${s}`)}</span>
                        <span className="block text-xs text-muted">
                          {at ? t("stepDone", { time: fmt(at) }) : failedHere ? t("stepFailed") : current ? t("stepRunning") : t("stepPending")}
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ol>
            )}
            {record?.data_migrated_at && (
              <p className="text-xs text-muted">
                {t("migrated", {
                  leads: formatNumber(record.sandbox_leads_migrated),
                  sessions: formatNumber(record.sandbox_sessions_migrated),
                  listings: formatNumber(record.sandbox_properties_migrated),
                })}
              </p>
            )}

            {mode !== "production" && mode !== "provisioning" && (
              <div className="flex flex-wrap items-center gap-3 border-t border-default pt-4">
                {mode === "failed" ? (
                  <Button
                    loading={action.isPending}
                    onClick={() =>
                      action.mutate("retry", {
                        onSuccess: () => toast({ tone: "success", title: t("retryQueued") }),
                        onError: (e) => toast({ tone: "error", title: t("actionFailed"), description: errorMessage(e) }),
                      })
                    }
                  >
                    {t("retry")}
                  </Button>
                ) : (
                  <Button disabled={!ready} onClick={() => setConfirm(true)}>
                    {t("start")}
                  </Button>
                )}
                {!ready && mode !== "failed" && <p className="text-sm text-muted">{t("needs")}</p>}
              </div>
            )}
          </>
        )}
      </div>
      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={t("confirmTitle")}
        description={t("confirmBody")}
        confirmLabel={t("start")}
        cancelLabel={t("cancel")}
        onConfirm={() =>
          action.mutateAsync("start").then(() => {
            toast({ tone: "success", title: t("started") });
            // First start creates the record; read it now.
            return status.refetch();
          })
        }
      />
    </Card>
  );
}

/* ── Setup guide ─────────────────────────────────────────────────────────── */

function webhookUrl(): string {
  const base = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";
  try {
    return new URL(`${base.replace(/\/$/, "")}/whatsapp/webhook/`, typeof window === "undefined" ? "http://localhost" : window.location.origin).toString();
  } catch {
    return `${base}/whatsapp/webhook/`;
  }
}

function SetupGuide() {
  const t = useTranslations("waSettings.guide");
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const url = webhookUrl();
  return (
    <Card>
      <h2>
        <button
          type="button"
          aria-expanded={open}
          aria-controls="wa-guide"
          onClick={() => setOpen((o) => !o)}
          className="flex w-full items-center justify-between gap-3 px-4 py-3 text-start text-base font-semibold text-default hover:bg-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
        >
          {t("title")}
          <ChevronDown aria-hidden className={cn("size-4 text-muted transition-transform", open && "rotate-180")} />
        </button>
      </h2>
      {open && (
        <div id="wa-guide" className="space-y-4 border-t border-default p-4 text-sm">
          <ol className="list-decimal space-y-2 ps-5 text-default">
            {(["1", "2", "3", "4", "5", "6", "7", "8"] as const).map((k) => (
              <li key={k}>{t(`steps.${k}`)}</li>
            ))}
          </ol>
          <div>
            <p className="mb-1.5 font-medium text-default">{t("webhook")}</p>
            <div className="flex items-center gap-2">
              <code dir="ltr" className="min-w-0 flex-1 truncate rounded-control border border-default bg-subtle px-3 py-2 font-mono text-xs text-default">
                {url}
              </code>
              <Button
                variant="secondary"
                size="sm"
                aria-label={t("copy")}
                onClick={() =>
                  navigator.clipboard
                    ?.writeText(url)
                    .then(() => toast({ tone: "success", title: t("copied") }))
                    .catch(() => toast({ tone: "error", title: t("copyFailed") }))
                }
              >
                <Copy aria-hidden className="size-4" />
              </Button>
            </div>
          </div>
          <a className={buttonClasses("link", "sm", "px-0")} href="https://business.facebook.com" target="_blank" rel="noopener noreferrer">
            {t("metaLink")}
          </a>
        </div>
      )}
    </Card>
  );
}
