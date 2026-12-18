"use client";

/**
 * SCR-AUTH-006 enrolment required at sign-in (FE-AUTH-003) at /login/mfa/setup — when the backend enforces
 * MFA (`MFA_ENFORCE`) for an owner, org admin or platform staff account that hasn't enrolled. The spec put
 * it under /account/security, but that area requires a session and this user has none yet (FE-ADR-037).
 * The enrolment challenge comes from /login in memory; confirming signs the user in (cookies with
 * `mfa: true`), then the usual routing. A stale session from another account would take precedence over
 * the challenge on the backend (FBG-077), so it is signed out first (best effort).
 */
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Alert } from "@/components/ui/Surface";
import { logout } from "@/lib/api";
import { challengeEndsAt, clearMfaChallenge, getMfaChallenge, type MfaChallenge } from "@/lib/session/mfa-challenge";
import { usePostSignIn } from "@/lib/session/post-sign-in";
import { EnrolFlow } from "./EnrolFlow";
import { StepOver } from "./MfaPage";
import { AuthCard, AuthShell } from "./parts";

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
    <AuthShell title={t("requiredTitle")} languagePicker={false}>
      {state === "flow" && challenge ? (
        <EnrolFlow
          token={challenge.token}
          endsAt={challengeEndsAt(challenge)}
          account={t("yourAccount")}
          doneLabel={t("continue")}
          intro={
            <>
              {challenge.passwordSaved && (
                <Alert tone="success" title={tm("passwordSaved.title")}>
                  {t("passwordSaved")}
                </Alert>
              )}
              <p className="text-sm text-default">{t("requiredBody")}</p>
            </>
          }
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
        <AuthCard>
          <Alert tone="info" title={tm("noAccess.title")}>
            {tm("noAccess.body")}
          </Alert>
        </AuthCard>
      ) : (
        <StepOver body={t("expired")} next={challenge?.next ?? null} />
      )}
    </AuthShell>
  );
}
