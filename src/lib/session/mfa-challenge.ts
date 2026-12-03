/**
 * FE-AUTH-002: the second-step challenge between /login and /login/mfa. Held in module memory only —
 * never in storage or the URL — so a reload or a new tab drops it (the user signs in again). The backend's
 * challenge is signed, single-use and expires after 5 minutes (apps/users/mfa.py CHALLENGE_MAX_AGE).
 */
export type MfaMethod = "totp" | "recovery_code";
export type MfaChallenge = { token: string; methods: MfaMethod[]; issuedAt: number; next: string | null };

export const MFA_CHALLENGE_TTL_MS = 5 * 60_000;

let current: MfaChallenge | null = null;

export function setMfaChallenge(c: Omit<MfaChallenge, "issuedAt">, now = Date.now()): void {
  current = { ...c, issuedAt: now };
}

/** The live challenge, or null when there is none or it has expired. */
export function getMfaChallenge(now = Date.now()): MfaChallenge | null {
  if (current && now - current.issuedAt >= MFA_CHALLENGE_TTL_MS) current = null;
  return current;
}

export function clearMfaChallenge(): void {
  current = null;
}
