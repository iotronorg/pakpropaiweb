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
import { Button, buttonClasses } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { PhoneInput } from "@/components/ui/MarketInputs";
import { Alert } from "@/components/ui/Surface";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { loginWithPassword, sendOtp, verifyOtp, type CodeChannel } from "@/lib/api";
import { toApiError } from "@/lib/api/errors";
import { isPlausiblePhone } from "@/lib/format/phone";
import { AuthCard, AuthShell, CodeField, EmailCodeNotice, FormError, linkClass, PasswordField, ResendButton, SwitchChannelButton, useCommonError, useSendError } from "./parts";
import { keepPhoneForReset } from "./sign-in-draft";
import { isLocalNumber, signInIdentifier } from "./sign-in-identifier";
import { useCompleteSignIn } from "./use-complete-sign-in";

export function LoginPage() {
  const t = useTranslations("auth");
  const [noAccess, setNoAccess] = useState(false);
  const [method, setMethod] = useState("password");
  const [phone, setPhone] = useState("");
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
      <Tabs value={method} onValueChange={setMethod}>
        <TabsList aria-label={t("login.methods")}>
          <TabsTrigger value="password">{t("login.passwordTab")}</TabsTrigger>
          <TabsTrigger value="code">{t("login.codeTab")}</TabsTrigger>
        </TabsList>
        <TabsContent value="password" className="pt-4">
          <PasswordForm
            onNoAccess={() => setNoAccess(true)}
            onUseCode={(p) => {
              setPhone(p);
              setMethod("code");
            }}
          />
        </TabsContent>
        <TabsContent value="code" className="pt-4">
          <CodeSignIn phone={phone} setPhone={setPhone} onNoAccess={() => setNoAccess(true)} />
        </TabsContent>
      </Tabs>
    </AuthShell>
  );
}

function PasswordForm({ onNoAccess, onUseCode }: { onNoAccess: () => void; onUseCode: (phone: string) => void }) {
  const t = useTranslations("auth");
  const next = useSearchParams().get("next");
  const complete = useCompleteSignIn();
  const common = useCommonError();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [noPassword, setNoPassword] = useState(false);
  const known = signInIdentifier(identifier);
  const phone = isPlausiblePhone(known) ? known : "";
  const resetLink = {
    href: next ? `/forgot-password?next=${encodeURIComponent(next)}` : "/forgot-password",
    onClick: () => keepPhoneForReset(phone),
  };

  async function submit() {
    if (busy) return;
    setNoPassword(false);
    if (!identifier.trim() || !password) return setError(t("login.missing"));
    setBusy(true);
    setError(null);
    try {
      const res = await loginWithPassword(known, password);
      const r = await complete(res.data, next);
      if (r === "no-access") onNoAccess();
      if (r === "unexpected") setError(t("errors.server"));
    } catch (e) {
      const { status } = toApiError(e);
      const shared = common(e);
      if (!shared && status === 400) return setNoPassword(true);
      const wrong = isLocalNumber(known) ? t("login.wrongLocal") : t("login.wrong");
      setError(shared ?? (status === 401 ? wrong : status === 403 ? t("login.inactive") : t("errors.server")));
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
        <Link {...resetLink} className={linkClass}>
          {t("login.forgot")}
        </Link>
      </p>
      <FormError>{error}</FormError>
      <div aria-live="polite">
        {noPassword && (
          <Alert tone="info" title={t("login.noPasswordTitle")}>
            <p>{t("login.noPassword")}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button type="button" size="sm" onClick={() => onUseCode(phone)}>
                {t("login.useCode")}
              </Button>
              <Link {...resetLink} className={buttonClasses("secondary", "sm")}>
                {t("login.setPassword")}
              </Link>
            </div>
          </Alert>
        )}
      </div>
      <Button type="submit" size="lg" className="w-full" loading={busy}>
        {t("login.submit")}
      </Button>
    </AuthCard>
  );
}

function CodeSignIn({ phone, setPhone, onNoAccess }: { phone: string; setPhone: (v: string) => void; onNoAccess: () => void }) {
  const t = useTranslations("auth");
  const next = useSearchParams().get("next");
  const complete = useCompleteSignIn();
  const common = useCommonError();
  const sendError = useSendError();
  const [sent, setSent] = useState(false);
  const [channel, setChannel] = useState<CodeChannel>("whatsapp");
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
      setChannel("whatsapp");
      setSent(true);
    } catch (e) {
      setError(sendError(e));
    } finally {
      setBusy(false);
    }
  }

  async function switchTo(to: CodeChannel) {
    setError(null);
    try {
      await sendOtp(phone, "otp_login", to);
      setChannel(to);
      setCode("");
    } catch (e) {
      setError(sendError(e));
    }
  }

  async function verify() {
    if (busy || code.length < 6) return;
    setBusy(true);
    setError(null);
    try {
      const res = await verifyOtp(phone, code, channel);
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
      {channel === "email" ? (
        <EmailCodeNotice phone={phone} />
      ) : (
        <Alert tone="info" title={t("code.sentTitle")}>
          {t.rich("code.sentTo", { phone: () => <bdi dir="ltr">{phone}</bdi> })}
        </Alert>
      )}
      <CodeField value={code} onChange={setCode} />
      <FormError>{error}</FormError>
      <Button type="submit" size="lg" className="w-full" loading={busy} disabled={code.length < 6}>
        {t("login.submit")}
      </Button>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <ResendButton key={channel} onResend={() => sendOtp(phone, "otp_login", channel)} onError={(e) => setError(sendError(e))} />
        <SwitchChannelButton channel={channel} onSwitch={switchTo} />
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
