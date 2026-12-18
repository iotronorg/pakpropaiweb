"use client";

/**
 * SCR-ADM-011 Listing (FE-ADMIN-004, `admin.listings.lifecycle`): the listing as the workspace shows it,
 * who owns it, its status changes (the backend's `allowed` list, with the moderator-only moves such as
 * suspend and reinstate) and the history; "Score again" queues a new AI score. Read-only otherwise:
 * editing stays with the lister (KI-FE-113).
 */
import { ArrowLeft, RefreshCw } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { Alert, Card } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { ownMessage, toApiError } from "@/lib/api/errors";
import type { AppLocale } from "@/lib/format";
import { useCan } from "@/lib/permissions/react";
import { Activity, Overview, StatusDialog } from "@/features/listings/ListingDetailPage";
import { lifecycleOptions } from "@/features/listings/lifecycle";
import { ListingStatusBadge, RiskBadge } from "./ListingsAdminPage";
import { useAdminLifecycle, useAdminListing, useAdminTransition, useRescore } from "./listings-api";

export function ListingAdminDetailPage({ id }: { id: string }) {
  const t = useTranslations("admin.listing");
  const tl = useTranslations("listings");
  const tu = useTranslations("ui");
  const locale = useLocale() as AppLocale;
  const toast = useToast();
  const listing = useAdminListing(id);
  const lifecycle = useAdminLifecycle(id, listing.isSuccess);
  const transition = useAdminTransition(id);
  const rescore = useRescore(id);
  const canOrgs = useCan("admin.orgs.read");
  const canUsers = useCan("admin.users.read");
  const [changing, setChanging] = useState(false);

  const back = (
    <Link href="/admin/properties" className="inline-flex min-h-6 items-center gap-1 text-sm text-muted hover:text-default">
      <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
      {t("back")}
    </Link>
  );

  if (listing.isPending) {
    return (
      <div className="mx-auto max-w-6xl space-y-4" aria-busy="true">
        {back}
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }
  if (listing.isError) {
    const notFound = toApiError(listing.error).kind === "not_found";
    return (
      <div className="mx-auto max-w-6xl space-y-4">
        {back}
        {notFound ? <Alert tone="warning" title={t("notFound")} /> : <ErrorState error={listing.error} onRetry={() => void listing.refetch()} />}
      </div>
    );
  }

  const p = listing.data;
  const options = lifecycle.data ? lifecycleOptions(p.status, lifecycle.data.allowed) : [];
  const extra = p as typeof p & { owner?: string | null; organization_id?: string | null; risk_level?: string | null };

  function score() {
    rescore.mutate(undefined, {
      onSuccess: () => toast({ tone: "success", title: t("rescored") }),
      onError: (e) => toast({ tone: "error", title: ownMessage(e) ?? tu(`error.message.${toApiError(e).kind}`) }),
    });
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      {back}
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold text-default">
              <bdi>{p.title || t("untitled")}</bdi>
            </h1>
            <ListingStatusBadge status={p.status} />
            <RiskBadge level={extra.risk_level} />
          </div>
          <p className="mt-1 text-sm text-muted">
            <bdi>{[p.location, p.city, p.country].filter(Boolean).join(", ")}</bdi> · <span dir="ltr">{p.ref_no}</span>
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" onClick={score} loading={rescore.isPending}>
            <RefreshCw aria-hidden className="size-4" />
            {t("rescore")}
          </Button>
          {options.length > 0 && <Button onClick={() => setChanging(true)}>{t("change")}</Button>}
        </div>
      </header>

      {p.status === "pending_review" && <Alert tone="warning" title={t("pendingTitle")}>{t("pendingBody")}</Alert>}
      {p.status === "suspended" && <Alert tone="danger" title={t("suspendedTitle")}>{t("suspendedBody")}</Alert>}

      <Card className="p-4">
        <h2 className="mb-2 text-base font-semibold text-default">{t("ownership")}</h2>
        <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
          <div className="flex justify-between gap-4 sm:block">
            <dt className="text-muted">{t("organization")}</dt>
            <dd className="text-default">
              {extra.organization_id ? (
                canOrgs ? (
                  <Link className="underline" href={`/admin/organizations/${encodeURIComponent(extra.organization_id)}`}>{t("openOrganization")}</Link>
                ) : (
                  t("hasOrganization")
                )
              ) : (
                t("noOrganization")
              )}
            </dd>
          </div>
          <div className="flex justify-between gap-4 sm:block">
            <dt className="text-muted">{t("owner")}</dt>
            <dd className="text-default">
              {extra.owner != null && canUsers ? (
                <Link className="underline" href={`/admin/users/${encodeURIComponent(String(extra.owner))}`}>{t("openOwner")}</Link>
              ) : (
                "—"
              )}
            </dd>
          </div>
        </dl>
      </Card>

      <Overview p={p} t={tl} locale={locale} />

      <section className="space-y-2">
        <h2 className="text-lg font-semibold text-default">{t("history")}</h2>
        {lifecycle.isPending ? (
          <Skeleton className="h-24 w-full" />
        ) : lifecycle.isError ? (
          <ErrorState error={lifecycle.error} onRetry={() => void lifecycle.refetch()} />
        ) : (
          <Activity rows={lifecycle.data.history} t={tl} locale={locale} />
        )}
      </section>

      {options.length > 0 && (
        <StatusDialog open={changing} onOpenChange={setChanging} transition={transition} from={p.status} options={options} />
      )}
    </div>
  );
}
