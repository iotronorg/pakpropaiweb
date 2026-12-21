/**
 * Options shared by the client, server and edge Sentry configs.
 * No PII by default (`sendDefaultPii: false`); every event and breadcrumb is
 * scrubbed (see ./scrub).
 */
import type { Breadcrumb, ErrorEvent, EventHint } from "@sentry/nextjs";
import { scrubBreadcrumb, scrubEvent, scrubTransaction, type TransactionEvent } from "./scrub";

export const sharedSentryOptions = {
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.NODE_ENV ?? "development",
  release: process.env.NEXT_PUBLIC_APP_VERSION,
  tracesSampleRate: process.env.NODE_ENV === "production" ? 0.1 : 0,
  sendDefaultPii: false,
  debug: false,
  beforeBreadcrumb: (crumb: Breadcrumb) => scrubBreadcrumb(crumb),
  beforeSend: (event: ErrorEvent, hint: EventHint) => scrubEvent(event, hint),
  beforeSendTransaction: (event: TransactionEvent) => scrubTransaction(event),
};
