"use client";

/**
 * SCR-ACC-002 Security — the password card (SCR-ACC-003, FE-ACC-001) and the two-step verification card
 * (FE-AUTH-003). A password change revokes every session on the backend, so the card then asks the user to
 * sign in again (rather than letting the next token refresh fail). The session list is SessionsCard. Status from `auth/mfa/`; set up and new recovery codes open their own pages; turning it off
 * asks for a current code and signs the user out everywhere (the backend clears the cookies and revokes
 * sessions). Accounts that must use MFA (owners, org admins, platform staff) can't turn it off — an
 * administrator resets it.
 */
import { useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Alert, Card } from "@/components/ui/Surface";
import { signOut } from "@/lib/session/use-session";
import { LOW_RECOVERY_CODES, MOVE_PHONE_PATH, disableMfa, mfaLimits, useMfaStatus } from "@/features/auth/mfa-api";
import { PasswordField, cleanAnyCode, usePasswordReasons } from "@/features/auth/parts";
import { toApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { changePassword } from "./account-api";
import { EmailCodesCard } from "./EmailCodesCard";
import { SessionsCard } from "./SessionsCard";

const linkButton =
  "inline-flex h-9 items-center justify-center rounded-control px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";
const primaryLink = `${linkButton} bg-[var(--ds-brand-solid)] text-on-brand hover:opacity-90`;
const secondaryLink = `${linkButton} border border-default bg-surface text-default hover:bg-subtle`;

export function SecurityPage() {
  const t = useTranslations("accountSecurity");
  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 md:p-6">
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-semibold text-default">
          <ShieldCheck aria-hidden className="size-6 text-muted" />
          {t("title")}
        </h1>
        <p className="mt-1 text-sm text-muted">{t("subtitle")}</p>
      </header>
      <PasswordCard />
      <EmailCodesCard />
      <MfaCard />
      <SessionsCard />
    </div>
  );
}

function MfaCard() {
  const t = useTranslations("accountSecurity");
  const q = useMfaStatus();
  const [disableOpen, setDisableOpen] = useState(false);
  const [code, setCode] = useState("");
  const [turnedOff, setTurnedOff] = useState(false);

  if (turnedOff) {
    return (
      <Card>
        <div className="p-5">
          <SignInAgain title={t("off.title")} body={t("off.body")} />
        </div>
      </Card>
    );
  }

  return (
    <Card>
      <section aria-labelledby="mfa-card" className="space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="mfa-card" className="flex-1 text-base font-semibold text-default">{t("mfa.title")}</h2>
          {q.data && <StatusBadge tone={q.data.enabled ? "success" : "neutral"} label={q.data.enabled ? t("mfa.on") : t("mfa.offBadge")} />}
        </div>
        <p className="text-sm text-muted">{t("mfa.body")}</p>
        {q.isPending ? (
          <Skeleton className="h-16 w-full" />
        ) : q.error ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : q.data.enabled ? (
          <>
            <RecoveryLine left={q.data.recovery_codes_remaining} />
            {q.data.required && <p className="text-sm text-muted">{t("mfa.requiredOn")}</p>}
            <div className="flex flex-wrap gap-2">
              <Link href={MOVE_PHONE_PATH} className={secondaryLink}>
                {t("mfa.movePhone")}
              </Link>
              <Link href="/account/security/mfa/recovery-codes" className={secondaryLink}>
                {t("mfa.newCodes")}
              </Link>
              {!q.data.required && (
                <Button variant="secondary" onClick={() => setDisableOpen(true)}>
                  {t("mfa.turnOff")}
                </Button>
              )}
            </div>
          </>
        ) : (
          <>
            {q.data.required && (
              <Alert tone="warning" title={t("mfa.requiredTitle")}>
                {t("mfa.requiredOff")}
              </Alert>
            )}
            <div>
              <Link href="/account/security/mfa/setup" className={primaryLink}>
                {t("mfa.setUp")}
              </Link>
            </div>
          </>
        )}
      </section>
      <ConfirmDialog
        open={disableOpen}
        onOpenChange={(o) => {
          setDisableOpen(o);
          if (!o) setCode("");
        }}
        title={t("disable.title")}
        description={t("disable.body")}
        confirmLabel={t("disable.confirm")}
        cancelLabel={t("disable.cancel")}
        destructive
        onConfirm={async () => {
          if (code.trim().length < 6) throw new Error(t("disable.needCode"));
          try {
            await disableMfa(code.trim());
          } catch (e) {
            if (toApiError(e).status !== 400) throw e;
            const { left } = mfaLimits(e);
            throw new Error(left == null ? t("disable.wrong") : t("disable.wrongLeft", { left }));
          }
          setTurnedOff(true);
        }}
      >
        <Field label={t("disable.codeLabel")} helper={t("disable.codeHelp")}>
          <Input
            dir="ltr"
            autoComplete="one-time-code"
            autoCapitalize="none"
            spellCheck={false}
            className="font-mono"
            value={code}
            onChange={(e) => setCode(cleanAnyCode(e.target.value))}
          />
        </Field>
      </ConfirmDialog>
    </Card>
  );
}

function RecoveryLine({ left }: { left: number }) {
  const t = useTranslations("accountSecurity");
  if (left <= LOW_RECOVERY_CODES) {
    return (
      <Alert tone={left === 0 ? "danger" : "warning"} title={t("mfa.codesLowTitle")}>
        {t("mfa.codesLeft", { count: left })}
      </Alert>
    );
  }
  return <p className="text-sm text-default">{t("mfa.codesLeft", { count: left })}</p>;
}

/** Signed out everywhere (after a password change or turning MFA off): sign in again, back to Security. */
function SignInAgain({ title, body }: { title: string; body: string }) {
  const t = useTranslations("accountSecurity");
  const router = useRouter();
  const queryClient = useQueryClient();
  return (
    <div className="space-y-4">
      <Alert tone="success" title={title}>
        {body}
      </Alert>
      <Button
        onClick={async () => {
          await signOut(queryClient);
          router.replace(`/login?next=${encodeURIComponent("/account/security")}`);
        }}
      >
        {t("off.signIn")}
      </Button>
    </div>
  );
}

type PwField = "current" | "next" | "confirm";

function PasswordCard() {
  const errorMessage = useErrorMessage();
  const t = useTranslations("accountSecurity");
  const reasons = usePasswordReasons();
  const [values, setValues] = useState<Record<PwField, string>>({ current: "", next: "", confirm: "" });
  const [errors, setErrors] = useState<Partial<Record<PwField, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);

  function check(): Partial<Record<PwField, string>> {
    const e: Partial<Record<PwField, string>> = {};
    if (!values.current) e.current = t("password.errors.current");
    if (values.next.length < 8) e.next = t("password.errors.short");
    else if (/^\d+$/.test(values.next)) e.next = t("password.errors.numeric");
    else if (values.next === values.current) e.next = t("password.errors.same");
    if (values.confirm !== values.next) e.confirm = t("password.errors.mismatch");
    return e;
  }

  async function submit() {
    const e = check();
    setErrors(e);
    setFormError(null);
    if (Object.keys(e).length) return;
    setBusy(true);
    try {
      await changePassword(values.current, values.next);
      setDone(true);
    } catch (err) {
      // PasswordChangeView answers 400 with plain `serializer.errors` ({new_password: [...]}) or {detail} for a
      // wrong current password; the envelope middleware adds no `fields` to those, so read the body itself.
      const api = toApiError(err);
      const body = (isAxiosError(err) && err.response?.data && typeof err.response.data === "object" ? err.response.data : {}) as Record<string, unknown>;
      const list = (v: unknown) => (Array.isArray(v) ? v.map(String) : typeof v === "string" ? [v] : []);
      const newPw = [...list(body.new_password), ...(api.fields.new_password ?? [])];
      const currentPw = [...list(body.current_password), ...(api.fields.current_password ?? [])];
      if (newPw.length) setErrors({ next: reasons(newPw) }); // Django validator reasons in the page language (FBG-087)
      else if (currentPw.length) setErrors({ current: currentPw[0] });
      else if (api.status === 400) setErrors({ current: t("password.errors.wrongCurrent") });
      else setFormError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  const field = (k: PwField, label: string) => (
    <PasswordField
      size="md"
      label={label}
      required={false}
      meter={k === "next"}
      autoComplete={k === "current" ? "current-password" : "new-password"}
      value={values[k]}
      onChange={(v) => {
        setValues((x) => ({ ...x, [k]: v }));
        setErrors((x) => ({ ...x, [k]: undefined }));
      }}
      error={errors[k]}
    />
  );

  return (
    <Card>
      <section aria-labelledby="pw-card" className="space-y-4 p-5">
        <h2 id="pw-card" className="text-base font-semibold text-default">{t("password.title")}</h2>
        {done ? (
          <SignInAgain title={t("password.doneTitle")} body={t("password.doneBody")} />
        ) : (
          <form
            noValidate
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <p className="text-sm text-muted">
              {t.rich("password.body", { link: (c) => <Link href={`/forgot-password?next=${encodeURIComponent("/account/security")}`} className="underline">{c}</Link> })}
            </p>
            <div className="grid gap-4 sm:max-w-sm">
              {field("current", t("password.current"))}
              {field("next", t("password.new"))}
              {field("confirm", t("password.confirm"))}
            </div>
            <div aria-live="polite">{formError && <Alert tone="danger" title={t("password.failed")}>{formError}</Alert>}</div>
            <Button type="submit" loading={busy}>
              {t("password.submit")}
            </Button>
          </form>
        )}
      </section>
    </Card>
  );
}

