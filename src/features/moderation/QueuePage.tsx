"use client";

/** SCR-MOD-001 Queues: open items per reason with overdue, linked to the filtered list. */
import { AlertTriangle, ArrowRight } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { Card } from "@/components/ui/Surface";
import { formatNumber, type AppLocale } from "@/lib/format";
import { REASONS, useQueueSummary } from "./api";

export function QueuePage() {
  const t = useTranslations("moderation");
  const locale = useLocale() as AppLocale;
  const summary = useQueueSummary();
  const n = (v: number) => formatNumber(v, { locale });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold text-default">{t("queues.title")}</h1>
        <p className="mt-1 text-sm text-muted">{t("queues.subtitle")}</p>
      </div>

      {summary.isError ? (
        <ErrorState error={summary.error} onRetry={() => void summary.refetch()} />
      ) : (
        <>
          {summary.data && summary.data.overdue > 0 && (
            <Link
              href="/moderation/items?overdue=1"
              className="flex items-center gap-2 rounded-card border border-warning-border bg-warning-subtle px-4 py-3 text-sm text-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              <AlertTriangle aria-hidden className="size-4 shrink-0 text-warning-fg" />
              {t("queues.overdue", { count: summary.data.overdue })}
            </Link>
          )}
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {REASONS.map((r) => (
              <li key={r}>
                <Card className="h-full">
                  <Link
                    href={`/moderation/items?reason=${r}`}
                    className="flex h-full flex-col gap-2 p-4 hover:bg-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
                  >
                    <span className="text-sm font-medium text-muted">{t(`reason.${r}`)}</span>
                    {summary.isPending ? (
                      <Skeleton className="h-8 w-12" />
                    ) : (
                      <span className="text-3xl font-semibold tabular-nums text-default">{n(summary.data[r])}</span>
                    )}
                    <span className="mt-auto inline-flex items-center gap-1 text-sm text-brand-fg">
                      {t("queues.open")}
                      <ArrowRight aria-hidden className="size-4 rtl:rotate-180" />
                    </span>
                  </Link>
                </Card>
              </li>
            ))}
          </ul>
          {summary.data && summary.data.markets === null && (
            <ul className="grid gap-3 sm:grid-cols-2">
              <li>
                <Card>
                  <Link
                    href="/moderation/threads"
                    className="flex items-center justify-between gap-3 p-4 hover:bg-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
                  >
                    <span>
                      <span className="block text-sm font-medium text-muted">{t("nav.threads")}</span>
                      <span className="text-3xl font-semibold tabular-nums text-default">{n(summary.data.threads)}</span>
                    </span>
                    <ArrowRight aria-hidden className="size-4 text-brand-fg rtl:rotate-180" />
                  </Link>
                </Card>
              </li>
              <li>
                <Card>
                  <Link
                    href="/moderation/duplicates"
                    className="flex items-center justify-between gap-3 p-4 hover:bg-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
                  >
                    <span>
                      <span className="block text-sm font-medium text-muted">{t("nav.duplicates")}</span>
                      <span className="block text-sm text-muted">{t("queues.duplicatesHelp")}</span>
                    </span>
                    <ArrowRight aria-hidden className="size-4 text-brand-fg rtl:rotate-180" />
                  </Link>
                </Card>
              </li>
            </ul>
          )}
        </>
      )}
    </div>
  );
}
