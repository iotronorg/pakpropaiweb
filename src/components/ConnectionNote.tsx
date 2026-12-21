"use client";

/**
 * One quiet note when what is on screen may be out of date (UX-J13): no connection, or a refresh that failed
 * while the data stayed (see `lib/query-client.ts`). It goes by itself. The organization workspace already says
 * "Offline" in its header (RealtimeIndicator), so only the second one shows there. On a desktop it sits in the
 * empty middle of the header; on a phone, just below it.
 */
import { useQueryClient } from "@tanstack/react-query";
import { RefreshCw, WifiOff } from "lucide-react";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/Button";
import { refreshProblems, retryRefreshes } from "@/lib/query-client";
import { useOnline } from "@/lib/use-online";

export function ConnectionNote() {
  const t = useTranslations("ui.connection");
  const client = useQueryClient();
  const online = useOnline();
  const saidInHeader = (usePathname() ?? "").startsWith("/w/");
  const problems = refreshProblems(client);
  const stale = useSyncExternalStore(problems.subscribe, problems.get, problems.get).size > 0;
  const [busy, setBusy] = useState(false);
  const note = !online ? (saidInHeader ? null : "offline") : stale ? "stale" : null;

  return (
    <div aria-live="polite" className="pointer-events-none fixed inset-x-0 top-16 z-40 md:top-2 flex justify-center px-4 print:hidden">
      {note && (
        <div
          data-connection-note={note}
          className="pointer-events-auto flex max-w-xl items-center gap-3 rounded-card border border-warning-border bg-warning-subtle px-3 py-1.5 text-sm text-warning-fg shadow-md motion-safe:animate-[ds-fade-in_150ms_ease-out]"
        >
          {note === "offline" ? <WifiOff aria-hidden className="size-4 shrink-0" /> : <RefreshCw aria-hidden className="size-4 shrink-0" />}
          <span>{t(note)}</span>
          {note === "stale" && (
            <Button
              variant="secondary"
              size="sm"
              loading={busy}
              onClick={async () => {
                setBusy(true);
                await retryRefreshes(client);
                setBusy(false);
              }}
            >
              {t("retry")}
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
