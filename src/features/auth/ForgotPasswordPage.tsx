"use client";

/**
 * SCR-AUTH-003 forgot password (FE-AUTH-005 re-skin): auth/password/reset/request/ {phone} (always 200, so
 * the page never says whether the number has an account), then …/confirm/ {phone, code, new_password}, which
 * answers like a sign-in.
 */
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { PhoneInput } from "@/components/ui/MarketInputs";
import { Alert } from "@/components/ui/Surface";
import { confirmPasswordReset, requestPasswordReset, type CodeChannel } from "@/lib/api";
import { toApiError } from "@/lib/api/errors";
import { isPlausiblePhone } from "@/lib/format/phone";
import { AuthCard, AuthShell, CodeField, EmailCodeNotice, FormError, linkClass, passwordIssue, PasswordField, ResendButton, SwitchChannelButton, useCommonError, useSendError, useServerFields } from "./parts";
import { signInPath } from "@/lib/session/sign-in-path";
import { takePhoneForReset } from "./sign-in-draft";
import { useCompleteSignIn } from "./use-complete-sign-in";

export function ForgotPasswordPage() {
  const t = useTranslations("auth");
  const complete = useCompleteSignIn();
  const common = useCommonError();
  const serverFields = useServerFields();
  const sendError = useSendError();
  const [channel, setChannel] = useState<CodeChannel>("whatsapp");
  const next = useSearchParams().get("next");
  const [phone, setPhone] = useState("");
  // Typed on the sign-in page already (after mount: a prerendered page has none).
  useEffect(() => {
    const typed = takePhoneForReset();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one read of what the previous page left
    if (typed) setPhone(typed);
  }, []);
  const [step, setStep] = useState<"phone" | "confirm" | "no-access">("phone");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<{ phone?: string; code?: string; password?: string; confirm?: string }>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function request() {
    if (busy) return;
    if (!isPlausiblePhone(phone)) return setErrors({ phone: t("phone.invalid") });
    setBusy(true);
    setFormError(null);
    try {
      await requestPasswordReset(phone);
      setChannel("whatsapp");
      setStep("confirm");
    } catch (e) {
      setFormError(sendError(e));
    } finally {
      setBusy(false);
    }
  }

  async function switchTo(to: CodeChannel) {
    setFormError(null);
    try {
      await requestPasswordReset(phone, to);
      setChannel(to);
      setCode("");
      setErrors({});
    } catch (e) {
      setFormError(sendError(e));
    }
  }

  async function submit() {
    if (busy) return;
    const found: typeof errors = {};
    if (code.length < 6) found.code = t("code.incomplete");
    const issue = passwordIssue(password);
    if (issue) found.password = t(`password.${issue}`);
    if (confirm !== password) found.confirm = t("password.mismatch");
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      const res = await confirmPasswordReset(phone, code, password, channel);
      const r = await complete(res.data, next, { passwordSaved: true });
      if (r === "no-access") setStep("no-access");
      if (r === "unexpected") setFormError(t("errors.server"));
    } catch (e) {
      const shared = common(e);
      const fields = serverFields(e);
      if (shared) setFormError(shared);
      else if (toApiError(e).status === 403) setFormError(t("login.inactive")); // the code was right
      else if (fields.new_password) setErrors({ password: fields.new_password });
      else {
        setCode("");
        setErrors({ code: t("code.wrong") });
      }
    } finally {
      setBusy(false);
    }
  }

  const footer = (
    <p>
      <Link href={signInPath(next)} className={linkClass}>
        {t("backToSignIn")}
      </Link>
    </p>
  );

  if (step === "no-access") {
    return (
      <AuthShell title={t("forgot.doneTitle")} footer={footer}>
        <Alert tone="info" title={t("login.noAccess.title")}>
          {t("login.noAccess.body")}
        </Alert>
      </AuthShell>
    );
  }
  if (step === "phone") {
    return (
      <AuthShell title={t("forgot.title")} subtitle={t("forgot.subtitle")} footer={footer}>
        <AuthCard onSubmit={() => void request()}>
          <Field label={t("phone.label")} error={errors.phone} required>
            <PhoneInput
              size="lg"
              countryLabel={t("phone.country")}
              value={phone}
              onChange={(v) => {
                setPhone(v);
                setErrors({});
              }}
            />
          </Field>
          <FormError>{formError}</FormError>
          <Button type="submit" size="lg" className="w-full" loading={busy}>
            {t("code.send")}
          </Button>
        </AuthCard>
      </AuthShell>
    );
  }
  return (
    <AuthShell title={t("forgot.newTitle")} footer={footer}>
      <AuthCard onSubmit={() => void submit()}>
        {channel === "email" ? (
          <EmailCodeNotice phone={phone} />
        ) : (
          <Alert tone="info" title={t("forgot.maybeSent")}>
            {t.rich("forgot.maybeSentBody", { phone: () => <bdi dir="ltr">{phone}</bdi> })}
          </Alert>
        )}
        <CodeField value={code} onChange={setCode} error={errors.code} />
        <PasswordField meter autoComplete="new-password" label={t("password.new")} value={password} onChange={setPassword} error={errors.password} />
        <PasswordField autoComplete="new-password" label={t("password.confirm")} value={confirm} onChange={setConfirm} error={errors.confirm} />
        <FormError>{formError}</FormError>
        <Button type="submit" size="lg" className="w-full" loading={busy}>
          {t("forgot.submit")}
        </Button>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <ResendButton key={channel} onResend={() => requestPasswordReset(phone, channel)} onError={(e) => setFormError(sendError(e))} />
          <SwitchChannelButton channel={channel} onSwitch={switchTo} />
          <Button
            type="button"
            variant="link"
            onClick={() => {
              setStep("phone");
              setCode("");
              setErrors({});
              setFormError(null);
            }}
          >
            {t("code.otherNumber")}
          </Button>
        </div>
      </AuthCard>
    </AuthShell>
  );
}
