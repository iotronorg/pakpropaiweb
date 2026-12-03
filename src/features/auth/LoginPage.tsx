"use client";

/**
 * SCR-AUTH-001 sign in (FE-AUTH-005 re-skin), against pakpropai@c045d69 apps/users/views:
 *   auth/login/ {identifier, password}: 400 no password set, 401 wrong, 403 inactive, 429
 *   auth/otp/send/ {phone, purpose} then auth/otp/verify/ {phone, code}: 400 wrong code, 403 deactivated, 429
 * The sign-in, send-code and check-code calls share 3 tries an hour, so a 429 is common and says how long to wait.
 */
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { PhoneInput } from "@/components/ui/MarketInputs";
import { Alert } from "@/components/ui/Surface";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { loginWithPassword, sendOtp, verifyOtp } from "@/lib/api";
import { toApiError } from "@/lib/api/errors";
import { isPlausiblePhone } from "@/lib/format/phone";
import { AuthCard, AuthShell, CodeField, FormError, linkClass, PasswordField, ResendButton, useCommonError } from "./parts";
import { useCompleteSignIn } from "./use-complete-sign-in";

export function LoginPage() {
  const t = useTranslations("auth");
  const [noAccess, setNoAccess] = useState(false);
  if (noAccess) {
    return (
      <AuthShell title={t("login.noAccess.title")}>
        <AuthCard>
          <p className="text-sm text-muted">{t("login.noAccess.body")}</p>
          <Button variant="secondary" className="w-full" onClick={() => setNoAccess(false)}>
            {t("login.noAccess.other")}
          </Button>
        </AuthCard>
      </AuthShell>
    );
  }
  return (
    <AuthShell
      title={t("login.title")}
      subtitle={t("login.subtitle")}
      footer={
        <>
          <p>{t.rich("login.newOrg", { link: (c) => <Link className={linkClass} href="/register/organization">{c}</Link> })}</p>
          <p>{t.rich("login.newAgent", { link: (c) => <Link className={linkClass} href="/register">{c}</Link> })}</p>
        </>
      }
    >
      <Tabs defaultValue="password">
        <TabsList aria-label={t("login.methods")}>
          <TabsTrigger value="password">{t("login.passwordTab")}</TabsTrigger>
          <TabsTrigger value="code">{t("login.codeTab")}</TabsTrigger>
        </TabsList>
        <TabsContent value="password" className="pt-4">
          <PasswordForm onNoAccess={() => setNoAccess(true)} />
        </TabsContent>
        <TabsContent value="code" className="pt-4">
          <CodeSignIn onNoAccess={() => setNoAccess(true)} />
        </TabsContent>
      </Tabs>
    </AuthShell>
  );
}

function PasswordForm({ onNoAccess }: { onNoAccess: () => void }) {
  const t = useTranslations("auth");
  const next = useSearchParams().get("next");
  const complete = useCompleteSignIn();
  const common = useCommonError();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (busy) return;
    if (!identifier.trim() || !password) return setError(t("login.missing"));
    setBusy(true);
    setError(null);
    try {
      const res = await loginWithPassword(identifier.trim(), password);
      const r = await complete(res.data, next);
      if (r === "no-access") onNoAccess();
      if (r === "unexpected") setError(t("errors.server"));
    } catch (e) {
      const { status } = toApiError(e);
      setError(
        common(e) ?? (status === 401 ? t("login.wrong") : status === 403 ? t("login.inactive") : status === 400 ? t("login.noPassword") : t("errors.server")),
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthCard onSubmit={() => void submit()}>
      <Field label={t("login.identifier")} required>
        <Input size="lg" dir="ltr" autoComplete="username" autoCapitalize="none" spellCheck={false} value={identifier} onChange={(e) => setIdentifier(e.target.value)} />
      </Field>
      <PasswordField label={t("password.label")} autoComplete="current-password" value={password} onChange={setPassword} />
      <p className="text-sm">
        <Link href="/forgot-password" className={linkClass}>
          {t("login.forgot")}
        </Link>
      </p>
      <FormError>{error}</FormError>
      <Button type="submit" size="lg" className="w-full" loading={busy}>
        {t("login.submit")}
      </Button>
    </AuthCard>
  );
}

function CodeSignIn({ onNoAccess }: { onNoAccess: () => void }) {
  const t = useTranslations("auth");
  const next = useSearchParams().get("next");
  const complete = useCompleteSignIn();
  const common = useCommonError();
  const [phone, setPhone] = useState("");
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [phoneError, setPhoneError] = useState<string>();

  async function send() {
    if (busy) return;
    if (!isPlausiblePhone(phone)) return setPhoneError(t("phone.invalid"));
    setBusy(true);
    setError(null);
    try {
      await sendOtp(phone);
      setSent(true);
    } catch (e) {
      setError(common(e) ?? t("code.sendFailed"));
    } finally {
      setBusy(false);
    }
  }

  async function verify() {
    if (busy || code.length < 6) return;
    setBusy(true);
    setError(null);
    try {
      const res = await verifyOtp(phone, code);
      setCode("");
      const r = await complete(res.data, next);
      if (r === "no-access") onNoAccess();
      if (r === "unexpected") setError(t("errors.server"));
    } catch (e) {
      setCode("");
      setError(common(e) ?? (toApiError(e).status === 403 ? t("login.inactive") : t("code.wrong")));
    } finally {
      setBusy(false);
    }
  }

  if (!sent) {
    return (
      <AuthCard onSubmit={() => void send()}>
        <Field label={t("phone.label")} helper={t("phone.help")} error={phoneError} required>
          <PhoneInput
            size="lg"
            countryLabel={t("phone.country")}
            value={phone}
            onChange={(v) => {
              setPhone(v);
              setPhoneError(undefined);
            }}
          />
        </Field>
        <FormError>{error}</FormError>
        <Button type="submit" size="lg" className="w-full" loading={busy}>
          {t("code.send")}
        </Button>
      </AuthCard>
    );
  }
  return (
    <AuthCard onSubmit={() => void verify()}>
      <Alert tone="info" title={t("code.sentTitle")}>
        {t.rich("code.sentTo", { phone: () => <bdi dir="ltr">{phone}</bdi> })}
      </Alert>
      <CodeField value={code} onChange={setCode} />
      <FormError>{error}</FormError>
      <Button type="submit" size="lg" className="w-full" loading={busy} disabled={code.length < 6}>
        {t("login.submit")}
      </Button>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <ResendButton onResend={() => sendOtp(phone)} onError={(e) => setError(common(e) ?? t("code.sendFailed"))} />
        <Button
          type="button"
          variant="link"
          onClick={() => {
            setSent(false);
            setCode("");
            setError(null);
          }}
        >
          {t("code.otherNumber")}
        </Button>
      </div>
    </AuthCard>
  );
}
