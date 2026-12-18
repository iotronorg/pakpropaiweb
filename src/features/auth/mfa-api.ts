/**
 * Two-step verification endpoints (FE-AUTH-003), verified against pakpropai@b25ddb2 apps/users/mfa_views.py:
 *
 *   GET  auth/mfa/                     → {enabled, required, enforced, recovery_codes_remaining}
 *   POST auth/mfa/totp/setup/          {mfa_token?} → {secret, otpauth_uri, qr_png (data URI)}; replaces an
 *                                       unconfirmed device; 400 when already enabled
 *   POST auth/mfa/totp/confirm/        {code, mfa_token?} → {recovery_codes, user} + new auth cookies with
 *                                       `mfa: true`; every other session is revoked; 400 wrong code, 429 locked
 *   POST auth/mfa/recovery-codes/      {code} (authenticator code only) → {recovery_codes}; old codes stop working
 *   POST auth/mfa/totp/replace/        {code} (authenticator or recovery code) → setup + {method,
 *                                       recovery_codes_remaining}; the old phone works until confirmed (UX-J12)
 *   POST auth/mfa/totp/replace/confirm/ {code} from the new phone → like totp/confirm; 400 wrong, 409 not
 *                                       started or older than 15 minutes
 *   POST auth/mfa/totp/disable/        {code} → 204 and the auth cookies are cleared (signed out); 403 where
 *                                       MFA is required for the account
 *
 * `mfa_token` is the enrolment challenge from a sign-in when the backend enforces enrolment (signed out).
 * The setup/confirm endpoints use the signed-in user when a valid session cookie is present, so the forced
 * flow clears any stale session first (FBG-077).
 */
import { useQuery } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { api } from "@/lib/api";
import { toApiError } from "@/lib/api/errors";
import type { User } from "@/types";

export type MfaStatus = { enabled: boolean; required: boolean; enforced: boolean; recovery_codes_remaining: number };
export type MfaSetup = { secret: string; otpauth_uri: string; qr_png: string };

/** Tries left after a wrong code, and how long a lock lasts (FBG-076); null when the answer doesn't say. */
export function mfaLimits(e: unknown): { left: number | null; minutes: number | null } {
  const body = isAxiosError(e) && e.response?.data && typeof e.response.data === "object" ? (e.response.data as Record<string, unknown>) : {};
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 ? v : null);
  const seconds = num(body.retry_after) ?? toApiError(e).retryAfterSeconds;
  return { left: num(body.attempts_remaining), minutes: seconds == null ? null : Math.max(1, Math.ceil(seconds / 60)) };
}

export const MFA_STATUS_KEY = ["auth", "mfa"] as const;

/** Moving two-step verification to a new phone (UX-J12). */
export const MOVE_PHONE_PATH = "/account/security/mfa/move";

/** Recovery codes running low (shown as a warning). */
export const LOW_RECOVERY_CODES = 3;

export function useMfaStatus() {
  return useQuery({
    queryKey: MFA_STATUS_KEY,
    queryFn: async () => (await api.get<MfaStatus>("/auth/mfa/")).data,
  });
}

const challenge = (token?: string) => (token ? { mfa_token: token } : {});

export const startMfaSetup = async (token?: string) =>
  (await api.post<MfaSetup>("/auth/mfa/totp/setup/", challenge(token))).data;

export const confirmMfaSetup = async (code: string, token?: string) =>
  (await api.post<{ recovery_codes: string[]; user: User }>("/auth/mfa/totp/confirm/", { code, ...challenge(token) })).data;

export const regenerateRecoveryCodes = async (code: string) =>
  (await api.post<{ recovery_codes: string[] }>("/auth/mfa/recovery-codes/", { code })).data.recovery_codes;

export const startMovePhone = async (code: string) => (await api.post<MfaSetup>("/auth/mfa/totp/replace/", { code })).data;

export const confirmMovePhone = async (code: string) =>
  (await api.post<{ recovery_codes: string[]; user: User }>("/auth/mfa/totp/replace/confirm/", { code })).data;

export const disableMfa = async (code: string) => {
  await api.post("/auth/mfa/totp/disable/", { code });
};

/** "ABCD EFGH …" — the manual key in groups of four, easier to type into an app. */
export const groupKey = (secret: string) => secret.replace(/(.{4})(?=.)/g, "$1 ");

/** Plain-text file of recovery codes for download. */
export function recoveryCodesFile(codes: string[], account: string, date: Date): string {
  return [
    "RealTron — two-step verification recovery codes",
    `Account: ${account}`,
    `Created: ${date.toISOString().slice(0, 10)}`,
    "",
    "Each code works once. Keep them somewhere safe.",
    "",
    ...codes,
    "",
  ].join("\n");
}
