"use client";

/**
 * The text to show for a failed request (KI-FE-102): the backend's own words when it wrote some, otherwise ours in
 * the reader's language (`ui.error.message.<kind>`) — no connection, a server fault, an empty answer.
 *
 *   const errorMessage = useErrorMessage();
 *   toast({ tone: "error", title: t("failed"), description: errorMessage(e) });
 */
import { useTranslations } from "next-intl";
import { useCallback } from "react";
import { ownMessage, toApiError } from "./errors";

export function useErrorMessage(): (error: unknown) => string {
  const t = useTranslations("ui.error.message");
  return useCallback((error: unknown) => ownMessage(error) ?? t(toApiError(error).kind), [t]);
}
