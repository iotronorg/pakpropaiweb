"use client";

/**
 * FE-PROP-003 form sections, shared by the wizard (one per step) and the edit
 * form (all on one page). Controlled through react-hook-form.
 */
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Controller, useWatch, type FieldError, type UseFormReturn } from "react-hook-form";
import { RadioGroup, Switch } from "@/components/ui/Choice";
import { Combobox, type ComboboxOption } from "@/components/ui/Combobox";
import { Field } from "@/components/ui/Field";
import { Input, Textarea } from "@/components/ui/Input";
import { AreaInput, MoneyInput } from "@/components/ui/MarketInputs";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { useAssignees } from "@/features/leads/api";
import { useSubtypeName } from "@/lib/labels";
import { useCan } from "@/lib/permissions/react";
import type { MarketConfig } from "@/lib/market/api";
import { useLocationSearch, type ListingTaxonomy, type LocationNode } from "./api";
import { ListingAttributes } from "./ListingAttributes";
import { CONSTRUCTION, FORM_CATEGORIES, FORM_PURPOSES, FURNISHED, priceTypeAfter, priceTypesFor, type ListingFormValues } from "./form";

type Form = UseFormReturn<ListingFormValues>;
type T = ReturnType<typeof useTranslations<"listings.form">>;
const NONE = "__none";

/** zod/server message → user text. Our zod messages are keys; server messages are shown as sent. */
export function useFieldError() {
  const t = useTranslations("listings.form.errors");
  return (err: FieldError | undefined): string | undefined => {
    if (!err) return undefined;
    const m = err.message ?? "";
    if (t.has(m as never)) return t(m as never);
    if (err.type === "server") return m;
    return t("invalid");
  };
}

function NumberField({ form, name, label, min, allowNegative = false }: { form: Form; name: "bedrooms" | "bathrooms" | "floor" | "total_floors" | "year_built" | "parking_spaces"; label: string; min?: number; allowNegative?: boolean }) {
  const msg = useFieldError();
  return (
    <Controller
      control={form.control}
      name={name}
      render={({ field, fieldState }) => (
        <Field label={label} name={name} error={msg(fieldState.error)}>
          <Input
            ref={field.ref}
            type="number"
            inputMode="numeric"
            min={allowNegative ? undefined : (min ?? 0)}
            step={1}
            value={field.value ?? ""}
            onBlur={field.onBlur}
            onChange={(e) => field.onChange(e.target.value === "" ? null : Number(e.target.value))}
          />
        </Field>
      )}
    />
  );
}

/* ── Type ─────────────────────────────────────────────────────────────── */

export function TypeSection({ form, taxonomy, rentPeriod }: { form: Form; taxonomy: ListingTaxonomy | undefined; rentPeriod: "month" | "year" }) {
  const t = useTranslations("listings");
  const f = useTranslations("listings.form");
  const subtypeName = useSubtypeName();
  const msg = useFieldError();
  const category = useWatch({ control: form.control, name: "category" });
  const purpose = useWatch({ control: form.control, name: "purpose" });
  const subtypes = taxonomy?.categories.find((c) => c.key === category)?.subtypes ?? [];
  return (
    <div className="space-y-5">
      <Controller
        control={form.control}
        name="purpose"
        render={({ field }) => (
          <Field label={f("purpose")} group required>
            <RadioGroup
              name="purpose"
              orientation="horizontal"
              value={field.value}
              onValueChange={(v) => {
                const current = form.getValues("price_type");
                const next = priceTypeAfter(field.value, v, current, rentPeriod);
                field.onChange(v);
                if (next !== current) form.setValue("price_type", next, { shouldDirty: true });
              }}
              options={FORM_PURPOSES.map((p) => ({ value: p, label: t(`purpose.${p}`) }))}
            />
          </Field>
        )}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Controller
          control={form.control}
          name="category"
          render={({ field }) => (
            <Field label={f("category")} required>
              <Select
                value={field.value}
                onValueChange={(v) => {
                  field.onChange(v);
                  form.setValue("subtype", null, { shouldDirty: true }); // a subtype belongs to one category
                }}
                options={FORM_CATEGORIES.map((c) => ({ value: c, label: t(`category.${c}`) }))}
              />
            </Field>
          )}
        />
        <Controller
          control={form.control}
          name="subtype"
          render={({ field, fieldState }) => (
            <Field label={f("subtype")} error={msg(fieldState.error)}>
              {taxonomy ? (
                <Select
                  value={field.value ?? NONE}
                  onValueChange={(v) => field.onChange(v === NONE ? null : v)}
                  options={[{ value: NONE, label: f("notSet") }, ...subtypes.map((s) => ({ value: s.key, label: subtypeName(s.key, s.label) }))]}
                />
              ) : (
                <Skeleton className="h-10 w-full" />
              )}
            </Field>
          )}
        />
      </div>
      <Controller
        control={form.control}
        name="title"
        render={({ field, fieldState }) => (
          <Field label={f("title")} name="title" required helper={f("titleHelp")} error={msg(fieldState.error)}>
            <Input {...field} maxLength={500} dir="auto" placeholder={purpose === "sale" ? f("titlePlaceholderSale") : f("titlePlaceholderRent")} />
          </Field>
        )}
      />
    </div>
  );
}

/* ── Location ─────────────────────────────────────────────────────────── */

const TYPED = "typed:";

/** "pk/punjab/lahore/dha" → "Punjab › Lahore" (parents only; slugs, so a readable approximation). */
export function placeTrail(path: string): string | undefined {
  const parts = path.split("/").slice(1, -1).map((p) => p.replace(/-/g, " ").replace(/\b\p{L}/gu, (c) => c.toUpperCase()));
  return parts.length ? parts.join(" › ") : undefined;
}

/**
 * Remote location picker with a "use what I typed" option: the hierarchy
 * (`locations/`) doesn't know every street or new society, and the backend
 * matches typed text later (location_id omitted / null).
 */
function LocationPicker({
  market,
  level,
  within,
  value,
  onPick,
  invalid,
  t,
}: {
  market: string;
  level?: "city";
  within?: string | null;
  value: { label: string; id: number | null; path?: string | null };
  onPick: (picked: { label: string; node: LocationNode | null }) => void;
  invalid?: boolean;
  t: T;
}) {
  const [q, setQ] = useState("");
  const search = useLocationSearch(q, market, level);
  const nodes = (search.data ?? []).filter((n) => (level ? true : n.level !== "city" && n.level !== "country" && n.level !== "region" && (!within || n.path.startsWith(`${within}/`))));
  const options: ComboboxOption[] = nodes.map((n) => ({ value: String(n.id), label: n.name, description: placeTrail(n.path) }));
  const typed = q.trim();
  if (typed.length >= 2 && !nodes.some((n) => n.name.toLowerCase() === typed.toLowerCase())) {
    // Label = the text itself, so the field shows it once chosen.
    options.push({ value: `${TYPED}${typed}`, label: typed, description: t("useTyped") });
  }
  const current = value.label ? (value.id != null ? String(value.id) : `${TYPED}${value.label}`) : null;
  return (
    <Combobox
      value={current}
      selectedOptions={current ? [{ value: current, label: value.label }] : []}
      options={options}
      onSearchChange={setQ}
      loading={search.isFetching}
      invalid={invalid}
      placeholder={t("pick")}
      searchPlaceholder={level ? t("searchCity") : t("searchArea")}
      emptyText={typed.length < 2 ? t("typeTwo") : t("noPlaces")}
      onChange={(v) => {
        if (!v) return onPick({ label: "", node: null });
        if (v.startsWith(TYPED)) return onPick({ label: v.slice(TYPED.length), node: null });
        const node = nodes.find((n) => String(n.id) === v) ?? null;
        onPick({ label: node?.name ?? v, node });
      }}
    />
  );
}

export function LocationSection({ form, market }: { form: Form; market: string }) {
  const f = useTranslations("listings.form");
  const msg = useFieldError();
  const [cityPath, setCityPath] = useState<string | null>(null);
  const city = useWatch({ control: form.control, name: "city" });
  const location = useWatch({ control: form.control, name: "location" });
  const locationId = useWatch({ control: form.control, name: "location_id" });
  const set = (name: "city" | "location" | "location_id", v: string | number | null) =>
    form.setValue(name, v as never, { shouldDirty: true, shouldValidate: form.formState.isSubmitted || Boolean(form.formState.errors[name]) });
  return (
    <div className="space-y-5">
      <Field label={f("city")} required error={msg(form.formState.errors.city)}>
        <LocationPicker
          t={f}
          market={market}
          level="city"
          value={{ label: city, id: null }}
          invalid={Boolean(form.formState.errors.city)}
          onPick={({ label, node }) => {
            set("city", label);
            setCityPath(node?.path ?? null);
            if (label !== city) {
              // A new city invalidates the chosen area.
              set("location", "");
              set("location_id", null);
            }
          }}
        />
      </Field>
      <Field label={f("area")} required helper={f("areaHelp")} error={msg(form.formState.errors.location)}>
        <LocationPicker
          t={f}
          market={market}
          within={cityPath}
          value={{ label: location, id: locationId }}
          invalid={Boolean(form.formState.errors.location)}
          onPick={({ label, node }) => {
            set("location", label);
            set("location_id", node?.id ?? null);
          }}
        />
      </Field>
      {location && locationId == null && <p className="text-sm text-muted">{f("typedNote")}</p>}
    </div>
  );
}

/* ── Details ──────────────────────────────────────────────────────────── */

export function DetailsSection({ orgId, form, taxonomy, market }: { orgId: string; form: Form; taxonomy: ListingTaxonomy | undefined; market?: MarketConfig & { isPending?: boolean } }) {
  const canChooseAgent = useCan("listings.manage_org");
  const f = useTranslations("listings.form");
  const msg = useFieldError();
  const category = useWatch({ control: form.control, name: "category" });
  const sizeUnit = useWatch({ control: form.control, name: "size.unit" });
  const land = category === "land";
  // The market's units (FBG-004), plus the saved one if the market doesn't list it.
  const units = market?.live ? Array.from(new Set([...market.areaUnits, ...(sizeUnit ? [sizeUnit] : [])])) : undefined;
  return (
    <div className="space-y-5">
      <Controller
        control={form.control}
        name="size"
        render={({ field, fieldState }) => (
          <Field label={f("size")} error={msg(fieldState.error ?? (fieldState.error as unknown as { value?: FieldError })?.value)}>
            <AreaInput value={field.value} onChange={field.onChange} onBlur={field.onBlur} unitLabel={f("unit")} units={units} />
          </Field>
        )}
      />
      {!land && (
        <div className="grid gap-4 sm:grid-cols-3">
          <NumberField form={form} name="bedrooms" label={f("bedrooms")} />
          <NumberField form={form} name="bathrooms" label={f("bathrooms")} />
          <NumberField form={form} name="parking_spaces" label={f("parking")} />
          <NumberField form={form} name="floor" label={f("floor")} allowNegative />
          <NumberField form={form} name="total_floors" label={f("totalFloors")} />
          <NumberField form={form} name="year_built" label={f("yearBuilt")} min={1800} />
        </div>
      )}
      {!land && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Controller
            control={form.control}
            name="furnished_status"
            render={({ field }) => (
              <Field label={f("furnished")}>
                <Select value={field.value ?? NONE} onValueChange={(v) => field.onChange(v === NONE ? null : v)} options={[{ value: NONE, label: f("notSet") }, ...FURNISHED.map((x) => ({ value: x, label: f(`furnishedOpt.${x}`) }))]} />
              </Field>
            )}
          />
          <Controller
            control={form.control}
            name="construction_status"
            render={({ field }) => (
              <Field label={f("construction")}>
                <Select value={field.value ?? NONE} onValueChange={(v) => field.onChange(v === NONE ? null : v)} options={[{ value: NONE, label: f("notSet") }, ...CONSTRUCTION.map((x) => ({ value: x, label: f(`constructionOpt.${x}`) }))]} />
              </Field>
            )}
          />
          <Controller
            control={form.control}
            name="pets_allowed"
            render={({ field }) => (
              <Field label={f("pets")}>
                <Select
                  value={field.value == null ? NONE : field.value ? "yes" : "no"}
                  onValueChange={(v) => field.onChange(v === NONE ? null : v === "yes")}
                  options={[{ value: NONE, label: f("notSet") }, { value: "yes", label: f("yes") }, { value: "no", label: f("no") }]}
                />
              </Field>
            )}
          />
        </div>
      )}
      <Controller
        control={form.control}
        name="amenities"
        render={({ field }) => (
          <Field label={f("amenities")} helper={f("amenitiesHelp")}>
            <Combobox
              multiple
              value={field.value}
              onChange={field.onChange}
              options={(taxonomy?.amenities ?? []).map((a) => ({ value: a.key, label: a.label }))}
              placeholder={f("pickAmenities")}
              searchPlaceholder={f("searchAmenities")}
              loading={!taxonomy}
            />
          </Field>
        )}
      />
      {canChooseAgent && <AgentField orgId={orgId} form={form} />}
      {market && <ListingAttributes form={form} market={market} />}
      <Controller
        control={form.control}
        name="description"
        render={({ field, fieldState }) => (
          <Field label={f("description")} name="description" helper={f("descriptionHelp")} error={msg(fieldState.error)}>
            <Textarea {...field} rows={6} dir="auto" maxLength={10000} />
          </Field>
        )}
      />
    </div>
  );
}

/**
 * The agent responsible for the listing, chosen by owners and admins from the organization's agents.
 * Some markets (UAE) publish a listing only when its agent has a licence number.
 */
function AgentField({ orgId, form }: { orgId: string; form: Form }) {
  const f = useTranslations("listings.form");
  const msg = useFieldError();
  const agents = useAssignees(orgId, true);
  return (
    <Controller
      control={form.control}
      name="assigned_agent"
      render={({ field, fieldState }) => {
        const rows = agents.data ?? [];
        // The saved agent may have left the team: keep the choice readable.
        const gone = field.value != null && agents.isSuccess && !rows.some((a) => a.id === field.value);
        return (
          <Field label={f("agent")} name="assigned_agent" helper={f("agentHelp")} error={msg(fieldState.error)}>
            {agents.isPending ? (
              <Skeleton className="h-10 w-full" />
            ) : (
              <Select
                value={field.value == null ? NONE : String(field.value)}
                onValueChange={(v) => field.onChange(v === NONE ? null : Number(v))}
                disabled={agents.isError}
                options={[
                  { value: NONE, label: f("notSet") },
                  ...rows.map((a) => ({ value: String(a.id), label: a.name })),
                  ...(gone || (agents.isError && field.value != null) ? [{ value: String(field.value), label: f("agentGone") }] : []),
                ]}
              />
            )}
          </Field>
        );
      }}
    />
  );
}

/* ── Price ────────────────────────────────────────────────────────────── */

export function PriceSection({ form, rentPeriod }: { form: Form; rentPeriod: "month" | "year" }) {
  const f = useTranslations("listings.form");
  const msg = useFieldError();
  const [purpose, currency, onRequest] = useWatch({ control: form.control, name: ["purpose", "currency", "price_on_request"] });
  const priceTypes = priceTypesFor(purpose, rentPeriod);
  const rent = purpose !== "sale";
  return (
    <div className="space-y-5">
      <Controller
        control={form.control}
        name="price_on_request"
        render={({ field }) => <Switch label={f("onRequest")} description={f("onRequestHelp")} checked={field.value} onCheckedChange={field.onChange} />}
      />
      {!onRequest && (
        <div className="grid gap-4 sm:grid-cols-2">
          <Controller
            control={form.control}
            name="price"
            render={({ field, fieldState }) => (
              <Field label={rent ? f("rent") : f("price")} name="price" error={msg(fieldState.error)} helper={f("priceHelp")}>
                <MoneyInput ref={field.ref} value={field.value} onChange={field.onChange} onBlur={field.onBlur} currency={currency} />
              </Field>
            )}
          />
          <Controller
            control={form.control}
            name="price_type"
            render={({ field, fieldState }) => (
              <Field label={f("priceType")} error={msg(fieldState.error)}>
                <Select value={field.value} onValueChange={field.onChange} options={(priceTypes.includes(field.value) ? priceTypes : [...priceTypes, field.value]).map((p) => ({ value: p, label: f(`priceTypeOpt.${p}`) }))} />
              </Field>
            )}
          />
        </div>
      )}
      <Controller
        control={form.control}
        name="price_negotiable"
        render={({ field }) => <Switch label={f("negotiable")} checked={field.value} onCheckedChange={field.onChange} />}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        {rent && (
          <Controller
            control={form.control}
            name="deposit"
            render={({ field, fieldState }) => (
              <Field label={f("deposit")} name="deposit" error={msg(fieldState.error)}>
                <MoneyInput ref={field.ref} value={field.value} onChange={field.onChange} onBlur={field.onBlur} currency={currency} showWords={false} />
              </Field>
            )}
          />
        )}
        <Controller
          control={form.control}
          name="service_charge"
          render={({ field, fieldState }) => (
            <Field label={f("serviceCharge")} name="service_charge" helper={f("serviceChargeHelp")} error={msg(fieldState.error)}>
              <MoneyInput ref={field.ref} value={field.value} onChange={field.onChange} onBlur={field.onBlur} currency={currency} showWords={false} />
            </Field>
          )}
        />
      </div>
    </div>
  );
}
