"use client";

/**
 * SCR-ORG-056 Offer negotiation (FE-CRM-017): the counter chain oldest first, with conditions and decisions.
 * Only the newest open offer of the chain can be answered: countered, accepted, rejected or marked withdrawn
 * (`offers.manage`). A 409 means someone decided it meanwhile, or another offer for the listing is already
 * accepted on this lead: the chain is reloaded and the reason shown.
 */
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Textarea } from "@/components/ui/Input";
import { Sheet, SheetContent } from "@/components/ui/Sheet";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { StatusBadge, statusTone } from "@/components/ui/StatusBadge";
import { useToast } from "@/components/ui/Toast";
import { toApiError } from "@/lib/api/errors";
import { formatDateTime, formatMoney, type AppLocale } from "@/lib/format";
import { cn } from "@/lib/utils";
import { basisPeriod, MAX_NOTE, useDecideOffer, useOffer, type Offer, type OfferDecision } from "./api";

export function OfferSheet({
  orgId,
  offerId,
  leadName,
  canManage,
  timeZone,
  onClose,
  onCounter,
}: {
  orgId: string;
  offerId: string | null;
  leadName: (lead: string) => string | null;
  canManage: boolean;
  timeZone?: string;
  onClose: () => void;
  onCounter: (offer: Offer) => void;
}) {
  const t = useTranslations("offers");
  const query = useOffer(orgId, offerId);
  const chain = query.data?.negotiation?.length ? query.data.negotiation : query.data ? [query.data] : [];
  // The one that can still be answered: the newest, when it is open.
  const live = chain.length && chain[chain.length - 1]!.status === "open" ? chain[chain.length - 1]! : null;
  const first = chain[0];

  return (
    <Sheet open={offerId != null} onOpenChange={(open) => !open && onClose()}>
      {offerId != null && (
        <SheetContent
          title={t("sheet.title")}
          width="lg"
          footer={
            live && canManage ? <Actions orgId={orgId} offer={live} onCounter={() => onCounter(live)} /> : undefined
          }
        >
          {query.isPending ? (
            <SkeletonRows rows={5} />
          ) : query.error ? (
            toApiError(query.error).kind === "not_found" ? (
              <EmptyState title={t("sheet.notFound.title")} description={t("sheet.notFound.body")} />
            ) : (
              <ErrorState error={query.error} onRetry={() => query.refetch()} />
            )
          ) : (
            first && (
              <div className="space-y-4">
                <dl className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <dt className="text-xs text-muted">{t("col.lead")}</dt>
                    <dd>
                      <Link href={`/w/${orgId}/leads/${encodeURIComponent(first.lead)}`} className="font-medium text-brand-fg hover:underline">
                        <bdi>{leadName(first.lead) ?? t("aLead")}</bdi>
                      </Link>
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted">{t("col.listing")}</dt>
                    <dd>
                      {first.property ? (
                        <Link href={`/w/${orgId}/listings/${encodeURIComponent(first.property)}`} className="font-medium text-brand-fg hover:underline">
                          <bdi>{first.property_title || t("aListing")}</bdi>
                        </Link>
                      ) : (
                        <span className="text-muted">{t("noListing")}</span>
                      )}
                    </dd>
                  </div>
                </dl>
                {!live && <p className="rounded-control bg-subtle px-3 py-2 text-sm text-muted">{t("sheet.closed")}</p>}
                <section aria-labelledby="offer-chain">
                  <h3 id="offer-chain" className="mb-2 text-sm font-semibold text-default">
                    {t("sheet.chain", { count: chain.length })}
                  </h3>
                  <ol className="space-y-3">
                    {chain.map((o, i) => (
                      <li key={o.id} aria-current={o.id === offerId ? "true" : undefined}>
                        <Step offer={o} index={i} timeZone={timeZone} current={o.id === offerId} />
                      </li>
                    ))}
                  </ol>
                </section>
              </div>
            )
          )}
        </SheetContent>
      )}
    </Sheet>
  );
}

function Step({ offer: o, index, timeZone, current }: { offer: Offer; index: number; timeZone?: string; current: boolean }) {
  const t = useTranslations("offers");
  const locale = useLocale() as AppLocale;
  const when = (v: string) => formatDateTime(v, { locale, timeZone });
  return (
    <div className={cn("rounded-card border bg-surface p-3", current ? "border-brand-border" : "border-default")}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-muted">
          {index === 0 ? t("sheet.first") : t("sheet.counter")} · {t(`party.${o.party === "client" ? "client" : "counterparty"}`)}
        </p>
        <StatusBadge tone={statusTone("offer", o.status)} label={statusName(t, o.status)} />
      </div>
      <p className="mt-1 text-lg font-semibold tabular-nums text-default" dir="ltr">
        {formatMoney(o.amount, o.currency, { locale, period: basisPeriod(o.basis) })}
      </p>
      <p className="text-xs text-muted">
        {o.created_by_name ? t.rich("recordedBy", { when: when(o.created_at), name: o.created_by_name, b: (c) => <bdi>{c}</bdi> }) : t("recordedAt", { when: when(o.created_at) })}
        {o.expires_at && o.status === "open" && <> · {t("expiresAt", { when: when(o.expires_at) })}</>}
      </p>
      {o.conditions && (
        <p className="mt-2 whitespace-pre-line break-words text-sm text-default" dir="auto">
          {o.conditions}
        </p>
      )}
      {o.decided_at && o.status !== "open" && (
        <p className="mt-2 text-xs text-muted">
          {t("decidedAt", { status: statusName(t, o.status), when: when(o.decided_at) })}
          {o.decision_note && (
            <>
              {" — "}
              <bdi className="text-default">{o.decision_note}</bdi>
            </>
          )}
        </p>
      )}
    </div>
  );
}

type T = ReturnType<typeof useTranslations<"offers">>;
export function statusName(t: T, status: string): string {
  return t.has(`status.${status}`) ? t(`status.${status}` as "status.open") : status;
}

function Actions({ orgId, offer, onCounter }: { orgId: string; offer: Offer; onCounter: () => void }) {
  const t = useTranslations("offers");
  const locale = useLocale() as AppLocale;
  const toast = useToast();
  const decide = useDecideOffer(orgId);
  const [deciding, setDeciding] = useState<OfferDecision | null>(null);
  const [note, setNote] = useState("");
  const amount = formatMoney(offer.amount, offer.currency, { locale, period: basisPeriod(offer.basis) });

  function open(d: OfferDecision) {
    setNote("");
    setDeciding(d);
  }

  return (
    <>
      <div className="flex w-full flex-wrap justify-end gap-2">
        <Button variant="ghost" onClick={() => open("withdrawn")}>
          {t("decide.withdrawn.action")}
        </Button>
        <Button variant="secondary" onClick={() => open("rejected")}>
          {t("decide.rejected.action")}
        </Button>
        <Button variant="secondary" onClick={onCounter}>
          {t("counter")}
        </Button>
        <Button onClick={() => open("accepted")}>{t("decide.accepted.action")}</Button>
      </div>
      {deciding && (
        <ConfirmDialog
          open
          onOpenChange={(o) => !o && setDeciding(null)}
          title={t(`decide.${deciding}.title`)}
          description={t(`decide.${deciding}.body`, { amount })}
          confirmLabel={t(`decide.${deciding}.action`)}
          cancelLabel={t("decide.cancel")}
          destructive={deciding !== "accepted"}
          onConfirm={() =>
            decide.mutateAsync({ id: offer.id, status: deciding, note: note.trim() }).then(
              () => {
                toast({ tone: "success", title: t(`decide.${deciding}.done`) });
                setDeciding(null);
              },
              (e: unknown) => {
                const err = toApiError(e);
                if (err.kind !== "conflict") throw e;
                // Someone decided it meanwhile (the chain reloads): say so in our words.
                throw new Error(err.code === "offer.already_accepted" ? t("errors.alreadyAccepted") : t("errors.notOpen"));
              },
            )
          }
        >
          <Field label={t("decide.note")} name="decision-note" helper={t("decide.noteHelper")}>
            <Textarea rows={2} maxLength={MAX_NOTE} dir="auto" value={note} onChange={(e) => setNote(e.target.value)} />
          </Field>
        </ConfirmDialog>
      )}
    </>
  );
}
