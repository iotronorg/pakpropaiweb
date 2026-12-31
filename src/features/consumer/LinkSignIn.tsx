"use client";

/**
 * SCR-PUB-016 link sign-in: the light sign-in shown on a page opened from a message (a thread or a
 * viewing) when there is no session, or only a one-page session for another page. The person gets a
 * code on WhatsApp and stays on the page: the session is read again and the page shows itself. A
 * password sign-in (`/login?next=`) stays one link away for team accounts. Two-step accounts continue
 * at `/login/mfa` and come back here (`next`). `inline` (FE-PUB-005): inside a dialog that carries the
 * title — no card and no page heading.
 *
 *   auth/otp/send/ {phone, purpose: otp_login} · auth/otp/verify/ {phone, code} (shared 3/hour limit)
 */
import { useQueryClient } from "@tanstack/react-query";
import { MessageCircle } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { PhoneInput } from "@/components/ui/MarketInputs";
import { Alert, Card } from "@/components/ui/Surface";
import { CodeField, EmailCodeNotice, FormError, linkClass, ResendButton, SwitchChannelButton, useCommonError, useSendError } from "@/features/auth/parts";
import { LOCALE_COOKIE } from "@/i18n/config";
import { sendOtp, verifyOtp, type CodeChannel } from "@/lib/api";
import { toApiError } from "@/lib/api/errors";
import { readCookie } from "@/lib/api/interceptors";
import { isPlausiblePhone } from "@/lib/format/phone";
import { parseLoginResponse } from "@/lib/session/login-response";
import { setMfaChallenge } from "@/lib/session/mfa-challenge";
import { localeToApply } from "@/lib/session/post-sign-in";
import type { Session } from "@/lib/session/types";
import { fetchSession, SESSION_QUERY_KEY } from "@/lib/session/use-session";

export function LinkSignIn({ reason, inline = false }: { reason: "signed_out" | "link_scope"; inline?: boolean }) {
  const t = useTranslations("consumer.signInSheet");
  const ta = useTranslations("auth");
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const here = search ? `${pathname}?${search}` : pathname;
  const qc = useQueryClient();
  const common = useCommonError();
  const [phone, setPhone] = useState("");
  const [phoneError, setPhoneError] = useState<string>();
  const sendError = useSendError();
  const [sent, setSent] = useState(false);
  const [channel, setChannel] = useState<CodeChannel>("whatsapp");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send() {
    if (busy) return;
    if (!isPlausiblePhone(phone)) return setPhoneError(ta("phone.invalid"));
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
      const outcome = parseLoginResponse(res.data);
      if (outcome.kind === "unexpected") return setError(ta("errors.server"));
      if (outcome.kind === "mfa_required" || outcome.kind === "mfa_enrollment_required") {
        const enrol = outcome.kind === "mfa_enrollment_required";
        setMfaChallenge({ token: outcome.token, purpose: enrol ? "enroll" : "verify", methods: enrol ? [] : outcome.methods, next: here });
        return router.push(enrol ? "/login/mfa/setup" : "/login/mfa");
      }
      // Signed in: everything read under the old (or no) session is stale. Read the session again in
      // place (reset, not remove: the page is watching that query), then the rest.
      await qc.resetQueries({ queryKey: SESSION_QUERY_KEY });
      const session =
        qc.getQueryData<Session | null>(SESSION_QUERY_KEY) ??
        (await qc.fetchQuery({ queryKey: SESSION_QUERY_KEY, queryFn: () => fetchSession() }).catch(() => null));
      const lang = localeToApply(session?.locale, readCookie(LOCALE_COOKIE));
      if (lang) {
        document.cookie = `${LOCALE_COOKIE}=${lang};path=/;max-age=${60 * 60 * 24 * 365};SameSite=Lax`;
        return window.location.reload();
      }
      await qc.resetQueries({ predicate: (q) => q.queryKey[0] !== SESSION_QUERY_KEY[0] });
    } catch (e) {
      setCode("");
      setError(common(e) ?? (toApiError(e).status === 403 ? ta("login.inactive") : ta("code.wrong")));
    } finally {
      setBusy(false);
    }
  }

  const content = (
    <div className="space-y-4">
      {inline ? (
        <p className="text-sm text-muted">{t("body")}</p>
      ) : (
        <div className="flex items-start gap-3">
          <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-subtle text-brand-fg">
            <MessageCircle className="size-5" />
          </span>
          <div className="space-y-1">
            <h1 className="text-xl font-semibold text-default">{t(reason === "link_scope" ? "titleScope" : "title")}</h1>
            <p className="text-sm text-muted">{t("body")}</p>
          </div>
        </div>
      )}
      {!sent ? (
        <form
          noValidate
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void send();
          }}
        >
          <Field label={ta("phone.label")} helper={ta("phone.help")} error={phoneError} required>
            <PhoneInput
              size="lg"
              countryLabel={ta("phone.country")}
              value={phone}
              onChange={(v) => {
                setPhone(v);
                setPhoneError(undefined);
              }}
            />
          </Field>
          <FormError>{error}</FormError>
          <Button type="submit" size="lg" className="w-full" loading={busy}>
            {ta("code.send")}
          </Button>
        </form>
      ) : (
        <form
          noValidate
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void verify();
          }}
        >
          {channel === "email" ? (
            <EmailCodeNotice phone={phone} />
          ) : (
            <Alert tone="info" title={ta("code.sentTitle")}>
              {ta.rich("code.sentTo", { phone: () => <bdi dir="ltr">{phone}</bdi> })}
            </Alert>
          )}
          <CodeField value={code} onChange={setCode} />
          <FormError>{error}</FormError>
          <Button type="submit" size="lg" className="w-full" loading={busy} disabled={code.length < 6}>
            {t("continue")}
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
              {ta("code.otherNumber")}
            </Button>
          </div>
        </form>
      )}
      <p className="border-t border-default pt-4 text-sm text-muted">
        {t.rich("password", { link: (c) => <Link className={linkClass} href={`/login?next=${encodeURIComponent(here)}`}>{c}</Link> })}
      </p>
    </div>
  );
  return inline ? content : <Card className="p-5">{content}</Card>;
}
