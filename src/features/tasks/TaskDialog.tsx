"use client";

/**
 * SCR-ORG-016 New / edit task (FE-CRM-004).
 *
 * New: lead, title, kind, due (agent's zone), reminder, assignee (staff,
 * owners/org admins only — FBG-037), notes. Agents create for themselves.
 * Edit (open tasks): the same minus the lead, plus "Cancel task".
 * Backend refusals (`due_at` in the past or > 1 year, `remind_at` after due,
 * assignee not an active agent, lead not visible → 404) land on their fields.
 */
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Controller } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/Button";
import { Combobox } from "@/components/ui/Combobox";
import { ConfirmDialog, Dialog, DialogContent } from "@/components/ui/Dialog";
import { Field } from "@/components/ui/Field";
import { Input, Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import { toApiError } from "@/lib/api/errors";
import { formatPhone } from "@/lib/format";
import { applyServerErrors, FormErrorSummary, useZodForm } from "@/lib/forms";
import type { LeadOption } from "@/features/calendar/api";
import { isoToWall, wallToIso } from "@/features/calendar/time";
import {
  newIdempotencyKey,
  REMIND_BEFORE,
  TASK_KINDS,
  useCreateTask,
  useTeamAgents,
  useUpdateTask,
  type NewTask,
  type Task,
} from "./api";

const LEADS_AGENT = "__lead";
const MINUTE = 60_000;

type Editing = { mode: "new" } | { mode: "edit"; task: Task } | null;

export function TaskDialog({
  orgId,
  editing,
  onClose,
  timeZone,
  staff,
  leadOptions,
  leadsLoading,
  leadsTruncated,
  presetLead,
}: {
  orgId: string;
  editing: Editing;
  onClose: () => void;
  timeZone?: string;
  staff: boolean;
  leadOptions: LeadOption[];
  leadsLoading: boolean;
  leadsTruncated: boolean;
  presetLead: string | null;
}) {
  const t = useTranslations("tasks.form");
  return (
    <Dialog open={editing != null} onOpenChange={(open) => !open && onClose()}>
      {editing && (
        <DialogContent title={editing.mode === "new" ? t("newTitle") : t("editTitle")} size="md">
          <TaskForm
            key={editing.mode === "edit" ? editing.task.id : "new"}
            orgId={orgId}
            task={editing.mode === "edit" ? editing.task : null}
            onClose={onClose}
            timeZone={timeZone}
            staff={staff}
            leadOptions={leadOptions}
            leadsLoading={leadsLoading}
            leadsTruncated={leadsTruncated}
            presetLead={presetLead}
          />
        </DialogContent>
      )}
    </Dialog>
  );
}

type Msg = (k: "leadNeeded" | "titleNeeded" | "timeNeeded" | "future") => string;
/** `keep`: the existing due time, which may be past (editing an overdue task without moving it). */
const schema = (t: Msg, zone: string | undefined, isNew: boolean, keep: string | null) =>
  z.object({
    lead: isNew ? z.string().min(1, t("leadNeeded")) : z.string(),
    title: z.string().trim().min(1, t("titleNeeded")).max(200),
    kind: z.string(),
    due: z
      .string()
      .refine((v) => wallToIso(v, zone) != null, t("timeNeeded"))
      .refine((v) => v === keep || new Date(wallToIso(v, zone) ?? 0) > new Date(), t("future")),
    remind: z.string(),
    assignee: z.string(),
    notes: z.string().max(2000),
  });

/** Nearest "remind me" choice for an existing task. */
function remindChoice(task: Task) {
  const before = (new Date(task.due_at).getTime() - new Date(task.remind_at).getTime()) / MINUTE;
  return String(REMIND_BEFORE.reduce((best, m) => (Math.abs(m - before) < Math.abs(best - before) ? m : best), 0));
}

function defaultDue(timeZone?: string) {
  // Next full hour, at least 30 minutes away.
  const d = new Date(Date.now() + 30 * MINUTE);
  d.setMinutes(0, 0, 0);
  return isoToWall(new Date(d.getTime() + 60 * MINUTE), timeZone);
}

function TaskForm({
  orgId,
  task,
  onClose,
  timeZone,
  staff,
  leadOptions,
  leadsLoading,
  leadsTruncated,
  presetLead,
}: {
  orgId: string;
  task: Task | null;
  onClose: () => void;
  timeZone?: string;
  staff: boolean;
  leadOptions: LeadOption[];
  leadsLoading: boolean;
  leadsTruncated: boolean;
  presetLead: string | null;
}) {
  const t = useTranslations("tasks.form");
  const tk = useTranslations("tasks.kind");
  const toast = useToast();
  const isNew = task == null;
  const team = useTeamAgents(orgId, staff);
  const create = useCreateTask(orgId);
  const update = useUpdateTask(orgId);
  const [confirmCancel, setConfirmCancel] = useState(false);
  const [initialDue] = useState(() => (task ? isoToWall(task.due_at, timeZone) : defaultDue(timeZone)));

  const form = useZodForm(schema((k) => t(`errors.${k}`), timeZone, isNew, task ? initialDue : null), {
    defaultValues: {
      lead: task?.lead ?? presetLead ?? "",
      title: task?.title ?? "",
      kind: task?.kind ?? "call",
      due: initialDue,
      remind: task ? remindChoice(task) : "15",
      assignee: task?.assignee != null ? String(task.assignee) : LEADS_AGENT,
      notes: task?.notes ?? "",
    },
  });
  const { register, control, handleSubmit, formState } = form;
  const errors = formState.errors;

  // Assignee picker: managers who can list the team (owners/org admins).
  const agents = team.data ?? null;
  const canAssign = staff && agents != null;
  const assigneeOptions = [
    { value: LEADS_AGENT, label: isNew ? t("leadsAgent") : t("nobody") },
    ...(agents ?? []).map((a) => ({ value: String(a.id), label: a.name })),
    // Keep the current assignee selectable even if the team list doesn't have them.
    ...(task?.assignee != null && !(agents ?? []).some((a) => a.id === task.assignee)
      ? [{ value: String(task.assignee), label: task.assignee_name ?? `#${task.assignee}` }]
      : []),
  ];

  const onError = (e: unknown) => {
    const err = toApiError(e);
    if (err.kind === "not_found" && isNew) {
      form.setError("lead", { message: t("errors.leadUnavailable") });
      return;
    }
    const map: Record<string, "due" | "remind"> = { due_at: "due", remind_at: "remind" };
    for (const [f, name] of Object.entries(map)) if (err.fieldError(f)) form.setError(name, { message: err.fieldError(f) });
    applyServerErrors(form, e, ["lead", "title", "kind", "assignee", "notes"]);
  };

  const submit = handleSubmit((v) => {
    const due = wallToIso(v.due, timeZone)!;
    const remind = new Date(new Date(due).getTime() - Number(v.remind) * MINUTE).toISOString();
    const assignee = canAssign ? (v.assignee === LEADS_AGENT ? null : Number(v.assignee)) : undefined;
    if (isNew) {
      const body: NewTask = {
        lead: v.lead,
        title: v.title.trim(),
        kind: v.kind,
        due_at: due,
        remind_at: remind,
        notes: v.notes.trim(),
        ...(assignee != null ? { assignee } : {}),
      };
      const prev = create.variables;
      const key = prev && JSON.stringify(prev.body) === JSON.stringify(body) ? prev.key : newIdempotencyKey();
      create.mutate(
        { body, key },
        {
          onSuccess: () => {
            toast({ tone: "success", title: t("created") });
            onClose();
          },
          onError,
        },
      );
      return;
    }
    const changes = {
      title: v.title.trim(),
      kind: v.kind,
      notes: v.notes.trim(),
      ...(v.due !== initialDue || v.remind !== remindChoice(task) ? { due_at: due, remind_at: remind } : {}),
      ...(assignee !== undefined && assignee !== task.assignee ? { assignee } : {}),
    };
    update.mutate(
      { id: task.id, changes },
      {
        onSuccess: () => {
          toast({ tone: "success", title: t("saved") });
          onClose();
        },
        onError,
      },
    );
  });

  const leadChoices = leadOptions.map((l) => ({ value: l.id, label: l.name || t("unnamedLead"), description: l.phone ? formatPhone(l.phone) : undefined }));
  const busy = create.isPending || update.isPending;

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <FormErrorSummary errors={errors} />
      {isNew && (
        <Field label={t("lead")} name="lead" required error={errors.lead?.message} helper={leadsTruncated ? t("leadsTruncated") : undefined}>
          <Controller
            control={control}
            name="lead"
            render={({ field }) => (
              <Combobox
                value={field.value || null}
                onChange={(v) => field.onChange(v ?? "")}
                options={leadChoices}
                loading={leadsLoading}
                invalid={Boolean(errors.lead)}
                placeholder={t("leadPlaceholder")}
                searchPlaceholder={t("leadSearch")}
                emptyText={leadsLoading ? t("loading") : t("noLeads")}
              />
            )}
          />
        </Field>
      )}
      <Field label={t("title")} name="title" required error={errors.title?.message}>
        <Input {...register("title")} maxLength={200} dir="auto" placeholder={t("titlePlaceholder")} invalid={Boolean(errors.title)} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("kind")} name="kind">
          <Controller
            control={control}
            name="kind"
            render={({ field }) => <Select value={field.value} onValueChange={field.onChange} options={TASK_KINDS.map((k) => ({ value: k, label: tk(k) }))} />}
          />
        </Field>
        {canAssign && (
          <Field label={t("assignee")} name="assignee" error={errors.assignee?.message}>
            <Controller
              control={control}
              name="assignee"
              render={({ field }) => <Select value={field.value} onValueChange={field.onChange} options={assigneeOptions} />}
            />
          </Field>
        )}
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("due")} name="due" required error={errors.due?.message} helper={timeZone ? t("zoneHelper", { zone: timeZone }) : undefined}>
          <Input type="datetime-local" {...register("due")} invalid={Boolean(errors.due)} />
        </Field>
        <Field label={t("remind")} name="remind" error={errors.remind?.message}>
          <Controller
            control={control}
            name="remind"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange} options={REMIND_BEFORE.map((m) => ({ value: String(m), label: t(`remindBefore.${m}`) }))} />
            )}
          />
        </Field>
      </div>
      <Field label={t("notes")} name="notes" helper={t("notesHelper")} error={errors.notes?.message}>
        <Textarea rows={3} maxLength={2000} dir="auto" {...register("notes")} />
      </Field>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-default pt-4">
        <div>
          {!isNew && (
            <Button type="button" variant="ghost" onClick={() => setConfirmCancel(true)} disabled={busy}>
              {t("cancelTask")}
            </Button>
          )}
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="secondary" onClick={onClose}>
            {t("close")}
          </Button>
          <Button type="submit" loading={busy}>
            {isNew ? t("create") : t("save")}
          </Button>
        </div>
      </div>
      {task && (
        <ConfirmDialog
          open={confirmCancel}
          onOpenChange={setConfirmCancel}
          title={t("cancelTitle")}
          description={t("cancelBody", { title: task.title })}
          confirmLabel={t("cancelTask")}
          cancelLabel={t("keep")}
          destructive
          onConfirm={() =>
            update.mutateAsync({ id: task.id, changes: { status: "cancelled" } }).then(() => {
              toast({ tone: "success", title: t("cancelled") });
              onClose();
            })
          }
        />
      )}
    </form>
  );
}
