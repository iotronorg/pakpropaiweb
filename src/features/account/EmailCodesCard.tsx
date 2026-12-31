"use client";

/**
 * Codes by email (Security): the backup when a WhatsApp code doesn't arrive. The profile's address is
 * proven once: `auth/me/email/send-code/ {current_password}`, then `auth/me/email/verify/ {code}`. The
 * password is asked because a verified address is a way to sign in. Changing the address ends it.
 */
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Alert, Card } from "@/components/ui/Surface";
import { CodeField, FormError, linkClass, PasswordField, useSendError } from "@/features/auth/parts";
import { toApiError } from "@/lib/api/errors";
import { PROFILE_KEY, sendEmailCode, useMyProfile, verifyEmailCode } from "./account-api";

export function EmailCodesCard() {
  const t = useTranslations("accountSecurity.emailCodes");
  const q = useMyProfile();
  const p = q.data;
  return (
    <Card>
      <section aria-labelledby="email-codes-card" className="space-y-4 p-5">
        <div className="flex flex-wrap items-center gap-2">
          <h2 id="email-codes-card" className="flex-1 text-base font-semibold text-default">{t("title")}</h2>
          {p && <StatusBadge tone={p.email_verified ? "success" : "neutral"} label={t(p.email_verified ? "on" : "off")} />}
        </div>
        <p className="text-sm text-muted">{t("body")}</p>
        {q.isPending ? (
          <Skeleton className="h-16 w-full" />
        ) : !p ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : !p.email ? (
          <p className="text-sm text-default">
            {t.rich("noEmail", { link: (c) => <Link href="/account" className={linkClass}>{c}</Link> })}
          </p>
        ) : p.email_verified ? (
          <p className="text-sm text-default">{t.rich("verified", { email: () => <bdi dir="ltr">{p.email}</bdi> })}</p>
        ) : !p.has_password ? (
          <p className="text-sm text-default">
            {t.rich("noPassword", {
              link: (c) => <Link href={`/forgot-password?next=${encodeURIComponent("/account/security")}`} className={linkClass}>{c}</Link>,
            })}
          </p>
        ) : (
          <VerifyForm email={p.email} />
        )}
      </section>
    </Card>
  );
}

function VerifyForm({ email }: { email: string }) {
  const t = useTranslations("accountSecurity.emailCodes");
  const tc = useTranslations("auth.code");
  const sendError = useSendError();
  const qc = useQueryClient();
  const [password, setPassword] = useState("");
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [fieldError, setFieldError] = useState<string>();
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (busy) return;
    if (!sent && !password) return setFieldError(t("needPassword"));
    if (sent && code.length < 6) return setFieldError(tc("incomplete"));
    setBusy(true);
    setError(null);
    setFieldError(undefined);
    try {
      if (sent) {
        await verifyEmailCode(code);
        await qc.invalidateQueries({ queryKey: PROFILE_KEY });
      } else {
        await sendEmailCode(password);
        setPassword("");
        setSent(true);
      }
    } catch (e) {
      const why = toApiError(e).code;
      if (why === "auth.password_wrong") setFieldError(t("wrongPassword"));
      else if (why === "auth.otp_invalid") {
        setCode("");
        setFieldError(tc("wrong"));
      } else setError(sent ? t("failed") : sendError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      noValidate
      className="space-y-4 sm:max-w-sm"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      {sent ? (
        <>
          <Alert tone="info" title={t("sentTitle")}>
            {t.rich("sentTo", { email: () => <bdi dir="ltr">{email}</bdi> })}
          </Alert>
          <CodeField value={code} onChange={setCode} error={fieldError} />
        </>
      ) : (
        <>
          <p className="text-sm text-default">{t.rich("verify", { email: () => <bdi dir="ltr">{email}</bdi> })}</p>
          <PasswordField
            size="md"
            label={t("password")}
            autoComplete="current-password"
            value={password}
            onChange={(v) => {
              setPassword(v);
              setFieldError(undefined);
            }}
            error={fieldError}
          />
        </>
      )}
      <FormError>{error}</FormError>
      <div className="flex flex-wrap gap-2">
        <Button type="submit" loading={busy}>
          {t(sent ? "confirm" : "send")}
        </Button>
        {sent && (
          <Button
            type="button"
            variant="link"
            onClick={() => {
              setSent(false);
              setCode("");
              setError(null);
              setFieldError(undefined);
            }}
          >
            {tc("resend")}
          </Button>
        )}
      </div>
    </form>
  );
}
