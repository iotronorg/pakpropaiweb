"use client";

/**
 * Record an offer, or answer one with a counter-offer (FE-CRM-017, SCR-ORG-055/056).
 *
 * New: lead (unless given), who offers, listing (optional, this organization's), amount, currency, basis,
 * expiry (optional, within a year), conditions. A counter-offer keeps the lead, listing, currency and basis
 * of the offer it answers and comes from the other side — the backend refuses anything else — so those show
 * as text. Backend refusals land on their fields; 404 = the lead isn't yours; 409 = the offer was decided
 * meanwhile.
 */
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Controller } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/Button";
import { Combobox } from "@/components/ui/Combobox";
import { Dialog, DialogContent } from "@/components/ui/Dialog";
import { Field } from "@/components/ui/Field";
import { Input, Textarea } from "@/components/ui/Input";
import { MoneyInput } from "@/components/ui/MarketInputs";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import { toApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { formatMoney, formatZoneName, type AppLocale } from "@/lib/format";
import { applyServerErrors, FormErrorSummary, useZodForm } from "@/lib/forms";
import { isoToWall, wallToIso } from "@/features/calendar/time";
import { LeadPicker } from "@/features/leads/LeadPicker";
import { useListings } from "@/features/listings/api";
import { useOrgMarket } from "@/features/listings/NewListingPage";
import { parseListingQuery } from "@/features/listings/query";
import {
  basisPeriod,
  HORIZON_DAYS,
  MAX_AMOUNT,
  MAX_CONDITIONS,
  newIdempotencyKey,
  OFFER_BASES,
  OFFER_PARTIES,
  otherParty,
  useCreateOffer,
  type NewOffer,
  type Offer,
  type OfferBasis,
  type OfferParty,
} from "./api";

const DAY = 86_400_000;
const NONE = "__none";

export type OfferEditing = { mode: "new"; lead: string | null } | { mode: "counter"; offer: Offer } | null;

export function OfferDialog({
  orgId,
  editing,
  onClose,
  onRecorded,
  timeZone,
}: {
  orgId: string;
  editing: OfferEditing;
  onClose: () => void;
  /** The new offer, e.g. to open its negotiation. */
  onRecorded?: (offer: Offer) => void;
  timeZone?: string;
}) {
  const t = useTranslations("offers.form");
  return (
    <Dialog open={editing != null} onOpenChange={(open) => !open && onClose()}>
      {editing && (
        <DialogContent title={editing.mode === "counter" ? t("counterTitle") : t("newTitle")} size="md">
          <OfferForm
            key={editing.mode === "counter" ? editing.offer.id : `new-${editing.lead ?? ""}`}
            orgId={orgId}
            editing={editing}
            onClose={onClose}
            onRecorded={onRecorded}
            timeZone={timeZone}
          />
        </DialogContent>
      )}
    </Dialog>
  );
}

type Msg = (k: "leadNeeded" | "amountNeeded" | "amountTooBig" | "timeNeeded" | "expiryRange") => string;
const schema = (t: Msg, zone: string | undefined) =>
  z.object({
    lead: z.string().min(1, t("leadNeeded")),
    party: z.enum(OFFER_PARTIES),
    property: z.string(),
    amount: z
      .number({ error: t("amountNeeded") })
      .int(t("amountNeeded"))
      .min(1, t("amountNeeded"))
      .max(MAX_AMOUNT, t("amountTooBig"))
      .nullable()
      .refine((v) => v != null, t("amountNeeded")),
    currency: z.string().regex(/^[A-Z]{3}$/),
    basis: z.enum(OFFER_BASES),
    expires: z
      .string()
      .refine((v) => v === "" || wallToIso(v, zone) != null, t("timeNeeded"))
      .refine((v) => {
        if (v === "") return true;
        const at = new Date(wallToIso(v, zone) ?? 0).getTime();
        return at > Date.now() && at <= Date.now() + HORIZON_DAYS * DAY;
      }, t("expiryRange")),
    conditions: z.string().max(MAX_CONDITIONS),
  });

function OfferForm({
  orgId,
  editing,
  onClose,
  onRecorded,
  timeZone,
}: {
  orgId: string;
  editing: NonNullable<OfferEditing>;
  onClose: () => void;
  onRecorded?: (offer: Offer) => void;
  timeZone?: string;
}) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("offers.form");
  const to = useTranslations("offers");
  const tp = useTranslations("leadPicker");
  const locale = useLocale() as AppLocale;
  const toast = useToast();
  const market = useOrgMarket(orgId);
  const create = useCreateOffer(orgId);
  const answering = editing.mode === "counter" ? editing.offer : null;
  const presetLead = editing.mode === "new" ? editing.lead : answering!.lead;

  const form = useZodForm(schema((k) => t(`errors.${k}`), timeZone), {
    defaultValues: {
      lead: presetLead ?? "",
      party: (answering ? otherParty(answering.party) : "client") as OfferParty,
      property: answering?.property ?? NONE,
      amount: null as number | null,
      currency: answering?.currency ?? market.currency,
      basis: ((answering?.basis as OfferBasis | undefined) ?? "total") as OfferBasis,
      expires: "",
      conditions: "",
    },
  });
  const { register, control, handleSubmit, formState, watch, setValue } = form;
  const errors = formState.errors;
  const currency = watch("currency");

  // The market's currencies arrive after the first render: follow them until someone picks one.
  useEffect(() => {
    if (!answering && !formState.dirtyFields.currency) setValue("currency", market.currency);
  }, [answering, market.currency, formState.dirtyFields.currency, setValue]);

  const [listingCurrency, setListingCurrency] = useState<string | null>(null);
  const currencies = [...new Set([market.currency, ...market.currencies, ...(listingCurrency ? [listingCurrency] : []), currency])];

  const onError = (e: unknown) => {
    const err = toApiError(e);
    if (err.kind === "not_found") {
      form.setError(presetLead ? "root.server" : "lead", { message: t("errors.leadUnavailable") });
      return;
    }
    if (err.kind === "conflict") {
      form.setError("root.server", { message: t("errors.answered") });
      return;
    }
    const map: Record<string, "expires" | "property" | "party" | "currency"> = { expires_at: "expires", property: "property", previous: "party" };
    const mapped = Object.keys(map).filter((f) => err.fieldError(f));
    for (const f of mapped) form.setError(map[f]!, { message: err.fieldError(f) });
    // Only those: don't repeat them at the top of the form.
    if (mapped.length && Object.keys(err.fields).every((f) => f in map)) return;
    applyServerErrors(form, e, ["lead", "party", "amount", "currency", "basis", "conditions"], errorMessage);
  };

  const submit = handleSubmit((v) => {
    const body: NewOffer = {
      lead: v.lead,
      amount: v.amount!,
      currency: v.currency,
      party: v.party,
      basis: v.basis,
      ...(v.property !== NONE && !answering ? { property: v.property } : {}),
      ...(v.conditions.trim() ? { conditions: v.conditions.trim() } : {}),
      ...(v.expires ? { expires_at: wallToIso(v.expires, timeZone)! } : {}),
      ...(answering ? { previous: answering.id } : {}),
    };
    const prev = create.variables;
    const key = prev && JSON.stringify(prev.body) === JSON.stringify(body) ? prev.key : newIdempotencyKey();
    create.mutate(
      { body, key },
      {
        onSuccess: (offer) => {
          toast({ tone: "success", title: answering ? t("countered") : t("recorded") });
          onClose();
          onRecorded?.(offer);
        },
        onError,
      },
    );
  });

  const [minExpiry] = useState(() => isoToWall(new Date(Date.now() + 60_000), timeZone));

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <FormErrorSummary errors={errors} />
      {answering && (
        <div className="rounded-control border border-default bg-subtle px-3 py-2 text-sm">
          <p className="text-muted">{t("answering")}</p>
          <p className="font-medium text-default">
            <span dir="ltr">{formatMoney(answering.amount, answering.currency, { locale, period: basisPeriod(answering.basis) })}</span>
            {" · "}
            {to(`party.${answering.party === "client" ? "client" : "counterparty"}`)}
          </p>
          {answering.property_title && (
            <p className="text-muted">
              <bdi>{answering.property_title}</bdi>
            </p>
          )}
        </div>
      )}
      {!presetLead && (
        <Field label={t("lead")} name="lead" required error={errors.lead?.message} helper={tp("hint")}>
          <Controller
            control={control}
            name="lead"
            render={({ field }) => <LeadPicker orgId={orgId} value={field.value || null} onChange={(v) => field.onChange(v ?? "")} invalid={Boolean(errors.lead)} />}
          />
        </Field>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("party")} name="party" error={errors.party?.message} helper={answering ? t("partyCounter") : undefined}>
          <Controller
            control={control}
            name="party"
            render={({ field }) => (
              <Select
                value={field.value}
                onValueChange={field.onChange}
                disabled={Boolean(answering)}
                options={OFFER_PARTIES.map((p) => ({ value: p, label: to(`party.${p}`) }))}
              />
            )}
          />
        </Field>
        {!answering && (
          <Field label={t("listing")} name="property" error={errors.property?.message} helper={t("listingHelper")}>
            <Controller
              control={control}
              name="property"
              render={({ field }) => (
                <ListingPicker
                  orgId={orgId}
                  value={field.value === NONE ? null : field.value}
                  invalid={Boolean(errors.property)}
                  onChange={(id, listing) => {
                    field.onChange(id ?? NONE);
                    if (!listing) return;
                    // Most offers are in the listing's currency and on its price basis.
                    if (/^[A-Z]{3}$/.test(listing.currency)) {
                      setListingCurrency(listing.currency);
                      setValue("currency", listing.currency, { shouldDirty: true });
                    }
                    if (listing.price_type === "per_month" || listing.price_type === "per_year") setValue("basis", listing.price_type);
                  }}
                />
              )}
            />
          </Field>
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-[1fr_7rem]">
        <Field label={t("amount")} name="amount" required error={errors.amount?.message}>
          <Controller
            control={control}
            name="amount"
            render={({ field }) => (
              <MoneyInput
                ref={field.ref}
                value={field.value ?? null}
                onChange={field.onChange}
                onBlur={field.onBlur}
                currency={currency}
                maxFractionDigits={0}
                invalid={Boolean(errors.amount)}
              />
            )}
          />
        </Field>
        <Field label={t("currency")} name="currency" error={errors.currency?.message}>
          <Controller
            control={control}
            name="currency"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange} disabled={Boolean(answering)} options={currencies.map((c) => ({ value: c, label: c }))} />
            )}
          />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("basis")} name="basis" error={errors.basis?.message}>
          <Controller
            control={control}
            name="basis"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange} disabled={Boolean(answering)} options={OFFER_BASES.map((b) => ({ value: b, label: to(`basis.${b}`) }))} />
            )}
          />
        </Field>
        <Field label={t("expires")} name="expires" error={errors.expires?.message} helper={timeZone ? t("expiresHelperZone", { zone: formatZoneName(timeZone, locale) }) : t("expiresHelper")}>
          <Input type="datetime-local" min={minExpiry} {...register("expires")} invalid={Boolean(errors.expires)} />
        </Field>
      </div>
      <Field label={t("conditions")} name="conditions" helper={t("conditionsHelper")} error={errors.conditions?.message}>
        <Textarea rows={3} maxLength={MAX_CONDITIONS} dir="auto" {...register("conditions")} placeholder={t("conditionsPlaceholder")} />
      </Field>
      <p className="text-xs text-muted">{t("note")}</p>

      <div className="flex justify-end gap-2 border-t border-default pt-4">
        <Button type="button" variant="secondary" onClick={onClose}>
          {t("close")}
        </Button>
        <Button type="submit" loading={create.isPending}>
          {answering ? t("submitCounter") : t("submit")}
        </Button>
      </div>
    </form>
  );
}

type PickedListing = { currency: string; price_type?: string | null };

/** This organization's listings, searched on the server by title or reference. */
function ListingPicker({
  orgId,
  value,
  onChange,
  invalid,
}: {
  orgId: string;
  value: string | null;
  onChange: (id: string | null, listing: PickedListing | null) => void;
  invalid?: boolean;
}) {
  const t = useTranslations("offers.form");
  const [typed, setTyped] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => {
    const id = setTimeout(() => setQ(typed.trim()), 250);
    return () => clearTimeout(id);
  }, [typed]);
  const list = useListings(orgId, { ...parseListingQuery(new URLSearchParams()), search: q }, true);
  const rows = list.data?.items ?? [];
  return (
    <Combobox
      value={value}
      onChange={(id) => onChange(id, rows.find((r) => r.id === id) ?? null)}
      options={rows.map((r) => ({ value: r.id, label: r.title || r.ref_no, description: [r.ref_no, r.location || r.city].filter(Boolean).join(" · ") }))}
      onSearchChange={setTyped}
      loading={list.isFetching || typed.trim() !== q}
      invalid={invalid}
      placeholder={t("listingNone")}
      searchPlaceholder={t("listingSearch")}
      emptyText={q ? t("listingNoMatch") : t("listingEmpty")}
      clearLabel={t("listingClear")}
    />
  );
}
