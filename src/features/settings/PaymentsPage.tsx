"use client";

/**
 * SCR-ORG-106 Payments (FE-ORG-P3) at /w/[orgId]/settings/payments: where buyers pay the organization when
 * a deal is locked. These settings are read only by deal lock, which is frozen (ADR-006): the screen is
 * offered only while `feature_deal_lock` is on (capability `frozen.deal_lock`), to owners and org admins
 * (`billing.manage`). Secrets are write-only: the page shows "Saved" and an empty box keeps them.
 */
import { Lock, Wallet } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { RadioGroup } from "@/components/ui/Choice";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Alert, Card, CardHeader } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { toApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { useJustDone } from "@/lib/motion";
import { useCapabilities } from "@/lib/permissions/react";
import {
  CONFIGURED,
  ENVIRONMENTS,
  GATEWAYS,
  PAYMENT_LIMITS,
  missingForGateway,
  paymentForm,
  usePaymentSettings,
  useSavePaymentSettings,
  type OrgPaymentSettings,
  type PaymentField,
  type PaymentForm,
} from "./org-tools-api";
import { SettingsHeader, SettingsLayout, useUnsavedWarning } from "./parts";

export function PaymentsPage({ orgId }: { orgId: string }) {
  const t = useTranslations("orgTools.payments");
  const caps = useCapabilities();
  let body;
  if (!caps.has("billing.manage")) body = <EmptyState icon={<Lock />} title={t("noAccess.title")} description={t("noAccess.body")} />;
  else if (!caps.has("frozen.deal_lock")) body = <EmptyState icon={<Lock />} title={t("off.title")} description={t("off.body")} />;
  else body = <PaymentsScreen orgId={orgId} />;
  return (
    <SettingsLayout>
      <SettingsHeader orgId={orgId} icon={<Wallet />} title={t("title")} subtitle={t("subtitle")} />
      {body}
    </SettingsLayout>
  );
}

function PaymentsScreen({ orgId }: { orgId: string }) {
  const q = usePaymentSettings(orgId);
  const [round, setRound] = useState(0);
  // The save lives here: the form is rebuilt when the data reloads after it, and the check must outlast that.
  const save = useSavePaymentSettings(orgId);
  const justDone = useJustDone(save.isSuccess);
  if (q.isPending) return <SkeletonRows rows={6} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} variant="page" />;
  // After a save, and on any new answer, the form starts again from what is stored (typed secrets are cleared).
  return <PaymentsForm key={`${round}:${JSON.stringify(q.data)}`} stored={q.data} save={save} justDone={justDone} onSaved={() => setRound((r) => r + 1)} />;
}

function PaymentsForm({ stored, save, justDone, onSaved }: { stored: OrgPaymentSettings; save: ReturnType<typeof useSavePaymentSettings>; justDone: boolean; onSaved: () => void }) {
  const t = useTranslations("orgTools.payments");
  const toast = useToast();
  const errorMessage = useErrorMessage();
  const [initial] = useState(() => paymentForm(stored));
  const [form, setForm] = useState<PaymentForm>(initial);
  const [tried, setTried] = useState(false);
  const dirty = JSON.stringify(form) !== JSON.stringify(initial);
  useUnsavedWarning(dirty);
  const missing = missingForGateway(form, stored);
  const set = (k: keyof PaymentForm, v: string) => setForm((f) => ({ ...f, [k]: v }));

  function submit(e: FormEvent) {
    e.preventDefault();
    setTried(true);
    if (missing.length) return;
    save.mutate(form, {
      onSuccess: () => {
        toast({ tone: "success", title: t("saved") });
        onSaved();
      },
      onError: (err) =>
        toast({ tone: "error", title: t("failed"), description: toApiError(err).code === "payment_settings.invalid" ? t("invalid") : errorMessage(err) }),
    });
  }

  const text = (k: PaymentField, opts: { secret?: boolean; ltr?: boolean } = {}) => {
    const isStored = opts.secret && stored[k as keyof OrgPaymentSettings] === CONFIGURED;
    const error = tried && missing.includes(k) ? t("required") : undefined;
    return (
      <Field
        label={
          <span className="inline-flex items-center gap-2">
            {t(`fields.${k}`)}
            {isStored && <StatusBadge tone="success" label={t("stored")} />}
          </span>
        }
        helper={opts.secret ? (isStored ? t("secretKeep") : t("secretNew")) : undefined}
        error={error}
      >
        <Input
          type={opts.secret ? "password" : "text"}
          autoComplete="off"
          spellCheck={false}
          dir={opts.ltr ? "ltr" : undefined}
          maxLength={PAYMENT_LIMITS[k]}
          value={form[k]}
          onChange={(e) => set(k, e.target.value)}
        />
      </Field>
    );
  };

  const environment = (k: "safepay_environment" | "bsecure_environment") => (
    <Field label={t("fields.environment")}>
      <Select value={form[k]} onValueChange={(v) => set(k, v)} options={ENVIRONMENTS.map((v) => ({ value: v, label: t(`environments.${v}`) }))} />
    </Field>
  );

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Alert tone="info" title={t("frozen.title")}>
        {t("frozen.body")}
      </Alert>
      <Card>
        <CardHeader level={2} title={t("gateway.title")} description={t("gateway.body")} />
        <div className="px-4 pb-4">
          <Field group hideLabel label={t("gateway.title")}>
            <RadioGroup
              name="gateway"
              value={form.gateway}
              onValueChange={(v) => set("gateway", v)}
              options={GATEWAYS.map((g) => ({ value: g, label: t(`gateways.${g}.label`), description: t(`gateways.${g}.body`) }))}
            />
          </Field>
        </div>
      </Card>
      {form.gateway === "safepay" && (
        <Card>
          <CardHeader level={2} title={t("gateways.safepay.label")} />
          <div className="grid gap-4 px-4 pb-4 sm:grid-cols-2">
            {text("safepay_merchant_key", { ltr: true })}
            {text("safepay_secret_key", { secret: true, ltr: true })}
            {environment("safepay_environment")}
          </div>
        </Card>
      )}
      {form.gateway === "bsecure" && (
        <Card>
          <CardHeader level={2} title={t("gateways.bsecure.label")} />
          <div className="grid gap-4 px-4 pb-4 sm:grid-cols-2">
            {text("bsecure_client_id", { ltr: true })}
            {text("bsecure_client_secret", { secret: true, ltr: true })}
            {environment("bsecure_environment")}
          </div>
        </Card>
      )}
      <Card>
        <CardHeader level={2} title={t("manual.title")} description={t("manual.body")} />
        <div className="grid gap-4 px-4 pb-4 sm:grid-cols-2">
          {text("bank_account_name")}
          {text("bank_account_number", { ltr: true })}
          {text("jazzcash_number", { ltr: true })}
          {text("easypaisa_number", { ltr: true })}
        </div>
      </Card>
      <div className="flex justify-end">
        <Button type="submit" loading={save.isPending} disabled={!dirty} justDone={justDone}>
          {t("save")}
        </Button>
      </div>
    </form>
  );
}
