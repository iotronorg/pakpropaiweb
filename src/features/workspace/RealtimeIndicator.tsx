"use client";

/**
 * Header note when live updates stop (FE-FOUND-017). Silent while connected, connecting, or where the
 * server doesn't offer live updates (`unavailable`, `idle`): screens keep refreshing on their own timers.
 */
import { CloudOff, RefreshCw } from "lucide-react";
import { useTranslations } from "next-intl";
import { Tooltip } from "@/components/ui/Tooltip";
import { useRealtimeStatus } from "@/lib/realtime/react";

export function RealtimeIndicator() {
  const t = useTranslations("workspace.realtime");
  const status = useRealtimeStatus();
  const state = status === "offline" ? "offline" : status === "reconnecting" ? "reconnecting" : null;
  return (
    <div role="status" aria-live="polite" className="contents">
      {state && (
        <Tooltip content={t(`${state}Hint`)} side="bottom">
          <span
            tabIndex={0}
            className="inline-flex h-8 items-center gap-1.5 rounded-full border border-warning-border bg-warning-subtle px-2.5 text-xs font-medium text-warning-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            {state === "offline" ? (
              <CloudOff aria-hidden className="size-3.5" />
            ) : (
              <RefreshCw aria-hidden className="size-3.5 motion-safe:animate-spin" />
            )}
            <span className="max-sm:sr-only">{t(state)}</span>
            <span className="sr-only">. {t(`${state}Hint`)}</span>
          </span>
        </Tooltip>
      )}
    </div>
  );
}
