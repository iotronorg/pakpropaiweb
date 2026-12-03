"use client";

/**
 * SCR-AUTH-002 two-step verification (FE-AUTH-002) at /login/mfa, against pakpropai@b25ddb2
 * apps/users/mfa_views.MfaVerifyView:
 *
 *   POST auth/mfa/verify/ {mfa_token, code} → {user, method: "totp"|"recovery", recovery_codes_remaining}
 *        + auth cookies. 400 wrong/used code (the challenge stays valid), 401 challenge expired/used,
 *        429 locked (5 wrong codes → 15 min) or throttled (20/min).
 *
 * The challenge comes from /login in memory (`mfa-challenge.ts`); without it the page says to sign in again.
 * The backend doesn't report attempts left, so the page counts this visit's wrong codes, warns before the
 * lock and shows it after the fifth (the backend's count is per account, so an earlier visit's wrong codes
 * can bring the lock sooner — the 429 then shows it). After a recovery code, the page says how many remain before continuing.
 */
import { KeyRound, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Alert, Card } from "@/components/ui/Surface";
import { api } from "@/lib/api";
import { toApiError } from "@/lib/api/errors";
import { clearMfaChallenge, getMfaChallenge, type MfaChallenge } from "@/lib/session/mfa-challenge";
import { usePostSignIn } from "@/lib/session/post-sign-in";
import type { User } from "@/types";

/** Wrong codes before the backend locks the second step (apps/users/mfa.py MAX_FAILURES). */
export const MFA_MAX_FAILURES = 5;

type VerifyResponse = { user: User; method: "totp" | "recovery"; recovery_codes_remaining: number };

export const cleanTotp = (v: string) => v.replace(/\D/g, "").slice(0, 6);

export function MfaPage() {
  const t = useTranslations("mfa");
  // Read once: the challenge is cleared after use and must not reappear on re-render.
  const [challenge] = useState<MfaChallenge | null>(() => getMfaChallenge(Date.now(), "verify"));
  return (
    <div className="flex min-h-dvh items-center justify-center bg-canvas px-4 py-10">
      <div className="w-full max-w-sm space-y-6">
        <div className="text-center">
          <span aria-hidden className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full bg-[var(--ds-brand-subtle)] text-[var(--ds-brand-fg)]">
            <ShieldCheck className="size-6" />
          </span>
          <h1 className="text-2xl font-semibold text-default">{t("title")}</h1>
        </div>
        {challenge ? <MfaForm challenge={challenge} /> : <Expired />}
      </div>
    </div>
  );
}

function Expired() {
  const t = useTranslations("mfa");
  return (
    <Card>
      <div className="space-y-4 p-5">
        <Alert tone="info" title={t("expired.title")}>
          {t("expired.body")}
        </Alert>
        <SignInAgain />
      </div>
    </Card>
  );
}

function SignInAgain() {
  const t = useTranslations("mfa");
  return (
    <Link
      href="/login"
      className="flex h-9 w-full items-center justify-center rounded-control border border-default bg-surface text-sm font-medium text-default hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      {t("signInAgain")}
    </Link>
  );
}

function MfaForm({ challenge }: { challenge: MfaChallenge }) {
  const t = useTranslations("mfa");
  const afterSignIn = usePostSignIn();
  const canRecover = challenge.methods.includes("recovery_code");
  const [useRecovery, setUseRecovery] = useState(!challenge.methods.includes("totp"));
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failures, setFailures] = useState(0);
  const [state, setState] = useState<"form" | "expired" | "locked" | "noAccess" | { recoveryLeft: number; user: User }>("form");

  const ready = useRecovery ? code.trim().length >= 8 : code.length === 6;

  async function submit() {
    if (!ready || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await api.post<VerifyResponse>("/auth/mfa/verify/", { mfa_token: challenge.token, code: code.trim() });
      clearMfaChallenge();
      if (res.data.method === "recovery") {
        setState({ recoveryLeft: res.data.recovery_codes_remaining, user: res.data.user });
        return;
      }
      await proceed(res.data.user);
    } catch (e) {
      const err = toApiError(e);
      setCode("");
      if (err.status === 401) {
        clearMfaChallenge();
        setState("expired");
      } else if (err.status === 429) {
        setState("locked");
      } else {
        const n = failures + 1;
        setFailures(n);
        // The backend locks once the fifth wrong code is counted (check_not_locked: failures >= MAX_FAILURES).
        if (n >= MFA_MAX_FAILURES) {
          setState("locked");
          return;
        }
        setError(n >= MFA_MAX_FAILURES - 2 ? t("wrongCodeWarn", { left: MFA_MAX_FAILURES - n }) : t("wrongCode"));
      }
    } finally {
      setBusy(false);
    }
  }

  async function proceed(user: User) {
    const r = await afterSignIn(user, challenge.next);
    if (r === "no-access") setState("noAccess");
  }

  if (state === "expired") {
    return (
      <Card>
        <div className="space-y-4 p-5">
          <Alert tone="info" title={t("expired.title")}>
            {t("expired.body")}
          </Alert>
          <SignInAgain />
        </div>
      </Card>
    );
  }
  if (state === "locked") {
    return (
      <Card>
        <div className="space-y-4 p-5">
          <Alert tone="danger" title={t("locked.title")}>
            {t("locked.body")}
          </Alert>
          <SignInAgain />
        </div>
      </Card>
    );
  }
  if (state === "noAccess") {
    return (
      <Card>
        <div className="p-5">
          <Alert tone="info" title={t("noAccess.title")}>
            {t("noAccess.body")}
          </Alert>
        </div>
      </Card>
    );
  }
  if (typeof state === "object") {
    return (
      <Card>
        <div className="space-y-4 p-5">
          <Alert tone={state.recoveryLeft <= 3 ? "warning" : "success"} title={t("recoveryUsed.title")}>
            {t("recoveryUsed.body", { count: state.recoveryLeft })}
          </Alert>
          <Button className="w-full" onClick={() => void proceed(state.user)}>
            {t("continue")}
          </Button>
        </div>
      </Card>
    );
  }

  return (
    <Card>
      <form
        noValidate
        className="space-y-4 p-5"
        onSubmit={(e) => {
          e.preventDefault();
          void submit();
        }}
      >
        <p className="text-sm text-muted">{useRecovery ? t("recoveryBody") : t("totpBody")}</p>
        {useRecovery ? (
          <Field label={t("recoveryLabel")} helper={t("recoveryHelp")}>
            <Input
              key="recovery"
              dir="ltr"
              autoFocus
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={20}
              className="font-mono"
              placeholder="abcde-fghjk"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
          </Field>
        ) : (
          <Field label={t("totpLabel")} helper={t("totpHelp")}>
            <Input
              key="totp"
              dir="ltr"
              autoFocus
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]*"
              maxLength={6}
              className="text-center font-mono text-lg tracking-[0.4em]"
              placeholder="000000"
              value={code}
              onChange={(e) => setCode(cleanTotp(e.target.value))}
            />
          </Field>
        )}
        <div aria-live="polite">{error && <Alert tone="danger" title={t("wrongTitle")}>{error}</Alert>}</div>
        <Button type="submit" className="w-full" loading={busy} disabled={!ready}>
          {t("verify")}
        </Button>
        {canRecover && challenge.methods.includes("totp") && (
          <button
            type="button"
            onClick={() => {
              setUseRecovery((v) => !v);
              setCode("");
              setError(null);
            }}
            className="flex w-full items-center justify-center gap-1.5 rounded-control py-1 text-sm font-medium text-[var(--ds-brand-fg)] hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            <KeyRound aria-hidden className="size-4" />
            {useRecovery ? t("useApp") : t("useRecovery")}
          </button>
        )}
        <p className="text-center text-xs text-muted">
          {t.rich("lost", { link: (chunks) => <Link href="/login" className="underline">{chunks}</Link> })}
        </p>
      </form>
    </Card>
  );
}
