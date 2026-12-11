"use client";

/** SCR-ACC-002 — where you are signed in (FBG-080): end one session, or every other one. */
import { Monitor, Smartphone } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Card, CardHeader } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { toApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { formatDateTime, type AppLocale } from "@/lib/format";
import { useSession } from "@/lib/session/use-session";
import { deviceName, useEndSession, useSessions } from "./sessions-api";

export function SessionsCard() {
  const errorMessage = useErrorMessage();
  const t = useTranslations("accountSecurity.sessions");
  const locale = useLocale() as AppLocale;
  const { data: session } = useSession();
  const q = useSessions();
  const end = useEndSession();
  const toast = useToast();
  const [confirmAll, setConfirmAll] = useState(false);
  const rows = q.data ?? [];
  // Without a "this device" row the backend can't tell this sign-in apart and would end it too.
  const canEndOthers = rows.some((r) => r.current) && rows.length > 1;

  return (
    <Card>
      <CardHeader title={t("title")} description={t("body")} level={2} />
      <div className="space-y-3 px-4 py-3">
        {q.isPending ? (
          <Skeleton className="h-16 w-full" />
        ) : q.error ? (
          <ErrorState error={q.error} onRetry={() => q.refetch()} />
        ) : rows.length === 0 ? (
          <p className="text-sm text-muted">{t("empty")}</p>
        ) : (
          <ul className="divide-y divide-[var(--ds-border-default)]" aria-label={t("title")}>
            {rows.map((r) => {
              const { browser, system } = deviceName(r.device);
              const name = browser && system ? t("device", { browser, system }) : (browser ?? system ?? t("unknown"));
              const when = formatDateTime(r.last_used_at, { locale, timeZone: session?.timeZone ?? undefined });
              const Icon = system && ["iPhone", "iPad", "Android"].includes(system) ? Smartphone : Monitor;
              return (
                <li key={r.id} className="flex items-center gap-3 py-2">
                  <Icon aria-hidden className="size-5 shrink-0 text-muted" />
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="flex flex-wrap items-center gap-2 font-medium text-default">
                      <bdi>{name}</bdi>
                      {r.current && <StatusBadge tone="success" label={t("current")} />}
                    </p>
                    <p className="text-[13px] text-muted">
                      {t("lastUsed", { date: when })}
                      {r.ip && (
                        <>
                          {" · "}
                          <bdi dir="ltr">{r.ip}</bdi>
                        </>
                      )}
                    </p>
                  </div>
                  {!r.current && (
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={end.isPending}
                      aria-label={t("endLabel", { device: name, date: when })}
                      onClick={() =>
                        end.mutate(r.id, {
                          onSuccess: () => toast({ tone: "success", title: t("ended") }),
                          // 404: it ended meanwhile, which is what was asked; the list reloads.
                          onError: (e) => toApiError(e).kind !== "not_found" && toast({ tone: "error", title: t("failed"), description: errorMessage(e) }),
                        })
                      }
                    >
                      {t("end")}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {canEndOthers && (
          <Button variant="secondary" onClick={() => setConfirmAll(true)}>
            {t("endOthers")}
          </Button>
        )}
      </div>
      <ConfirmDialog
        open={confirmAll}
        onOpenChange={setConfirmAll}
        title={t("confirmTitle")}
        description={t("confirmBody")}
        confirmLabel={t("endOthers")}
        cancelLabel={t("cancel")}
        destructive
        onConfirm={() => end.mutateAsync(undefined)}
      />
    </Card>
  );
}
