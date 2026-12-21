"use client";

/**
 * Back from the payment provider (UX-AUD-044). The address says only how the person left the provider's page;
 * whether the money arrived is the deal's own status, set by the provider's webhook. So "received" is shown
 * only for a locked deal, and a `success` address without one means "being confirmed".
 * Public: never asks for the session, which would push a signed-out buyer to sign-in.
 */
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Clock3, XCircle } from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Button, buttonClasses } from "@/components/ui/Button";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { Card } from "@/components/ui/Surface";
import { getDealLock } from "@/lib/api";
import { formatMoney, type AppLocale } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { DealLock } from "@/types";

type Outcome = "received" | "processing" | "cancelled" | "unknown";

const LOOK = {
  received: { Icon: CheckCircle2, tone: "bg-success-subtle text-success-fg" },
  processing: { Icon: Clock3, tone: "bg-subtle text-muted" },
  cancelled: { Icon: XCircle, tone: "bg-warning-subtle text-warning-fg" },
  unknown: { Icon: AlertTriangle, tone: "bg-warning-subtle text-warning-fg" },
} as const;

export function paymentOutcome(returned: string | null, deal: Pick<DealLock, "status"> | undefined): Outcome {
  if (deal?.status === "locked") return "received";
  if (returned === "success") return "processing";
  return returned === "cancelled" || returned === "failed" ? "cancelled" : "unknown";
}

export function PaymentReturnPage() {
  const t = useTranslations("paymentReturn");
  const locale = useLocale() as AppLocale;
  const params = useSearchParams();
  const dealId = params.get("deal_id");
  const deal = useQuery({
    queryKey: ["deal-return", dealId],
    queryFn: () => getDealLock(dealId!).then((r) => r.data as DealLock),
    enabled: !!dealId,
    retry: false,
  });
  if (dealId && deal.isPending) {
    return (
      <main id="main-content" className="mx-auto max-w-md px-4 py-16">
        <p className="sr-only" role="status">
          {t("checking")}
        </p>
        <SkeletonRows rows={4} />
      </main>
    );
  }
  const outcome = paymentOutcome(params.get("status"), deal.data);
  const { Icon, tone } = LOOK[outcome];
  const d = deal.data;
  const facts = d
    ? ([
        ["property", d.property_title],
        ["city", d.property_city],
        ["amount", formatMoney(d.token_amount, d.currency, { locale })],
        ["reference", d.payment_ref],
      ] as const).filter(([, value]) => !!value)
    : [];
  return (
    <main id="main-content" className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-4 py-10">
      <Card className="p-6 text-center">
        <span aria-hidden className={cn("mx-auto flex size-12 items-center justify-center rounded-full", tone)}>
          <Icon className="size-6" />
        </span>
        <div role="status">
          <h1 className="mt-4 text-xl font-semibold text-default">{t(`${outcome}.title`)}</h1>
          <p className="mt-2 text-sm text-muted">{t(`${outcome}.body`)}</p>
        </div>
        {facts.length > 0 && (
          <dl aria-label={t("summary")} className="mt-5 space-y-2 rounded-control bg-subtle p-4 text-start text-sm">
            {facts.map(([key, value]) => (
              <div key={key} className="flex justify-between gap-4">
                <dt className="shrink-0 text-muted">{t(key)}</dt>
                <dd className="min-w-0 break-words text-end font-medium text-default">
                  <bdi>{value}</bdi>
                </dd>
              </div>
            ))}
          </dl>
        )}
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          {outcome === "processing" && dealId && (
            <Button variant="secondary" loading={deal.isFetching} onClick={() => void deal.refetch()}>
              {t("checkAgain")}
            </Button>
          )}
          <Link href="/" className={buttonClasses("primary")}>
            {t("home")}
          </Link>
        </div>
      </Card>
    </main>
  );
}
