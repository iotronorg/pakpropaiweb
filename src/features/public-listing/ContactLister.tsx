"use client";

/**
 * SCR-PUB-011 "Message the lister" (FE-PUB-005): a dialog on the public listing page that sends an
 * enquiry and opens its conversation (`/threads/{id}`, FE-PUB-004). The session is read only when the
 * dialog opens, so signed-out visitors make no extra request; without one, the WhatsApp code sign-in
 * (`LinkSignIn`, inline) runs in place and the form follows.
 *
 *   POST enquiries/ {listing_id, message ≤ 2000, contact_consent: true, preferred_channel}   Idempotency-Key
 *     201 new conversation · 200 added to the open one → `/threads/{id}`
 *     404 listing no longer visible · 409 enquiry.own_listing | enquiry.blocked_by_you | enquiry.lister_unavailable
 *     403 enquiry.blocked (the account can't send) · 429 enquiry.limit (20 a day) or the message rate
 *   Checked in pakpropai@9432c15 (`apps/enquiries/{views,services}.py`). Any active account may send.
 *
 * The consent line is the backend's `CONSENT_TEXT` in the page language; sending without it is refused.
 */
import { MessageSquare } from "lucide-react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Checkbox, RadioGroup } from "@/components/ui/Choice";
import { Dialog, DialogContent } from "@/components/ui/Dialog";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Textarea } from "@/components/ui/Input";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { Alert } from "@/components/ui/Surface";
import { LinkSignIn } from "@/features/consumer/LinkSignIn";
import { newIdempotencyKey } from "@/lib/api";
import { ownMessage, toApiError } from "@/lib/api/errors";
import { enquiriesCreate } from "@/lib/api/generated/endpoints/enquiries/enquiries";
import { useSession } from "@/lib/session/use-session";

export const MAX_ENQUIRY = 2000;
export const CHANNELS = ["in_app", "whatsapp", "email"] as const;
type Channel = (typeof CHANNELS)[number];

/** Refusals the person can't fix by editing the message: say why and offer nothing to retry. */
const FINAL = ["enquiry.own_listing", "enquiry.blocked_by_you", "enquiry.lister_unavailable", "enquiry.blocked", "not_found"] as const;

function refusalKey(e: unknown): string | null {
  const err = toApiError(e);
  if (err.status === 404) return "not_found";
  if ((FINAL as readonly string[]).includes(err.code)) return err.code;
  if (err.status === 429) return err.code === "enquiry.limit" ? "limit" : "rate";
  return null;
}

export function ContactLister({ listingId, title, lister, primary }: { listingId: string; title: string; lister: string; primary: boolean }) {
  const t = useTranslations("publicListing.contact");
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <Button variant={primary ? "primary" : "secondary"} onClick={() => setOpen(true)}>
        <MessageSquare aria-hidden className="size-4" />
        {t("button")}
      </Button>
      {open && (
        <DialogContent title={t("title")} description={t("description", { lister })}>
          <Body listingId={listingId} title={title} />
        </DialogContent>
      )}
    </Dialog>
  );
}

function Body({ listingId, title }: { listingId: string; title: string }) {
  const session = useSession();
  if (session.isPending) return <SkeletonRows rows={3} />;
  if (session.isError) return <ErrorState error={session.error} onRetry={() => void session.refetch()} />;
  if (!session.data) return <LinkSignIn reason="signed_out" inline />;
  return <EnquiryForm listingId={listingId} title={title} />;
}

function EnquiryForm({ listingId, title }: { listingId: string; title: string }) {
  const t = useTranslations("publicListing.contact");
  const tu = useTranslations("ui");
  const router = useRouter();
  const [message, setMessage] = useState(() => t("defaultMessage", { title }));
  const [channel, setChannel] = useState<Channel>("in_app");
  const [consent, setConsent] = useState(false);
  const [errors, setErrors] = useState<{ message?: string; consent?: string }>({});
  const [refused, setRefused] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // One key per distinct request: a retry of the same body is answered once; a changed body is a new request.
  const sent = useRef<{ body: string; key: string } | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    const text = message.trim();
    const next = {
      message: !text ? t("messageRequired") : text.length > MAX_ENQUIRY ? t("messageTooLong", { max: MAX_ENQUIRY }) : undefined,
      consent: consent ? undefined : t("consentRequired"),
    };
    setErrors(next);
    if (next.message || next.consent) return;
    const body = { listing_id: listingId, message: text, contact_consent: true, preferred_channel: channel };
    const json = JSON.stringify(body);
    if (sent.current?.body !== json) sent.current = { body: json, key: newIdempotencyKey() };
    setBusy(true);
    setError(null);
    setRefused(null);
    try {
      const thread = await enquiriesCreate(body, { headers: { "Idempotency-Key": sent.current.key } });
      if (!thread?.id) throw new Error("enquiry answer without a conversation id");
      router.push(`/threads/${encodeURIComponent(String(thread.id))}`);
    } catch (err) {
      const key = refusalKey(err);
      if (key) setRefused(key);
      else {
        const api = toApiError(err);
        if (api.fields.message?.[0]) setErrors({ message: api.fields.message[0] });
        else setError(ownMessage(err) ?? tu(`error.message.${api.kind}`));
      }
      setBusy(false);
    }
  }

  const retryable = refused === "limit" || refused === "rate";
  if (refused && !retryable) {
    return <Alert tone={refused === "enquiry.own_listing" ? "info" : "warning"} title={t(`refused.${refused.replace("enquiry.", "")}`)} />;
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <Field label={t("message")} error={errors.message} helper={t("messageHelp", { max: MAX_ENQUIRY })} required>
        <Textarea rows={5} value={message} maxLength={MAX_ENQUIRY} onChange={(e) => setMessage(e.target.value)} />
      </Field>
      <Field group label={t("channel")} helper={t("channelHelp")}>
        <RadioGroup
          name="preferred_channel"
          value={channel}
          onValueChange={(v) => setChannel(v as Channel)}
          options={CHANNELS.map((c) => ({ value: c, label: t(`channels.${c}`) }))}
        />
      </Field>
      <Field label={t("consentLabel")} hideLabel error={errors.consent}>
        <Checkbox label={t("consent")} checked={consent} onChange={(e) => setConsent(e.target.checked)} required />
      </Field>
      {retryable && <Alert tone="warning" title={t(`refused.${refused}`)} />}
      {error && <Alert tone="danger" title={error} />}
      <Button type="submit" className="w-full" loading={busy}>
        {t("send")}
      </Button>
    </form>
  );
}
