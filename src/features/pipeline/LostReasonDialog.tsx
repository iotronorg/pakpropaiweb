"use client";

/**
 * UX-AUD-079: moving a lead into a "lost" stage closes it (it leaves the open leads and the unassigned
 * queue). Before that, say so and ask why: the optional reason goes with the move (`move-stage {note}`)
 * and shows in the lead's activity. Won and open stages move straight away, as before.
 */
import { useTranslations } from "next-intl";
import { useState } from "react";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { Field } from "@/components/ui/Field";
import { Textarea } from "@/components/ui/Input";

/** The backend keeps the first 500 characters of a move's note. */
export const MOVE_NOTE_MAX = 500;

export function LostReasonDialog({
  open,
  name,
  stage,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  /** The lead's name, or null for "this lead". */
  name: string | null;
  /** The lost stage's shown name. */
  stage: string;
  onCancel: () => void;
  /** Resolve to close; reject to keep the dialog open with the error. */
  onConfirm: (note: string) => Promise<unknown> | unknown;
}) {
  const t = useTranslations("pipeline.lost");
  const [note, setNote] = useState("");
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(o) => {
        if (!o) {
          setNote("");
          onCancel();
        }
      }}
      title={name ? t("title", { name, stage }) : t("titleUnnamed", { stage })}
      description={t("body")}
      confirmLabel={t("confirm", { stage })}
      cancelLabel={t("cancel")}
      onConfirm={async () => {
        await onConfirm(note.trim());
        setNote("");
      }}
    >
      <Field label={t("reason")} name="lost-reason" helper={t("reasonHelper")}>
        <Textarea rows={3} maxLength={MOVE_NOTE_MAX} dir="auto" value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("reasonPlaceholder")} />
      </Field>
    </ConfirmDialog>
  );
}
