"use client";

/**
 * KI-FE-180: the lister of a taken-down (suspended) listing appeals once, with a reason, against
 * `POST moderation/appeals/ {listing_id, text ≤ 1000}` (pakpropai `apps/moderation/views.py` AppealView):
 * 202 sent · 409 `moderation.appealed` (already appealed) / `moderation.not_suspended` · 404 not theirs ·
 * 429 limit. A moderator reinstates the listing or keeps it down; the lister is told.
 *
 * `state` (UX-J9, from `transitions/` → `takedown.appeal`): "pending" shows "Appeal sent" instead of the button,
 * "upheld" says the appeal kept the listing down. Without it (the public page's owner banner) the button shows
 * until the lister sends one; a second try is answered "already appealed".
 */
import { useMutation } from "@tanstack/react-query";
import { CheckCircle2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogContent } from "@/components/ui/Dialog";
import { Field } from "@/components/ui/Field";
import { Textarea } from "@/components/ui/Input";
import { Alert } from "@/components/ui/Surface";
import { toApiError } from "@/lib/api/errors";
import { moderationAppealsCreate } from "@/lib/api/generated/endpoints/moderation/moderation";

export const MAX_APPEAL = 1000;

export function appealError(error: unknown): "appealed" | "not_suspended" | "not_found" | "limit" | "other" {
  const e = toApiError(error);
  if (e.code === "moderation.appealed") return "appealed";
  if (e.code === "moderation.not_suspended") return "not_suspended";
  if (e.kind === "not_found" || e.kind === "forbidden") return "not_found";
  if (e.kind === "throttled") return "limit";
  return "other";
}

/**
 * `orgId`: the organization the listing belongs to, for the request's organization header; null for a
 * private owner (the header is then sent empty, as the public listing page's checks do). The options replace
 * the generated call's headers, so the content type is given again.
 */
export function AppealListing({ listingId, orgId, state }: { listingId: string; orgId: string | null; state?: "none" | "pending" | "upheld" }) {
  const t = useTranslations("listingAppeal");
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [tried, setTried] = useState(false);
  const [sent, setSent] = useState(false);
  const appeal = useMutation({
    mutationFn: (reason: string) =>
      moderationAppealsCreate({ listing_id: listingId, text: reason }, { headers: { "Content-Type": "application/json", "X-Organization-ID": orgId ?? "" } }),
  });
  const reason = text.trim();
  const problem = !reason ? t("required") : reason.length > MAX_APPEAL ? t("tooLong", { max: MAX_APPEAL }) : undefined;

  if (state === "upheld" && !sent) {
    return <p className="max-w-md text-sm text-default">{t("upheld")}</p>;
  }
  if (sent || state === "pending") {
    // A line, not an alert: it sits inside the page's own "taken down" alert or the owner banner.
    return (
      <p role="status" className="flex max-w-md items-start gap-1.5 text-sm text-default">
        <CheckCircle2 aria-hidden className="mt-0.5 size-4 shrink-0 text-success-fg" />
        <span>
          <span className="font-medium">{t("sentTitle")}.</span> {t("sentBody")}
        </span>
      </p>
    );
  }

  function submit() {
    setTried(true);
    if (problem) return;
    appeal.mutate(reason, {
      onSuccess: () => {
        setOpen(false);
        setSent(true);
      },
    });
  }

  const failure = appeal.isError ? appealError(appeal.error) : null;

  return (
    <>
      <Button variant="secondary" size="sm" onClick={() => setOpen(true)}>
        {t("action")}
      </Button>
      <Dialog
        open={open}
        onOpenChange={(o) => {
          setOpen(o);
          if (!o) {
            setTried(false);
            appeal.reset();
          }
        }}
      >
        <DialogContent
          title={t("title")}
          description={t("description")}
          footer={
            <>
              <Button variant="secondary" onClick={() => setOpen(false)}>
                {t("cancel")}
              </Button>
              <Button loading={appeal.isPending} disabled={failure === "appealed" || failure === "not_suspended"} onClick={submit}>
                {t("send")}
              </Button>
            </>
          }
        >
          <div className="space-y-4">
            <Field
              name="appeal-reason"
              label={t("reason")}
              required
              error={tried ? problem : undefined}
              helper={t("count", { n: reason.length, max: MAX_APPEAL })}
            >
              <Textarea value={text} rows={5} dir="auto" placeholder={t("placeholder")} onChange={(e) => setText(e.target.value)} />
            </Field>
            <div aria-live="polite">{failure && <Alert tone={failure === "appealed" ? "info" : "danger"} title={t(`error.${failure}`)} />}</div>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
