/**
 * Sentry user context: the user id only (no phone, email or name — see
 * ./scrub, which also strips anything else). Set on sign-in and when the
 * persisted session rehydrates; cleared on sign-out (FE-FOUND-018).
 */
import * as Sentry from "@sentry/nextjs";

export function setTelemetryUser(id: string | null | undefined): void {
  Sentry.setUser(id ? { id } : null);
}
