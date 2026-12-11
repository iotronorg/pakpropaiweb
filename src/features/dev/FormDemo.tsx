"use client";

/** Gallery demo of the input family + form wiring (FE-FOUND-009). No API calls. */
import { useState } from "react";
import { Controller } from "react-hook-form";
import { z } from "zod";
import { Button } from "@/components/ui/Button";
import { Checkbox, RadioGroup, Switch } from "@/components/ui/Choice";
import { Field } from "@/components/ui/Field";
import { Input, Textarea } from "@/components/ui/Input";
import { AreaInput, MoneyInput, PhoneInput } from "@/components/ui/MarketInputs";
import { Select } from "@/components/ui/Select";
import { ApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { isPlausiblePhone } from "@/lib/format/phone";
import { applyServerErrors, FormErrorSummary, useZodForm } from "@/lib/forms";

const schema = z.object({
  title: z.string().min(5, "Use at least 5 characters"),
  purpose: z.string().min(1, "Choose a purpose"),
  type: z.string().min(1, "Choose a property type"),
  price: z.number({ error: "Enter a price" }).positive("Enter a price"),
  size: z.object({ value: z.number({ error: "Enter the size" }).positive("Enter the size"), unit: z.string() }),
  phone: z.string().refine((v) => isPlausiblePhone(v), "Enter a valid phone number"),
  description: z.string().max(500, "Keep it under 500 characters"),
  verifiedOnly: z.boolean(),
});

const LABELS = { title: "Title", purpose: "Purpose", type: "Property type", price: "Price", "size.value": "Size", phone: "Contact phone", description: "Description" };

export function FormDemo() {
  const errorMessage = useErrorMessage();
  const [autoAssign, setAutoAssign] = useState(true);
  const form = useZodForm(schema, {
    defaultValues: { title: "", purpose: "", type: "", price: null as unknown as number, size: { value: null as unknown as number, unit: "marla" }, phone: "", description: "", verifiedOnly: false },
  });
  const { register, control, handleSubmit, formState, reset } = form;
  const e = formState.errors;

  return (
    <form
      noValidate
      className="grid gap-4 md:grid-cols-2"
      onSubmit={handleSubmit(async () => {
        // Simulate a 400 from the API to show server error mapping.
        await new Promise((r) => setTimeout(r, 500));
        applyServerErrors(
          form,
          new ApiError({ status: 400, code: "validation_error", message: "Invalid input.", fields: { title: ["A listing with this title already exists."], listing_ref: ["Reference is locked."] } }),
          ["title", "purpose", "type", "price", "phone", "description"],
          errorMessage,
        );
      })}
    >
      <div className="md:col-span-2">
        <FormErrorSummary errors={e} labels={LABELS} />
      </div>
      <Field name="title" label="Title" required helper="Shown to clients on the listing page" error={e.title?.message}>
        <Input placeholder="e.g. 10 marla house, DHA Phase 6" {...register("title")} />
      </Field>
      <Field name="type" label="Property type" required error={e.type?.message}>
        <Controller
          control={control}
          name="type"
          render={({ field }) => (
            <Select
              value={field.value || undefined}
              onValueChange={field.onChange}
              placeholder="Choose type"
              options={[{ value: "house", label: "House" }, { value: "flat", label: "Flat" }, { value: "plot", label: "Plot" }]}
            />
          )}
        />
      </Field>
      <Field name="price" label="Price" required error={e.price?.message}>
        <Controller control={control} name="price" render={({ field }) => <MoneyInput currency="PKR" value={field.value ?? null} onChange={field.onChange} onBlur={field.onBlur} ref={field.ref} />} />
      </Field>
      <Field name="size.value" label="Size" required error={e.size?.value?.message}>
        <Controller
          control={control}
          name="size"
          render={({ field }) => (
            <AreaInput value={{ value: field.value.value ?? null, unit: field.value.unit }} onChange={(v) => field.onChange(v)} onBlur={field.onBlur} ref={field.ref} />
          )}
        />
      </Field>
      <Field name="phone" label="Contact phone" required helper="Clients reach you on WhatsApp" error={e.phone?.message}>
        <Controller control={control} name="phone" render={({ field }) => <PhoneInput defaultCountry="PK" value={field.value} onChange={field.onChange} onBlur={field.onBlur} ref={field.ref} />} />
      </Field>
      <Field group label="Purpose" required error={e.purpose?.message}>
        <Controller
          control={control}
          name="purpose"
          render={({ field }) => (
            <RadioGroup
              name="purpose"
              orientation="horizontal"
              value={field.value}
              onValueChange={field.onChange}
              onBlur={field.onBlur}
              options={[{ value: "sale", label: "For sale" }, { value: "rent_long", label: "For rent", description: "Long term" }]}
            />
          )}
        />
      </Field>
      <Field name="description" label="Description" className="md:col-span-2" error={e.description?.message}>
        <Textarea rows={3} {...register("description")} />
      </Field>
      <div className="md:col-span-2">
        <Checkbox label="Only show to verified buyers" description="Unverified enquiries go to the review queue" {...register("verifiedOnly")} />
        <Switch label="Auto-assign new leads" description="Leads go to the next available agent" checked={autoAssign} onCheckedChange={setAutoAssign} />
      </div>
      <Field name="ref" label="Reference (read-only)">
        <Input readOnly value="LST-2026-00412" />
      </Field>
      <Field name="disabled" label="Disabled">
        <Input disabled placeholder="Not editable" />
      </Field>
      <div className="flex gap-2 md:col-span-2">
        <Button type="submit" loading={formState.isSubmitting}>
          Save listing
        </Button>
        <Button variant="secondary" onClick={() => reset()}>
          Reset
        </Button>
      </div>
    </form>
  );
}
