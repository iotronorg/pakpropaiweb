/**
 * Normalises the backend's sign-in responses (verified @ pakpropai 0dc22d9):
 *
 *   POST auth/login/       → the user object itself          (apps/users/views.py LoginView)
 *   POST auth/otp/verify/  → { user: {...} }                   (OTPVerifyView)
 *   either, when MFA applies (apps/users/mfa.py login_response):
 *     { mfa_required: true, mfa_token, methods }               — enrolled user, second step needed
 *     { mfa_enrollment_required: true, mfa_token }             — enrolment enforced
 *
 * No tokens are set for the MFA variants. The MFA step itself is FE-AUTH-002;
 * until then callers show an explanation instead of "invalid credentials".
 * `mfa_token` is deliberately not returned here (memory-only handling belongs to FE-AUTH-002).
 */
import type { User } from "@/types";

export type LoginOutcome =
  | { kind: "signed_in"; user: User }
  | { kind: "mfa_required" }
  | { kind: "mfa_enrollment_required" }
  | { kind: "unexpected" };

export function parseLoginResponse(data: unknown): LoginOutcome {
  if (!data || typeof data !== "object") return { kind: "unexpected" };
  const body = data as Record<string, unknown>;
  if (body.mfa_required === true) return { kind: "mfa_required" };
  if (body.mfa_enrollment_required === true) return { kind: "mfa_enrollment_required" };
  const candidate = (body.user && typeof body.user === "object" ? body.user : body) as Record<string, unknown>;
  if (typeof candidate.id === "string" && typeof candidate.role === "string") return { kind: "signed_in", user: candidate as unknown as User };
  return { kind: "unexpected" };
}
