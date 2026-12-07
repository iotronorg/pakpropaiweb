"use client";

/**
 * SCR-PUB-013 feedback after a viewing: a 1–5 rating, "still interested?", a note. The backend keeps
 * these three only (no liked/disliked chips) and can't send back an earlier answer: sending again
 * replaces it, which the form says.
 */
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { RadioGroup } from "@/components/ui/Choice";
import { Field } from "@/components/ui/Field";
import { Textarea } from "@/components/ui/Input";
import { Alert, Card } from "@/components/ui/Surface";
import { errorMessage, toApiError } from "@/lib/api/errors";
import { formatDateTime, type AppLocale } from "@/lib/format";
import { FEEDBACK_NOTES_MAX, canGiveFeedback, useViewingFeedback, type Viewing } from "./api";
import { ConsumerFrame } from "./ConsumerFrame";

const RATINGS = ["1", "2", "3", "4", "5"] as const;
const INTEREST = ["yes", "no", "unsure"] as const;

export function FeedbackPage({ viewing: v, at }: { viewing: Viewing; at: number }) {
  const t = useTranslations("consumer");
  const locale = useLocale() as AppLocale;
  const send = useViewingFeedback(v.id);
  const [rating, setRating] = useState<string>("");
  const [interest, setInterest] = useState<string>("unsure");
  const [notes, setNotes] = useState("");
  const [tried, setTried] = useState(false);
  const back = `/viewings/${encodeURIComponent(v.id)}`;
  const title = v.title || t("viewing.untitled");
  const when = formatDateTime(v.scheduled_at, { locale, timeZone: v.timezone });

  const header = (
    <header className="space-y-1">
      <h1 className="text-2xl font-semibold text-default">{t("feedback.title")}</h1>
      <p className="text-sm text-muted">
        <bdi>{title}</bdi> · {when}
      </p>
    </header>
  );

  if (send.isSuccess) {
    return (
      <ConsumerFrame>
        {header}
        <div role="status">
          <Alert tone="success" title={t("feedback.thanks")}>
            {t("feedback.thanksBody")}
          </Alert>
        </div>
        <Link href={back} className={buttonClasses("secondary")}>
          {t("feedback.back")}
        </Link>
      </ConsumerFrame>
    );
  }

  if (!canGiveFeedback(v, at)) {
    return (
      <ConsumerFrame>
        {header}
        <Alert tone="info" title={v.status === "cancelled" || v.status === "no_show" ? t("feedback.notPossible") : t("feedback.notYet")} />
        <Link href={back} className={buttonClasses("secondary")}>
          {t("feedback.back")}
        </Link>
      </ConsumerFrame>
    );
  }

  const refused = send.isError && toApiError(send.error).code === "viewing.not_finished";
  return (
    <ConsumerFrame>
      {header}
      <Card className="p-4">
        <form
          noValidate
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            setTried(true);
            if (!rating) return;
            send.mutate({ rating: Number(rating), interested: interest === "unsure" ? null : interest === "yes", notes: notes.trim() });
          }}
        >
          <Field group label={t("feedback.rating")} required error={tried && !rating ? t("feedback.ratingRequired") : undefined}>
            <RadioGroup
              name="rating"
              orientation="horizontal"
              value={rating}
              onValueChange={setRating}
              options={RATINGS.map((r) => ({ value: r, label: t(`feedback.stars.${r}`) }))}
            />
          </Field>
          <Field group label={t("feedback.interested")}>
            <RadioGroup
              name="interested"
              orientation="horizontal"
              value={interest}
              onValueChange={setInterest}
              options={INTEREST.map((k) => ({ value: k, label: t(`feedback.interest.${k}`) }))}
            />
          </Field>
          <Field name="notes" label={t("feedback.notes")} helper={t("feedback.notesHelp", { n: notes.length, max: FEEDBACK_NOTES_MAX })}>
            <Textarea value={notes} maxLength={FEEDBACK_NOTES_MAX} onChange={(e) => setNotes(e.target.value)} />
          </Field>
          {send.isError && <Alert tone="danger" title={refused ? t("feedback.notYet") : errorMessage(send.error)} />}
          <p className="text-xs text-subtle">{t("feedback.replaces")}</p>
          <Button type="submit" loading={send.isPending}>
            {t("feedback.send")}
          </Button>
        </form>
      </Card>
    </ConsumerFrame>
  );
}
