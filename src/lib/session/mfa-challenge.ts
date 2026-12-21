/**
 * FE-AUTH-002/003: the challenge between /login and /login/mfa (purpose "verify") or /login/mfa/setup
 * (purpose "enroll", when the backend enforces enrolment). Held in module memory only —
 * never in storage or the URL — so a reload or a new tab drops it (the user signs in again). The backend's
 * challenge is signed, single-use and expires after 5 minutes (apps/users/mfa.py CHALLENGE_MAX_AGE).
 */
export type MfaMethod = "totp" | "recovery_code";
export type MfaPurpose = "verify" | "enroll";
export type MfaChallenge = { token: string; purpose: MfaPurpose; methods: MfaMethod[]; issuedAt: number; next: string | null; passwordSaved?: boolean };

export const MFA_CHALLENGE_TTL_MS = 5 * 60_000;

/** When the step ends, as a browser time. */
export const challengeEndsAt = (c: MfaChallenge) => c.issuedAt + MFA_CHALLENGE_TTL_MS;

let current: MfaChallenge | null = null;

export function setMfaChallenge(c: Omit<MfaChallenge, "issuedAt">, now = Date.now()): void {
  current = { ...c, issuedAt: now };
}

/** The live challenge (of `purpose`, when given), or null when there is none or it has expired. */
export function getMfaChallenge(now = Date.now(), purpose?: MfaPurpose): MfaChallenge | null {
  if (current && now - current.issuedAt >= MFA_CHALLENGE_TTL_MS) current = null;
  return current && (!purpose || current.purpose === purpose) ? current : null;
}

export function clearMfaChallenge(): void {
  current = null;
}
