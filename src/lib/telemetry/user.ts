/**
 * Sentry user context: the user id only (no phone, email or name — see
 * ./scrub, which also strips anything else). Set when the session
 * loads; cleared on sign-out or when it has ended (FE-FOUND-018).
 */
import * as Sentry from "@sentry/nextjs";

export function setTelemetryUser(id: string | null | undefined): void {
  Sentry.setUser(id ? { id } : null);
}
