/**
 * Normalises the backend's sign-in responses (verified @ pakpropai 0dc22d9):
 *
 *   POST auth/login/       → the user object itself          (apps/users/views.py LoginView)
 *   POST auth/otp/verify/  → { user: {...} }                   (OTPVerifyView)
 *   either, when MFA applies (apps/users/mfa.py login_response):
 *     { mfa_required: true, mfa_token, methods }               — enrolled user, second step needed
 *     { mfa_enrollment_required: true, mfa_token }             — enrolment enforced
 *
 * No tokens are set for the MFA variants. `mfa_required` continues at /login/mfa (FE-AUTH-002) and
 * `mfa_enrollment_required` at /login/mfa/setup (FE-AUTH-003), the token kept in memory (`mfa-challenge.ts`).
 */
import type { User } from "@/types";
import type { MfaMethod } from "./mfa-challenge";

export type LoginOutcome =
  | { kind: "signed_in"; user: User }
  | { kind: "mfa_required"; token: string; methods: MfaMethod[] }
  | { kind: "mfa_enrollment_required"; token: string }
  | { kind: "unexpected" };

export function parseLoginResponse(data: unknown): LoginOutcome {
  if (!data || typeof data !== "object") return { kind: "unexpected" };
  const body = data as Record<string, unknown>;
  if (body.mfa_required === true) {
    if (typeof body.mfa_token !== "string" || !body.mfa_token) return { kind: "unexpected" };
    const methods = (Array.isArray(body.methods) ? body.methods : ["totp", "recovery_code"]).filter(
      (m): m is MfaMethod => m === "totp" || m === "recovery_code",
    );
    return { kind: "mfa_required", token: body.mfa_token, methods: methods.length ? methods : ["totp"] };
  }
  if (body.mfa_enrollment_required === true) {
    if (typeof body.mfa_token !== "string" || !body.mfa_token) return { kind: "unexpected" };
    return { kind: "mfa_enrollment_required", token: body.mfa_token };
  }
  const candidate = (body.user && typeof body.user === "object" ? body.user : body) as Record<string, unknown>;
  if (typeof candidate.id === "string" && typeof candidate.role === "string") return { kind: "signed_in", user: candidate as unknown as User };
  return { kind: "unexpected" };
}
