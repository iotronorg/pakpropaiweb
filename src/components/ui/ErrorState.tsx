"use client";

/**
 * ErrorState — plain message, retry, request reference. FRONTEND_DESIGN_SYSTEM §6,
 * FRONTEND_ARCHITECTURE §5.3. Accepts any thrown value and normalises it.
 */
import { createElement } from "react";
import { AlertCircle, Lock, WifiOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { toApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { isOnline } from "@/lib/use-online";
import { cn } from "@/lib/utils";
import { Button } from "./Button";

export function ErrorState({
  error,
  title,
  onRetry,
  variant = "inline",
  headingLevel,
  className,
}: {
  error: unknown;
  title?: string;
  onRetry?: () => void;
  /** "inline" inside a card/widget; "page" for a whole route. */
  variant?: "inline" | "page";
  /** Render the title as a heading: 1 when the error replaces a whole page's content, so the page keeps an h1 (FE-QA-003). */
  headingLevel?: 1 | 2 | 3;
  className?: string;
}) {
  const t = useTranslations("ui.error");
  const errorMessage = useErrorMessage();
  const e = toApiError(error);
  const Icon = e.kind === "network" ? WifiOff : e.kind === "forbidden" || e.kind === "not_found" ? Lock : AlertCircle;
  const heading =
    title ??
    t(`title.${e.kind === "network" ? (isOnline() ? "unreachable" : "network") : e.kind === "forbidden" || e.kind === "not_found" ? e.kind : "other"}`);
  const retryable = onRetry && e.kind !== "forbidden" && e.kind !== "not_found";

  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center text-center",
        variant === "page" ? "px-6 py-24" : "px-4 py-8",
        className,
      )}
    >
      <Icon aria-hidden className="mb-3 size-6 text-danger-fg" />
      {headingLevel ? (
        createElement(`h${headingLevel}`, { className: "text-base font-semibold text-default" }, heading)
      ) : (
        <p className="text-base font-semibold text-default">{heading}</p>
      )}
      <p className="mt-1 max-w-[52ch] text-sm text-muted">{errorMessage(e)}</p>
      {e.requestId && (
        <p className="mt-2 text-xs text-subtle">
          {t("reference")} <span className="font-mono select-all">{e.requestId}</span>
        </p>
      )}
      {retryable && (
        <Button variant="secondary" size="sm" className="mt-4" onClick={onRetry}>
          {t("retry")}
        </Button>
      )}
    </div>
  );
}
