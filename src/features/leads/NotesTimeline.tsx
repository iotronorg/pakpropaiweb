"use client";

/**
 * FE-CRM-005 notes timeline on the lead (FBG-045). Notes are added, never edited or deleted, and never sent to
 * the person. They are the lead's activities with `meta.internal` (other "note" activities are automatic).
 */
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Textarea } from "@/components/ui/Input";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { Alert, Card } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { toApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { formatDateTime, formatNumber, type AppLocale } from "@/lib/format";
import { useCapabilities } from "@/lib/permissions/react";
import { useSession } from "@/lib/session/use-session";
import { NOTE_MAX, isTeamNote, useActivities, useAddNote } from "./api";

const FIRST = 10;

export function NotesTimeline({ orgId, leadId }: { orgId: string; leadId: string }) {
  const t = useTranslations("lead.timeline");
  const locale = useLocale() as AppLocale;
  const timeZone = useSession().data?.timeZone ?? undefined;
  const canAdd = useCapabilities().has("leads.edit");
  const query = useActivities(orgId, leadId, true);
  const [all, setAll] = useState(false);
  const notes = (query.data ?? []).filter(isTeamNote);
  const shown = all ? notes : notes.slice(0, FIRST);

  return (
    <Card className="p-4">
      <section aria-labelledby="lead-notes">
        <h2 id="lead-notes" className="text-sm font-semibold text-default">{t("title")}</h2>
        <p className="mt-0.5 text-xs text-muted">{t("body")}</p>
        {canAdd && <NoteForm orgId={orgId} leadId={leadId} />}
        <div className="mt-3">
          {query.isPending ? (
            <SkeletonRows rows={2} />
          ) : query.error && !query.data ? (
            <ErrorState error={query.error} onRetry={() => query.refetch()} />
          ) : notes.length === 0 ? (
            <p className="text-sm text-muted">{t("empty")}</p>
          ) : (
            <>
              <ol className="divide-y divide-default" aria-label={t("title")}>
                {shown.map((n) => (
                  <li key={n.id} className="py-3 text-sm">
                    <p className="whitespace-pre-line break-words text-default" dir="auto">{n.notes}</p>
                    <p className="mt-1 text-xs text-muted">
                      <bdi>{n.actor_name || t("someone")}</bdi>
                      {" · "}
                      <time dateTime={n.created_at}>{formatDateTime(n.created_at, { locale, timeZone })}</time>
                    </p>
                  </li>
                ))}
              </ol>
              {notes.length > shown.length && (
                <Button size="sm" variant="ghost" onClick={() => setAll(true)}>
                  {t("showAll", { count: notes.length })}
                </Button>
              )}
            </>
          )}
        </div>
      </section>
    </Card>
  );
}

function NoteForm({ orgId, leadId }: { orgId: string; leadId: string }) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("lead.timeline");
  const locale = useLocale() as AppLocale;
  const toast = useToast();
  const add = useAddNote(orgId, leadId);
  const [text, setText] = useState("");
  const note = text.trim();
  // No answer: it may have been saved, and sending again would add it twice.
  const unsure = add.error ? toApiError(add.error).kind === "network" : false;

  return (
    <form
      className="mt-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!note || add.isPending) return;
        add.mutate(note, {
          onSuccess: () => {
            setText("");
            toast({ tone: "success", title: t("added") });
          },
        });
      }}
    >
      <Field
        label={t("label")}
        hideLabel
        helper={NOTE_MAX - text.length <= 200 ? t("left", { count: NOTE_MAX - text.length, n: formatNumber(NOTE_MAX - text.length, { locale }) }) : undefined}
      >
        <Textarea
          rows={3}
          dir="auto"
          maxLength={NOTE_MAX}
          placeholder={t("placeholder")}
          value={text}
          readOnly={add.isPending}
          onChange={(e) => {
            setText(e.target.value);
            if (add.error) add.reset();
          }}
        />
      </Field>
      <div aria-live="polite">
        {add.error && (
          <Alert tone={unsure ? "warning" : "danger"} title={unsure ? t("unsure") : t("failed")} className="mt-2">
            {unsure ? t("unsureBody") : errorMessage(add.error)}
          </Alert>
        )}
      </div>
      <div className="mt-2 flex justify-end">
        <Button type="submit" size="sm" disabled={!note} loading={add.isPending}>
          {t("add")}
        </Button>
      </div>
    </form>
  );
}
