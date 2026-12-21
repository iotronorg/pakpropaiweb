"use client";

/**
 * SCR-ACC-006 Notification preferences (FE-ACC-001) at /account/notifications against
 * `auth/me/notification-preferences/`. How the backend uses them (apps/notifications/services.notify_user):
 * every notification lands in the in-app inbox; WhatsApp is sent when the channel AND the event are on; email
 * only for some events and only with an email address on the profile. SMS is never sent and push needs
 * Firebase (SCR-ACC-007), so neither is offered. Each switch saves at once and rolls back if saving fails.
 */
import { Bell } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { Switch } from "@/components/ui/Choice";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { Alert, Card, CardHeader } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { PendingActions } from "@/features/pending-actions";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { PREF_CHANNELS, PREF_EVENTS, useMyProfile, useNotificationPrefs, useSetPref, type PrefKey } from "./account-api";

export function NotificationsPage() {
  const errorMessage = useErrorMessage();
  const t = useTranslations("accountNotifications");
  const q = useNotificationPrefs();
  const profile = useMyProfile();
  const setPref = useSetPref();
  const toast = useToast();

  const toggle = (key: PrefKey, value: boolean) =>
    setPref.mutate(
      { key, value },
      { onError: (e) => toast({ title: t("saveFailed"), description: errorMessage(e), tone: "error" }) },
    );

  const noEmail = profile.data && !profile.data.email;
  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 md:p-6">
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-semibold text-default">
          <Bell aria-hidden className="size-6 text-muted" />
          {t("title")}
        </h1>
        <p className="mt-1 text-sm text-muted">{t("subtitle")}</p>
      </header>
      <PendingActions />
      {q.isPending ? (
        <Skeleton className="h-64 w-full" />
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} variant="page" />
      ) : (
        <>
          <Card>
            <CardHeader title={t("channels.title")} description={t("channels.body")} level={2} />
            <div className="divide-y divide-[var(--ds-border-default)] px-5 pb-3">
              {PREF_CHANNELS.map((k) => (
                <Switch
                  key={k}
                  label={t(`channels.${k}.label`)}
                  description={k === "email_enabled" && noEmail ? t.rich("channels.email_enabled.noEmail", { link: (c) => <Link href="/account" className="underline">{c}</Link> }) : t(`channels.${k}.help`)}
                  checked={q.data[k]}
                  onCheckedChange={(v) => toggle(k, v)}
                />
              ))}
            </div>
          </Card>
          <Card>
            <CardHeader title={t("events.title")} description={t("events.body")} level={2} />
            <div className="divide-y divide-[var(--ds-border-default)] px-5 pb-3">
              {PREF_EVENTS.map((k) => (
                <Switch key={k} label={t(`events.${k}.label`)} description={t(`events.${k}.help`)} checked={q.data[k]} onCheckedChange={(v) => toggle(k, v)} />
              ))}
            </div>
          </Card>
          {!q.data.whatsapp_enabled && !q.data.email_enabled && (
            <Alert tone="info" title={t("inboxOnlyTitle")}>
              {t("inboxOnly")}
            </Alert>
          )}
        </>
      )}
    </div>
  );
}
