"use client";

/**
 * SCR-ORG-043 New appointment (FE-CAL-001) — an agent books a viewing by hand.
 *
 * `POST leads/appointments/` with an Idempotency-Key per submit intent, then (ticked by default, UX-AUD-018)
 * `confirm/`, which sends the client the confirmation; unticked, the time is held without telling them. The
 * agent is the caller (`agents/me/`): agent accounts only see appointments
 * whose agent they are. The time is picked in the agent's time zone. A busy
 * slot comes back as 409 `viewing.*` and is shown on the time field.
 *
 * The lead list is the first 100 of `leads/` filtered in the browser (no
 * search parameter yet, FBG-015).
 */
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Controller } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/Button";
import { Checkbox } from "@/components/ui/Choice";
import { Combobox } from "@/components/ui/Combobox";
import { Dialog, DialogContent } from "@/components/ui/Dialog";
import { Field } from "@/components/ui/Field";
import { Input, Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Alert } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { toApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { formatZoneName, type AppLocale } from "@/lib/format";
import { applyServerErrors, FormErrorSummary, useZodForm } from "@/lib/forms";
import {
  newIdempotencyKey,
  useCreateAppointment,
  useListingOptions,
  useMyAgent,
  type Appointment,
} from "./api";
import { LeadPicker } from "@/features/leads/LeadPicker";
import { isoToWall, wallToIso } from "./time";

const DURATIONS = [30, 45, 60, 90, 120] as const;

/** Tomorrow 10:00 in the agent's zone. */
function defaultWhen(timeZone?: string) {
  return `${isoToWall(new Date(Date.now() + 86_400_000), timeZone).slice(0, 10)}T10:00`;
}

function schema(t: (k: "leadNeeded" | "timeNeeded" | "future" | "url") => string, zone?: string) {
  return z.object({
    lead: z.string({ error: t("leadNeeded") }).min(1, t("leadNeeded")),
    property: z.string().nullable(),
    when: z
      .string()
      .min(1, t("timeNeeded"))
      .refine((v) => wallToIso(v, zone) != null, t("timeNeeded"))
      .refine((v) => new Date(wallToIso(v, zone) ?? 0) > new Date(), t("future")),
    duration: z.string(),
    location: z.string().max(300),
    meeting_url: z.union([z.literal(""), z.url(t("url"))]),
    notes: z.string().max(2000),
    tell: z.boolean(),
  });
}

export function NewAppointmentDialog({
  orgId,
  open,
  onOpenChange,
  timeZone,
  lead,
  onCreated,
}: {
  orgId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  timeZone?: string;
  /** Preselected lead (UX-AUD-019: booked from the lead or the chat). */
  lead?: string;
  onCreated: (a: Appointment) => void;
}) {
  const t = useTranslations("calendar.new");
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      {open && (
        <DialogContent title={t("title")} description={t("description")} size="md">
          <NewAppointmentForm orgId={orgId} timeZone={timeZone} lead={lead} onCancel={() => onOpenChange(false)} onCreated={(a) => { onOpenChange(false); onCreated(a); }} />
        </DialogContent>
      )}
    </Dialog>
  );
}

function NewAppointmentForm({
  orgId,
  timeZone,
  lead,
  onCancel,
  onCreated,
}: {
  orgId: string;
  timeZone?: string;
  lead?: string;
  onCancel: () => void;
  onCreated: (a: Appointment) => void;
}) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("calendar.new");
  const tp = useTranslations("leadPicker");
  const locale = useLocale() as AppLocale;
  const toast = useToast();
  const me = useMyAgent(true);
  const [listingSearch, setListingSearch] = useState("");
  const listings = useListingOptions(orgId, listingSearch.trim(), true);
  const create = useCreateAppointment(orgId);

  const [tomorrow10] = useState(() => defaultWhen(timeZone));
  const form = useZodForm(schema((k) => t(`errors.${k}`), timeZone), {
    defaultValues: { lead: lead ?? "", property: null, when: tomorrow10, duration: "60", location: "", meeting_url: "", notes: "", tell: true },
  });
  const { register, control, handleSubmit, formState } = form;
  const errors = formState.errors;

  const listingOptions = (listings.data ?? []).map((p) => ({ value: p.id, label: p.title, description: [p.ref_no, p.location, p.city].filter(Boolean).join(" · ") }));
  const [pickedListing, setPickedListing] = useState<{ value: string; label: string } | null>(null);

  const submit = handleSubmit((v) => {
    const body = {
      lead: v.lead,
      property: v.property,
      agent: me.data?.id ?? null,
      scheduled_at: wallToIso(v.when, timeZone)!,
      duration_minutes: Number(v.duration),
      location: v.location.trim(),
      meeting_url: v.meeting_url.trim(),
      notes: v.notes.trim(),
    };
    // Same key while the request is unchanged, so a retry after a timeout can't book twice.
    const prev = create.variables;
    const key = prev && JSON.stringify(prev.body) === JSON.stringify(body) ? prev.key : newIdempotencyKey();
    create.mutate(
      { body, key, tell: v.tell },
      {
        onSuccess: (b) => {
          if (b.tellFailed) toast({ tone: "error", title: t("createdNotTold"), description: t("createdNotToldBody") });
          else toast({ tone: "success", title: b.told ? t("createdTold") : t("createdHeld") });
          onCreated(b.appointment);
        },
        onError: (e) => {
          const err = toApiError(e);
          // Busy slot / daily limit (409/429 viewing.*) belong to the time.
          if (err.code.startsWith("viewing.")) {
            form.setError("when", { message: err.message });
            form.setFocus("when");
            return;
          }
          applyServerErrors(form, e, ["lead", "property", "location", "meeting_url", "notes"], errorMessage);
          const map: Record<string, "when" | "duration"> = { scheduled_at: "when", duration_minutes: "duration" };
          for (const [f, name] of Object.entries(map)) if (err.fieldError(f)) form.setError(name, { message: err.fieldError(f) });
        },
      },
    );
  });

  const noAgent = me.isSuccess && me.data == null;

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <FormErrorSummary errors={errors} />
      {noAgent && <Alert tone="warning" title={t("noAgent")} />}

      <Field label={t("lead")} name="lead" required error={errors.lead?.message} helper={tp("hint")}>
        <Controller
          control={control}
          name="lead"
          render={({ field }) => <LeadPicker orgId={orgId} value={field.value || null} onChange={(v) => field.onChange(v ?? "")} invalid={Boolean(errors.lead)} />}
        />
      </Field>

      <Field label={t("listing")} name="property" helper={t("listingHelper")}>
        <Controller
          control={control}
          name="property"
          render={({ field }) => (
            <Combobox
              value={field.value}
              selectedOptions={pickedListing ? [pickedListing] : []}
              onChange={(v) => {
                field.onChange(v);
                const o = listingOptions.find((x) => x.value === v);
                setPickedListing(o ? { value: o.value, label: o.label } : null);
              }}
              options={listingOptions}
              onSearchChange={setListingSearch}
              loading={listings.isFetching}
              placeholder={t("listingPlaceholder")}
              searchPlaceholder={t("listingSearch")}
              emptyText={t("noListings")}
              clearLabel={t("clearListing")}
            />
          )}
        />
      </Field>

      <div className="grid gap-4 sm:grid-cols-[1fr_10rem]">
        <Field label={t("when")} name="when" required error={errors.when?.message} helper={timeZone ? t("zoneHelper", { zone: formatZoneName(timeZone, locale) }) : undefined}>
          <Input type="datetime-local" {...register("when")} invalid={Boolean(errors.when)} lang={locale} />
        </Field>
        <Field label={t("duration")} name="duration">
          <Controller
            control={control}
            name="duration"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange} options={DURATIONS.map((m) => ({ value: String(m), label: t("minutes", { count: m }) }))} />
            )}
          />
        </Field>
      </div>

      <Field label={t("location")} name="location" error={errors.location?.message}>
        <Input {...register("location")} maxLength={300} placeholder={t("locationPlaceholder")} dir="auto" />
      </Field>
      <Field label={t("meetingUrl")} name="meeting_url" error={errors.meeting_url?.message} helper={t("meetingUrlHelper")}>
        <Input type="url" inputMode="url" dir="ltr" {...register("meeting_url")} invalid={Boolean(errors.meeting_url)} />
      </Field>
      <Field label={t("notes")} name="notes" helper={t("notesHelper")} error={errors.notes?.message}>
        <Textarea rows={3} maxLength={2000} dir="auto" {...register("notes")} />
      </Field>

      {/* UX-AUD-018 (owner): booking alone tells the client nothing; by default it also confirms, which does. */}
      <Checkbox label={t("tell")} description={t("tellHelper")} {...register("tell")} />

      <div className="flex justify-end gap-2 border-t border-default pt-4">
        <Button type="button" variant="secondary" onClick={onCancel}>
          {t("cancel")}
        </Button>
        <Button type="submit" loading={create.isPending} disabled={noAgent || me.isPending}>
          {t("submit")}
        </Button>
      </div>
    </form>
  );
}
