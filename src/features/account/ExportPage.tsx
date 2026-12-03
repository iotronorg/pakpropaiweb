"use client";

/**
 * SCR-ACC-010 Export status (FE-ACC-001) at /account/privacy/exports/[id]. Checks again every few seconds
 * until the file is ready. The backend has no "failed" state: a failed export goes back to pending and the
 * hourly job tries again, so a long wait is explained.
 */
import { ArrowLeft, Download } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { Alert, Card, CardHeader } from "@/components/ui/Surface";
import { errorMessage, toApiError } from "@/lib/api/errors";
import { formatDateTime, type AppLocale } from "@/lib/format";
import { useSession } from "@/lib/session/use-session";
import { downloadExport, exportState, rememberExport, rememberedExport, requestExport, useDataExport } from "./privacy-api";

const SLOW_MS = 10 * 60_000;

export function ExportPage({ id }: { id: string }) {
  const t = useTranslations("accountPrivacy.export");
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  const { data: session } = useSession();
  const q = useDataExport(id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const userId = session?.user.id;
  const missing = !!q.error && toApiError(q.error).kind === "not_found";

  useEffect(() => {
    if (missing && userId && rememberedExport(userId) === id) rememberExport(userId, null);
  }, [missing, userId, id]);

  const when = (v: string) => formatDateTime(v, { locale, timeZone: session?.timeZone ?? undefined });

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await action();
    } catch (e) {
      // 404: the file was removed since the last check, so reload the status.
      if (toApiError(e).kind === "not_found") void q.refetch();
      setError(toApiError(e).kind === "not_found" ? t("gone") : errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  const again = () =>
    run(async () => {
      const next = await requestExport();
      if (userId) rememberExport(userId, next);
      router.replace(`/account/privacy/exports/${next}`);
    });

  const newButton = (
    <Button loading={busy} onClick={() => void again()}>
      {t("requestNew")}
    </Button>
  );

  function body() {
    if (q.isPending) return <Skeleton className="h-16 w-full" />;
    if (missing) {
      return (
        <>
          <p className="text-sm text-default">{t("missing")}</p>
          {newButton}
        </>
      );
    }
    if (q.error) return <ErrorState error={q.error} onRetry={() => q.refetch()} />;
    const e = q.data;
    const state = exportState(e, new Date(q.dataUpdatedAt));
    return (
      <>
        <p className="text-sm text-muted">{t("requestedAt", { date: when(e.requested_at) })}</p>
        {state === "ready" ? (
          <>
            <Alert tone="success" title={t("ready")}>
              {e.expires_at ? t("readyUntil", { date: when(e.expires_at) }) : null}
            </Alert>
            <p className="text-sm text-muted">{t("careful")}</p>
            <Button icon={<Download aria-hidden className="size-4" />} loading={busy} onClick={() => void run(() => downloadExport(id))}>
              {t("download")}
            </Button>
          </>
        ) : state === "expired" ? (
          <>
            <Alert tone="info" title={t("expired")}>{t("expiredBody")}</Alert>
            {newButton}
          </>
        ) : (
          <Alert tone="info" title={t("preparing")}>
            {q.dataUpdatedAt - new Date(e.requested_at).getTime() > SLOW_MS ? t("slow") : t("preparingBody")}
          </Alert>
        )}
      </>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 md:p-6">
      <Link href="/account/privacy" className="inline-flex items-center gap-1 text-sm text-muted hover:text-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
        <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
        {t("back")}
      </Link>
      <h1 className="text-2xl font-semibold text-default">{t("pageTitle")}</h1>
      <Card>
        <CardHeader title={t("statusTitle")} description={t("body")} level={2} />
        <div className="space-y-3 px-4 py-3" aria-live="polite">
          {body()}
          {error && <Alert tone="danger" title={t("failed")}>{error}</Alert>}
        </div>
      </Card>
    </div>
  );
}
