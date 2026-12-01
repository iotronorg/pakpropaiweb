/**
 * Browser Sentry (Next.js loads this file in the client bundle; the former
 * root sentry.client.config.ts was never loaded under Turbopack).
 */
import * as Sentry from "@sentry/nextjs";
import { scrubEvent } from "@/lib/telemetry/scrub";
import { sharedSentryOptions } from "@/lib/telemetry/sentry-options";

Sentry.init({
  ...sharedSentryOptions,
  replaysOnErrorSampleRate: 1.0,
  replaysSessionSampleRate: process.env.NODE_ENV === "production" ? 0.05 : 0,
  integrations: [Sentry.replayIntegration({ maskAllText: true, maskAllInputs: true, blockAllMedia: true })],
  ignoreErrors: [
    // Browser noise — not actionable
    "ResizeObserver loop limit exceeded",
    "ResizeObserver loop completed with undelivered notifications",
    /^NetworkError/,
    /^Failed to fetch/,
    /^Load failed/,
    "AbortError",
  ],
  beforeSend(event, hint) {
    // Drop events with no stack trace (minification noise)
    if (!event.exception?.values?.[0]?.stacktrace?.frames?.length) return null;
    return scrubEvent(event, hint);
  },
});

export const onRouterTransitionStart = Sentry.captureRouterTransitionStart;
