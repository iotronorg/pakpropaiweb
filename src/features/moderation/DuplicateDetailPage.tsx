"use client";

/**
 * SCR-MOD-005 Duplicate cluster: the listings side by side. Confirm the cluster (optionally choosing the
 * listing to keep as the original), or mark one listing "not a duplicate" (it leaves the cluster and is
 * never clustered again; a cluster left with one listing dissolves).
 */
import { ArrowLeft, Crown } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { RadioGroup } from "@/components/ui/Choice";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Alert, Card } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { ownMessage, toApiError } from "@/lib/api/errors";
import { formatDate, formatMoney, formatNumber, type AppLocale } from "@/lib/format";
import { useSession } from "@/lib/session/use-session";
import { useCluster, useClusterAction, type Cluster, type ClusterListing } from "./api-global";
import { Evidence } from "./DuplicatesPage";
import { GlobalOnly } from "./GlobalOnly";

export function DuplicateDetailPage({ id }: { id: string }) {
  return (
    <GlobalOnly>
      <Detail id={id} />
    </GlobalOnly>
  );
}

function Back() {
  const t = useTranslations("moderation");
  return (
    <Link
      href="/moderation/duplicates"
      className="inline-flex min-h-6 items-center gap-1 text-sm text-muted hover:text-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
      {t("dup.back")}
    </Link>
  );
}

function Detail({ id }: { id: string }) {
  const t = useTranslations("moderation");
  const cluster = useCluster(id);
  if (cluster.isPending) {
    return (
      <div aria-busy="true" className="space-y-4">
        <span className="sr-only">{t("loading")}</span>
        <Skeleton className="h-8 w-2/3" />
        <Skeleton className="h-48 w-full" />
      </div>
    );
  }
  if (cluster.isError) {
    if (toApiError(cluster.error).kind === "not_found") {
      return (
        <div className="space-y-4">
          <Back />
          <h1 className="text-2xl font-semibold text-default">{t("dup.goneTitle")}</h1>
          <p className="text-sm text-muted">{t("dup.goneBody")}</p>
        </div>
      );
    }
    return <ErrorState headingLevel={1} variant="page" error={cluster.error} onRetry={() => void cluster.refetch()} />;
  }
  return <ClusterView cluster={cluster.data} />;
}

function ClusterView({ cluster }: { cluster: Cluster }) {
  const timeZone = useSession().data?.timeZone ?? undefined;
  const t = useTranslations("moderation");
  const tListing = useTranslations("listings");
  const locale = useLocale() as AppLocale;
  const router = useRouter();
  // Private listers have no name here: number them within the group so "2 different listers" can be seen.
  const privateListers = [...new Set(cluster.listings.filter((l) => l.lister[0] === "user").map((l) => l.lister[1]))];
  const listerLabel = (l: ClusterListing) =>
    l.organization ??
    (l.lister[0] === "user"
      ? t("dup.privateLister", { n: privateListers.indexOf(l.lister[1]) + 1 })
      : t(`dup.listerKind.${l.lister[0] === "org" ? "org" : "platform"}`));
  const toast = useToast();
  const action = useClusterAction(cluster.id);
  const current = cluster.canonical ?? cluster.listings.find((l) => l.canonical)?.id ?? cluster.listings[0]?.id ?? "";
  const [canonical, setCanonical] = useState(current);
  const [splitting, setSplitting] = useState<ClusterListing | null>(null);
  const [error, setError] = useState<string | null>(null);

  function confirm() {
    setError(null);
    action.mutate(
      { action: "confirm", ...(canonical ? { canonical } : {}) },
      {
        onSuccess: () => toast({ tone: "success", title: t("dup.confirmed") }),
        onError: (e) => setError(ownMessage(e) ?? t("review.refused.other")),
      },
    );
  }

  return (
    <div className="space-y-6">
      <Back />
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold text-default">{t("dup.detailTitle", { count: cluster.listings.length })}</h1>
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
          <StatusBadge tone={cluster.status === "confirmed" ? "success" : "neutral"} label={t(`dup.status.${cluster.status}`)} />
          <Evidence cluster={cluster} />
          <span>{cluster.distinct_listers > 1 ? t("dup.listers", { count: cluster.distinct_listers }) : t("dup.sameLister")}</span>
        </div>
      </header>

      <ul className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {cluster.listings.map((l) => (
          <li key={l.id}>
            <Card className="flex h-full flex-col gap-3 p-4">
              <div className="flex items-start justify-between gap-2">
                <h2 className="min-w-0 font-medium text-default">
                  <bdi className="break-words">{l.title || t("items.untitled")}</bdi>
                </h2>
                {l.id === current && (
                  <StatusBadge tone="brand" label={t("dup.original")} />
                )}
              </div>
              <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                <dt className="text-muted">{t("review.price")}</dt>
                <dd className="tabular-nums text-default">{l.price != null ? formatMoney(l.price, l.currency ?? "", { locale }) : "—"}</dd>
                <dt className="text-muted">{t("dup.size")}</dt>
                <dd className="tabular-nums text-default">{l.size_m2 != null ? t("dup.sqm", { value: formatNumber(l.size_m2, { locale }) }) : "—"}</dd>
                <dt className="text-muted">{t("review.place")}</dt>
                <dd className="text-default">
                  <bdi>{[l.location, l.city].filter(Boolean).join(", ") || "—"}</bdi>
                </dd>
                <dt className="text-muted">{t("dup.lister")}</dt>
                <dd className="text-default">
                  <bdi>{listerLabel(l)}</bdi>
                </dd>
                <dt className="text-muted">{t("dup.listingStatus")}</dt>
                <dd className="text-default">{tListing.has(`status.${l.status}`) ? tListing(`status.${l.status}`) : l.status}</dd>
                <dt className="text-muted">{t("dup.created")}</dt>
                <dd className="text-default">{formatDate(l.created_at, { locale, timeZone })}</dd>
              </dl>
              <div className="mt-auto flex flex-wrap items-center gap-3">
                <a
                  href={`/admin/properties/${l.id}`}
                  target="_blank"
                  rel="noopener"
                  className="text-sm font-medium text-brand-fg underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                >
                  {t("dup.open")}
                  <span className="sr-only">: <bdi>{l.title || t("items.untitled")}</bdi> {t("review.newTab")}</span>
                </a>
                <Button variant="secondary" size="sm" onClick={() => setSplitting(l)}>
                  {t("dup.split")}
                </Button>
              </div>
            </Card>
          </li>
        ))}
      </ul>

      <Card className="space-y-4 p-4">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-default">
          <Crown aria-hidden className="size-4 text-muted" />
          {t("dup.confirmTitle")}
        </h2>
        <p className="text-sm text-muted">{t("dup.confirmHelp")}</p>
        {error && <Alert tone="warning" title={error} />}
        <RadioGroup
          name="canonical"
          value={canonical}
          onValueChange={setCanonical}
          options={cluster.listings.map((l) => ({
            value: l.id,
            label: <bdi>{l.title || t("items.untitled")}</bdi>,
            description: [formatDate(l.created_at, { locale, timeZone }), listerLabel(l)].join(" · "),
          }))}
        />
        <Button onClick={confirm} loading={action.isPending && action.variables?.action === "confirm"}>
          {cluster.status === "confirmed" ? t("dup.saveOriginal") : t("dup.confirm")}
        </Button>
      </Card>

      <ConfirmDialog
        open={!!splitting}
        onOpenChange={(open) => !open && setSplitting(null)}
        title={t("dup.splitTitle")}
        description={t("dup.splitBody", { title: splitting?.title || t("items.untitled") })}
        confirmLabel={t("dup.split")}
        onConfirm={async () => {
          if (!splitting) return;
          const left = await action.mutateAsync({ action: "split", listing: splitting.id });
          toast({ tone: "success", title: t("dup.splitDone") });
          if (!left) {
            toast({ title: t("dup.dissolved") });
            router.push("/moderation/duplicates");
          }
        }}
      />
    </div>
  );
}
