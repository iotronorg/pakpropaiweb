"use client";

import { useRouter } from "next/navigation";
import { parseLoginResponse } from "@/lib/session/login-response";
import { setMfaChallenge } from "@/lib/session/mfa-challenge";
import { usePostSignIn } from "@/lib/session/post-sign-in";

/** What every sign-in answer leads to: the second step, MFA set-up, or the user's home. */
export function useCompleteSignIn() {
  const router = useRouter();
  const afterSignIn = usePostSignIn();
  return async function complete(data: unknown, next: string | null, { passwordSaved = false } = {}): Promise<"redirected" | "no-access" | "unexpected"> {
    const outcome = parseLoginResponse(data);
    if (outcome.kind === "unexpected") return "unexpected";
    if (outcome.kind === "mfa_required") {
      setMfaChallenge({ token: outcome.token, purpose: "verify", methods: outcome.methods, next, passwordSaved });
      router.push("/login/mfa");
      return "redirected";
    }
    if (outcome.kind === "mfa_enrollment_required") {
      setMfaChallenge({ token: outcome.token, purpose: "enroll", methods: [], next, passwordSaved });
      router.push("/login/mfa/setup");
      return "redirected";
    }
    return afterSignIn(outcome.user, next);
  };
}
