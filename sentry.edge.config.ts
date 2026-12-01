import * as Sentry from "@sentry/nextjs";
import { sharedSentryOptions } from "@/lib/telemetry/sentry-options";

// Loaded by src/instrumentation.ts (edge runtime: proxy).
Sentry.init(sharedSentryOptions);
