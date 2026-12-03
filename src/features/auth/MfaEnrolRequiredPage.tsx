"use client";

/**
 * SCR-AUTH-006 enrolment required at sign-in (FE-AUTH-003) at /login/mfa/setup — when the backend enforces
 * MFA (`MFA_ENFORCE`) for an owner, org admin or platform staff account that hasn't enrolled. The spec put
 * it under /account/security, but that area requires a session and this user has none yet (FE-ADR-037).
 * The enrolment challenge comes from /login in memory; confirming signs the user in (cookies with
 * `mfa: true`), then the usual routing. A stale session from another account would take precedence over
 * the challenge on the backend (FBG-077), so it is signed out first (best effort).
 */
import { ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Alert, Card } from "@/components/ui/Surface";
import { logout } from "@/lib/api";
import { clearMfaChallenge, getMfaChallenge, type MfaChallenge } from "@/lib/session/mfa-challenge";
import { usePostSignIn } from "@/lib/session/post-sign-in";
import { EnrolFlow } from "./EnrolFlow";

export function MfaEnrolRequiredPage() {
  const t = useTranslations("mfaSetup");
  const tm = useTranslations("mfa");
  const afterSignIn = usePostSignIn();
  const [challenge] = useState<MfaChallenge | null>(() => getMfaChallenge(Date.now(), "enroll"));
  const [state, setState] = useState<"flow" | "expired" | "noAccess">(challenge ? "flow" : "expired");

  useEffect(() => {
    if (challenge) logout().catch(() => undefined);
  }, [challenge]);

  return (
    <div className="flex min-h-dvh items-center justify-center bg-canvas px-4 py-10">
      <div className="w-full max-w-lg space-y-6">
        <div className="text-center">
          <span aria-hidden className="mx-auto mb-3 flex size-12 items-center justify-center rounded-full bg-[var(--ds-brand-subtle)] text-[var(--ds-brand-fg)]">
            <ShieldCheck className="size-6" />
          </span>
          <h1 className="text-2xl font-semibold text-default">{t("requiredTitle")}</h1>
        </div>
        {state === "flow" && challenge ? (
          <EnrolFlow
            token={challenge.token}
            account={t("yourAccount")}
            doneLabel={t("continue")}
            intro={<p className="text-sm text-default">{t("requiredBody")}</p>}
            onExpired={() => {
              clearMfaChallenge();
              setState("expired");
            }}
            onDone={async (user) => {
              clearMfaChallenge();
              if ((await afterSignIn(user, challenge.next)) === "no-access") setState("noAccess");
            }}
          />
        ) : state === "noAccess" ? (
          <Card>
            <div className="p-5">
              <Alert tone="info" title={tm("noAccess.title")}>
                {tm("noAccess.body")}
              </Alert>
            </div>
          </Card>
        ) : (
          <Card>
            <div className="space-y-4 p-5">
              <Alert tone="info" title={tm("expired.title")}>
                {t("expired")}
              </Alert>
              <Link
                href="/login"
                className="flex h-9 w-full items-center justify-center rounded-control border border-default bg-surface text-sm font-medium text-default hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              >
                {tm("signInAgain")}
              </Link>
            </div>
          </Card>
        )}
      </div>
    </div>
  );
}
