"use client";

/** FE-WA-004 Send a listing: a card of one of the organization's live listings into the person's WhatsApp. See listing-api.ts. */
import { Building2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Combobox } from "@/components/ui/Combobox";
import { Dialog, DialogContent } from "@/components/ui/Dialog";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Textarea } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { useKeptListings } from "@/features/leads/kept";
import { newIdempotencyKey } from "@/lib/api";
import { toApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import type { AppLocale } from "@/lib/format";
import { listingPrice } from "@/lib/listings";
import { NOTE_MAX, useLiveListings, useSendListing } from "./listing-api";

type Choice = {
  id: string;
  title: string;
  place: string;
  image: string | null;
  price?: number | string | null;
  currency: string;
  price_type?: string | null;
  price_on_request?: boolean;
  kept: boolean;
};

const place = (x: { location?: string; city?: string }) => [x.location, x.city].filter(Boolean).join(", ");

const PROBLEMS: Record<string, "windowClosed" | "noPhone" | "withheld" | "notConnected" | "notLive"> = {
  "whatsapp.window_closed": "windowClosed",
  "whatsapp.no_phone": "noPhone",
  "lead.contact_withheld": "withheld",
  "whatsapp.not_configured": "notConnected",
};

export function ListingButton({ orgId, leadId }: { orgId: string; leadId: string }) {
  const t = useTranslations("inbox.sendListing");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="ghost" size="sm" onClick={() => setOpen(true)}>
        <Building2 aria-hidden className="size-4" />
        {t("open")}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        {open && (
          <DialogContent title={t("title")} description={t("body")} size="md">
            <ListingForm orgId={orgId} leadId={leadId} onDone={() => setOpen(false)} />
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}

function ListingForm({ orgId, leadId, onDone }: { orgId: string; leadId: string; onDone: () => void }) {
  const t = useTranslations("inbox.sendListing");
  const l = useTranslations("listings");
  const locale = useLocale() as AppLocale;
  const errorMessage = useErrorMessage();
  const toast = useToast();
  const [typed, setTyped] = useState("");
  const [search, setSearch] = useState("");
  const [picked, setPicked] = useState<Choice | null>(null);
  const [note, setNote] = useState("");
  // One key per message: trying the same message again can't send it twice.
  const [key, setKey] = useState(newIdempotencyKey);
  useEffect(() => {
    const id = setTimeout(() => setSearch(typed.trim()), 250);
    return () => clearTimeout(id);
  }, [typed]);

  const live = useLiveListings(orgId, search);
  const keptQuery = useKeptListings(orgId, leadId);
  const send = useSendListing(orgId, leadId);

  // Listings kept for this lead come first; a search looks through all the live ones.
  const kept: Choice[] = search
    ? []
    : (keptQuery.data ?? []).flatMap((k) =>
        k.listing ? [{ ...k.listing, id: k.property_id, place: place(k.listing), image: k.listing.image?.thumbnail_url || k.listing.image?.url || null, kept: true }] : [],
      );
  const choices: Choice[] = [
    ...kept,
    ...(live.data?.items ?? [])
      .filter((p) => !kept.some((k) => k.id === p.id))
      .map((p) => ({ ...p, title: p.title || p.ref_no, place: place(p), image: p.primary_image, kept: false })),
  ];
  const option = (c: Choice) => ({ value: c.id, label: c.title, description: [c.kept && t("kept"), c.place].filter(Boolean).join(" · ") });

  function changed() {
    setKey(newIdempotencyKey());
    send.reset();
  }

  if (live.isError && !live.data) return <ErrorState error={live.error} onRetry={() => live.refetch()} />;

  const error = send.error ? toApiError(send.error) : null;
  const problem = error && (PROBLEMS[error.code] ?? (error.status === 404 ? "notLive" : null));

  // As the message writes it: a hidden price isn't sent (FBG-169). A kept listing's public card leaves it out.
  const price = picked && ((!picked.price_on_request && listingPrice(picked, { locale })) || l("priceOnRequest"));

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!picked || send.isPending) return;
        send.mutate(
          { propertyId: picked.id, note: note.trim(), key },
          {
            onSuccess: () => {
              toast({ tone: "success", title: t("queued"), description: t("queuedBody") });
              onDone();
            },
          },
        );
      }}
    >
      <Field label={t("listing")}>
        <Combobox
          value={picked?.id ?? null}
          selectedOptions={picked ? [option(picked)] : []}
          options={choices.map(option)}
          onChange={(id) => {
            setPicked(choices.find((c) => c.id === id) ?? (picked?.id === id ? picked : null));
            changed();
          }}
          onSearchChange={setTyped}
          loading={live.isFetching || typed.trim() !== search}
          disabled={send.isPending}
          placeholder={t("choose")}
          searchPlaceholder={t("search")}
          emptyText={search ? t("noMatch") : t("empty")}
        />
      </Field>

      {picked && (
        <div className="flex gap-3 rounded-control border border-default p-3 text-sm">
          {picked.image && (
            // eslint-disable-next-line @next/next/no-img-element -- photo hosts vary (media host, object storage)
            <img src={picked.image} alt="" className="aspect-[4/3] w-20 shrink-0 rounded-control bg-subtle object-cover" />
          )}
          <div className="min-w-0">
            <p className="break-words font-medium text-default">
              <bdi>{picked.title}</bdi>
            </p>
            {price && (
              <p className="text-muted">
                <bdi>{price}</bdi>
              </p>
            )}
            {picked.place && (
              <p className="text-muted">
                <bdi>{picked.place}</bdi>
              </p>
            )}
          </div>
        </div>
      )}


      <Field label={t("note")} helper={t("noteHelp")}>
        <Textarea
          rows={3}
          dir="auto"
          maxLength={NOTE_MAX}
          value={note}
          readOnly={send.isPending}
          onChange={(e) => {
            setNote(e.target.value);
            changed();
          }}
        />
      </Field>
      <div aria-live="polite">
        {error && (
          <Alert tone="danger" title={t("failed")}>
            {problem ? t(`problems.${problem}`) : errorMessage(send.error)}
          </Alert>
        )}
      </div>
      <div className="flex justify-end">
        <Button type="submit" loading={send.isPending} disabled={!picked}>
          {t("send")}
        </Button>
      </div>
    </form>
  );
}
