/**
 * Next.js instrumentation (must live in src/ because the app uses a src dir,
 * and must export `register`). Starts Sentry for the server and edge
 * runtimes and reports server request errors.
 */
import * as Sentry from "@sentry/nextjs";

export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") await import("../sentry.server.config");
  if (process.env.NEXT_RUNTIME === "edge") await import("../sentry.edge.config");
}

export const onRequestError = Sentry.captureRequestError;
