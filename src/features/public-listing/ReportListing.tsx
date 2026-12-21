"use client";

/**
 * UX-AUD-026 (owner 2026-12-17): "Report this listing" on the public listing page, for people who don't manage
 * it. Signed out, the WhatsApp code sign-in runs inline first (as "Message the lister").
 *
 *   POST listing-reports/ {listing_id, category, text ≤ 1000}      (pakpropai `ReportListingView`)
 *     202 sent · 404 not public any more · 403 moderation.own_listing · 429 moderation.limit (per day)
 *
 * A report never hides the listing by itself; it opens (or raises) the listing's item in the moderators' queue.
 * The lister isn't told who reported it.
 */
import { useMutation } from "@tanstack/react-query";
import { CheckCircle2, Flag } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogContent } from "@/components/ui/Dialog";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { Alert } from "@/components/ui/Surface";
import { LinkSignIn } from "@/features/consumer/LinkSignIn";
import { ownMessage, toApiError } from "@/lib/api/errors";
import { listingReportsCreate } from "@/lib/api/generated/endpoints/listing-reports/listing-reports";
import { useSession } from "@/lib/session/use-session";
import { useManagedListing } from "./ManageBanner";

export const LISTING_REPORT_CATEGORIES = ["fraud", "wrong", "unavailable", "duplicate", "offensive", "other"] as const;
export const MAX_LISTING_REPORT = 1000;
type Category = (typeof LISTING_REPORT_CATEGORIES)[number];

type T = ReturnType<typeof useTranslations<"publicListing.report">>;

function refusal(t: T, e: unknown): string {
  const err = toApiError(e);
  if (err.status === 404) return t("error.notFound");
  if (err.code === "moderation.own_listing") return t("error.own");
  if (err.status === 429) return t("error.limit");
  return ownMessage(e) ?? t("error.other");
}

export function ReportListing({ listingId }: { listingId: string }) {
  const t = useTranslations("publicListing.report");
  const managed = useManagedListing(listingId);
  const [open, setOpen] = useState(false);
  const [sent, setSent] = useState(false);
  if (managed.data) return null; // the lister manages it; reporting your own listing is refused
  if (sent) {
    return (
      <p role="status" className="flex items-start gap-1.5 text-xs text-muted">
        <CheckCircle2 aria-hidden className="mt-px size-3.5 shrink-0 text-success-fg" />
        {t("sent")}
      </p>
    );
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1 rounded-control text-xs text-muted underline-offset-2 hover:text-default hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      >
        <Flag aria-hidden className="size-3.5" />
        {t("button")}
      </button>
      {open && (
        <DialogContent title={t("title")} description={t("description")}>
          <Body
            listingId={listingId}
            onCancel={() => setOpen(false)}
            onSent={() => {
              setOpen(false);
              setSent(true);
            }}
          />
        </DialogContent>
      )}
    </Dialog>
  );
}

function Body({ listingId, onCancel, onSent }: { listingId: string; onCancel: () => void; onSent: () => void }) {
  const session = useSession();
  if (session.isPending) return <SkeletonRows rows={3} />;
  if (session.isError) return <ErrorState error={session.error} onRetry={() => void session.refetch()} />;
  if (!session.data) return <LinkSignIn reason="signed_out" inline />;
  return <Form listingId={listingId} onCancel={onCancel} onSent={onSent} />;
}

function Form({ listingId, onCancel, onSent }: { listingId: string; onCancel: () => void; onSent: () => void }) {
  const t = useTranslations("publicListing.report");
  const [category, setCategory] = useState("");
  const [text, setText] = useState("");
  const [tried, setTried] = useState(false);
  const report = useMutation({
    mutationFn: () => listingReportsCreate({ listing_id: listingId, category: category as Category, text: text.trim() }),
    onSuccess: onSent,
  });
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        setTried(true);
        if (category) report.mutate();
      }}
    >
      <Field label={t("category")} required error={tried && !category ? t("categoryRequired") : undefined}>
        <Select
          value={category}
          onValueChange={(v) => {
            setCategory(v);
            report.reset();
          }}
          placeholder={t("choose")}
          options={LISTING_REPORT_CATEGORIES.map((c) => ({ value: c, label: t(`categories.${c}`) }))}
        />
      </Field>
      <Field name="listing-report-text" label={t("details")} helper={t("count", { n: text.length, max: MAX_LISTING_REPORT })}>
        <Textarea value={text} rows={4} dir="auto" maxLength={MAX_LISTING_REPORT} onChange={(e) => setText(e.target.value)} />
      </Field>
      <div aria-live="polite">{report.isError && <Alert tone="danger" title={refusal(t, report.error)} />}</div>
      <div className="flex justify-end gap-2 border-t border-default pt-4">
        <Button variant="secondary" onClick={onCancel}>
          {t("cancel")}
        </Button>
        <Button type="submit" variant="danger" loading={report.isPending}>
          {t("send")}
        </Button>
      </div>
    </form>
  );
}
