"use client";

/**
 * SCR-AUTH-002 two-step verification (FE-AUTH-002) at /login/mfa, against pakpropai@c045d69
 * apps/users/mfa_views.MfaVerifyView:
 *
 *   POST auth/mfa/verify/ {mfa_token, code} → {user, method: "totp"|"recovery", recovery_codes_remaining}
 *        + auth cookies. 400 wrong/used code (the challenge stays valid), 401 challenge expired/used,
 *        429 locked (5 wrong codes → 15 min) or throttled (20/min).
 *
 * The challenge comes from /login in memory (`mfa-challenge.ts`); without it the page says to sign in again.
 * A wrong code says how many tries are left and a lock how long it lasts (FBG-076): the page warns near the
 * lock. After a recovery code, it says how many remain and offers to move to a new phone (UX-J12).
 */
import { KeyRound } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Surface";
import { api } from "@/lib/api";
import { toApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { challengeEndsAt, clearMfaChallenge, getMfaChallenge, type MfaChallenge } from "@/lib/session/mfa-challenge";
import { usePostSignIn } from "@/lib/session/post-sign-in";
import { signInPath } from "@/lib/session/sign-in-path";
import { SUPPORT_WHATSAPP } from "@/lib/support";
import type { User } from "@/types";
import { LOW_RECOVERY_CODES, mfaLimits, MOVE_PHONE_PATH } from "./mfa-api";
import { AppCodeField, AuthCard, AuthShell, cleanAnyCode, SupportLink } from "./parts";
import { useStepEnds } from "./use-step-ends";

/** Tries left from which the page warns about the lock. */
const WARN_FROM = 2;
/** The lock's length when the answer doesn't say. */
const LOCK_MINUTES = 15;

type VerifyResponse = { user: User; method: "totp" | "recovery"; recovery_codes_remaining: number };

export function MfaPage() {
  const t = useTranslations("mfa");
  // Read once: the challenge is cleared after use and must not reappear on re-render.
  const [challenge] = useState<MfaChallenge | null>(() => getMfaChallenge(Date.now(), "verify"));
  return (
    <AuthShell title={t("title")} languagePicker={false}>
      {challenge ? <MfaForm challenge={challenge} /> : <StepOver body={t("expired.body")} next={null} />}
    </AuthShell>
  );
}

/** The sign-in step is over (5 minutes, or a reload): start again, keeping where the person was going. */
export function StepOver({ body, next }: { body: string; next: string | null }) {
  const t = useTranslations("mfa");
  return (
    <AuthCard>
      <Alert tone="info" title={t("expired.title")}>
        {body}
      </Alert>
      <SignInAgain next={next} />
    </AuthCard>
  );
}

function SignInAgain({ next }: { next: string | null }) {
  const t = useTranslations("mfa");
  return (
    <Link href={signInPath(next)} className={buttonClasses("secondary", "md", "w-full")}>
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
  const [error, setError] = useState<{ title: string; body: string } | null>(null);
  const [state, setState] = useState<"form" | "expired" | "noAccess" | { lockedMinutes: number } | { recoveryLeft: number; user: User }>("form");

  const codeRef = useRef<HTMLInputElement>(null);
  const errorMessage = useErrorMessage();
  useStepEnds(state === "form" ? challengeEndsAt(challenge) : null, () => {
    clearMfaChallenge();
    setState("expired");
  });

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
      if (err.status === 400) setCode("");
      if (err.status === 401) {
        clearMfaChallenge();
        setState("expired");
      } else if (err.status === 429) {
        setState({ lockedMinutes: mfaLimits(e).minutes ?? LOCK_MINUTES });
      } else if (err.status === 400) {
        const { left } = mfaLimits(e);
        if (left === 0) return setState({ lockedMinutes: LOCK_MINUTES });
        setError({ title: t("wrongTitle"), body: left != null && left <= WARN_FROM ? t("wrongCodeWarn", { left }) : t("wrongCode") });
        codeRef.current?.focus();
      } else {
        // Offline or a server error says nothing about the code: it stays, to send again.
        setError({ title: t("notSent"), body: errorMessage(e) });
      }
    } finally {
      setBusy(false);
    }
  }

  async function proceed(user: User, to = challenge.next) {
    const r = await afterSignIn(user, to);
    if (r === "no-access") setState("noAccess");
  }

  if (state === "expired") return <StepOver body={t("expired.body")} next={challenge.next} />;
  if (typeof state === "object" && "lockedMinutes" in state) {
    return (
      <AuthCard>
        <Alert tone="danger" title={t("locked.title")}>
          {t("locked.body", { minutes: state.lockedMinutes })}
        </Alert>
        <SignInAgain next={challenge.next} />
      </AuthCard>
    );
  }
  if (state === "noAccess") {
    return (
      <AuthCard>
        <Alert tone="info" title={t("noAccess.title")}>
          {t("noAccess.body")}
        </Alert>
      </AuthCard>
    );
  }
  if (typeof state === "object") {
    const { recoveryLeft, user } = state;
    return (
      <AuthCard>
        <Alert tone={recoveryLeft === 0 ? "danger" : recoveryLeft <= LOW_RECOVERY_CODES ? "warning" : "success"} title={t("recoveryUsed.title")}>
          {t("recoveryUsed.body", { count: recoveryLeft })}
        </Alert>
        {recoveryLeft > 0 && (
          <>
            <p className="text-sm text-muted">{t("recoveryUsed.move")}</p>
            <Button className="w-full" onClick={() => void proceed(user, MOVE_PHONE_PATH)}>
              {t("recoveryUsed.moveAction")}
            </Button>
          </>
        )}
        <Button variant={recoveryLeft > 0 ? "secondary" : "primary"} className="w-full" onClick={() => void proceed(user)}>
          {t("continue")}
        </Button>
      </AuthCard>
    );
  }

  return (
    <AuthCard onSubmit={() => void submit()}>
      {challenge.passwordSaved && (
        <Alert tone="success" title={t("passwordSaved.title")}>
          {t("passwordSaved.body")}
        </Alert>
      )}
      <p className="text-sm text-muted">{useRecovery ? t("recoveryBody") : t("totpBody")}</p>
      {useRecovery ? (
        <Field label={t("recoveryLabel")} helper={t("recoveryHelp")}>
          <Input
            key="recovery"
            ref={codeRef}
            size="lg"
            dir="ltr"
            autoFocus
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            inputClassName="font-mono"
            placeholder="abcde-fghjk"
            value={code}
            onChange={(e) => setCode(cleanAnyCode(e.target.value))}
          />
        </Field>
      ) : (
        <AppCodeField key="totp" inputRef={codeRef} autoFocus label={t("totpLabel")} helper={t("totpHelp")} value={code} onChange={setCode} />
      )}
      <div aria-live="polite">{error && <Alert tone="danger" title={error.title}>{error.body}</Alert>}</div>
      <Button type="submit" size="lg" className="w-full" loading={busy} disabled={!ready}>
        {t("verify")}
      </Button>
      {canRecover && challenge.methods.includes("totp") && (
        <Button
          type="button"
          variant="link"
          className="w-full justify-center"
          icon={<KeyRound aria-hidden className="size-4" />}
          onClick={() => {
            setUseRecovery((v) => !v);
            setCode("");
            setError(null);
          }}
        >
          {useRecovery ? t("useApp") : t("useRecovery")}
        </Button>
      )}
      {useRecovery && (
        <div className="space-y-2 border-t border-default pt-4">
          <p className="text-[13px] text-muted">{SUPPORT_WHATSAPP ? t("lost") : t("lostNoNumber")}</p>
          <SupportLink>{t("contactSupport")}</SupportLink>
        </div>
      )}
    </AuthCard>
  );
}
