"use client";

/**
 * FE-PROP-004 market details: the listing attributes the listing's market defines
 * (`markets/{code}/` → `listing_schema`), drawn from the schema — no field is hard-coded here.
 *
 * - boolean → Not set / Yes / No; enum → Not set + the values; string → text; integer/number → number.
 * - Labels: a translation under `listings.attributes.labels.<key>` when we have one, else the market's
 *   own label (backend, English), else the key in words. Enum values likewise.
 * - Licence: attribute keys the market's licence rules need before publishing are marked; when the
 *   rules are on, a note says which profile numbers (agent BRN, agency ORN) publishing also needs.
 * - Saved keys the schema doesn't know (market changed, old data) are listed read-only so they aren't
 *   silently dropped; the server decides whether they may stay.
 */
import { useLocale, useTranslations } from "next-intl";
import { Controller, useWatch, type UseFormReturn } from "react-hook-form";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { Alert } from "@/components/ui/Surface";
import { formatNumber, type AppLocale } from "@/lib/format";
import { licenceLabelKey, marketName, requiredAttributeKeys, type AttributeSpec, type LicenceField, type ListingSchema, type MarketConfig } from "@/lib/market/api";
import type { ListingFormValues } from "./form";

type Form = UseFormReturn<ListingFormValues>;
const NONE = "__none";

const words = (s: string) => s.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase());

/** Attribute labels and values in words — the same rules for the form and read-only views. */
export function useAttributeText() {
  const t = useTranslations("listings.attributes");
  const label = (key: string, spec?: AttributeSpec) =>
    t.has(`labels.${key}` as never) ? t(`labels.${key}` as never) : spec?.label || words(key);
  const valueLabel = (key: string, v: string) =>
    t.has(`values.${key}.${v}` as never) ? t(`values.${key}.${v}` as never) : t.has(`values.common.${v}` as never) ? t(`values.common.${v}` as never) : words(v);
  /** A saved value as text; null when there is nothing to show. */
  const value = (key: string, v: unknown, locale: AppLocale): string | null => {
    if (v == null || v === "") return null;
    if (typeof v === "boolean") return v ? t("yes") : t("no");
    if (typeof v === "number") return formatNumber(v, { locale });
    if (typeof v === "string") return valueLabel(key, v);
    return null; // objects/arrays aren't in any market schema
  };
  return { label, valueLabel, value };
}

/** Read-only market details: schema order first, then saved keys the schema doesn't name. */
export function AttributeFacts({ attributes, schema, locale }: { attributes: Record<string, unknown>; schema?: ListingSchema | null; locale: AppLocale }) {
  const text = useAttributeText();
  const fields = schema?.fields ?? {};
  const keys = [...Object.keys(fields).filter((k) => k in attributes), ...Object.keys(attributes).filter((k) => !(k in fields))];
  const rows = keys.map((k) => [k, text.label(k, fields[k]), text.value(k, attributes[k], locale)] as const).filter(([, , v]) => v !== null);
  if (rows.length === 0) return null;
  return (
    <dl className="grid gap-x-6 gap-y-2 text-sm sm:grid-cols-2">
      {rows.map(([k, label, v]) => (
        <div key={k}>
          <dt className="text-muted">{label}</dt>
          <dd className="text-default">
            <bdi>{v}</bdi>
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function ListingAttributes({ form, market }: { form: Form; market: MarketConfig & { isPending?: boolean } }) {
  const t = useTranslations("listings.attributes");
  const root = useTranslations();
  const locale = useLocale() as AppLocale;
  const { label, valueLabel } = useAttributeText();
  const values = useWatch({ control: form.control, name: "attributes" }) ?? {};

  if (!market.live) {
    return market.isPending ? (
      <div className="space-y-2" aria-busy="true">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-9 w-full" />
      </div>
    ) : null; // market config unavailable: nothing to draw; the server still validates
  }
  const fields = Object.entries(market.schema?.fields ?? {});
  const required = new Set(requiredAttributeKeys(market.licence));
  const unknown = Object.keys(values).filter((k) => !(market.schema?.fields ?? {})[k] && values[k] != null && values[k] !== "");
  const licenceProfiles = market.licence?.required_for_publish ? market.licence.fields.filter((f) => !f.field.startsWith("attributes.")) : [];
  if (fields.length === 0 && unknown.length === 0) return null;
  const name = marketName(market.code, market.name, locale);
  const licenceLabel = (f: LicenceField) => {
    const key = licenceLabelKey(market.code, f.kind);
    return locale !== "en" && key && root.has(key as never) ? root(key as never) : f.label;
  };

  return (
    <fieldset className="space-y-4 rounded-card border border-default p-4">
      <legend className="px-1 text-sm font-medium text-default">{t("title", { market: name })}</legend>
      <p className="text-sm text-muted">{t("body")}</p>
      {licenceProfiles.length > 0 && (
        <Alert tone="info" title={t("licenceTitle", { market: name })}>
          {t("licenceBody", { items: licenceProfiles.map(licenceLabel).join(" · ") })}
        </Alert>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map(([key, spec]) => (
          <AttributeField
            key={key}
            form={form}
            name={key}
            spec={spec}
            label={label(key, spec)}
            valueLabel={(v) => valueLabel(key, v)}
            required={required.has(key)}
            example={market.licence?.fields.find((f) => f.field === `attributes.${key}`)?.example}
          />
        ))}
      </div>
      {unknown.length > 0 && (
        <div className="text-sm">
          <p className="font-medium text-default">{t("unknownTitle")}</p>
          <p className="text-muted">{t("unknownBody")}</p>
          <dl className="mt-1 grid gap-1 sm:grid-cols-2">
            {unknown.map((k) => (
              <div key={k} className="flex gap-2">
                <dt className="text-muted">{label(k)}</dt>
                <dd className="text-default"><bdi>{String(values[k])}</bdi></dd>
              </div>
            ))}
          </dl>
        </div>
      )}
    </fieldset>
  );
}

function AttributeField({
  form,
  name,
  spec,
  label,
  valueLabel,
  required,
  example,
}: {
  form: Form;
  name: string;
  spec: AttributeSpec;
  label: string;
  valueLabel: (v: string) => string;
  required: boolean;
  example?: string;
}) {
  const t = useTranslations("listings.attributes");
  const path = `attributes.${name}` as const;
  return (
    <Controller
      control={form.control}
      name={path as "attributes"}
      render={({ field, fieldState }) => {
        const value = field.value as unknown as string | number | boolean | null | undefined;
        const err = fieldState.error;
        const message = !err
          ? undefined
          : err.type === "server"
            ? err.message
            : errorText(t, err.message ?? "", spec);
        const helper = required ? t("requiredToPublish", { example: example ?? "" }) : helperText(t, spec);
        const fieldLabel = required ? `${label} · ${t("requiredShort")}` : label;
        if (spec.type === "boolean" || spec.type === "enum") {
          const options =
            spec.type === "boolean"
              ? [{ value: NONE, label: t("notSet") }, { value: "yes", label: t("yes") }, { value: "no", label: t("no") }]
              : [{ value: NONE, label: t("notSet") }, ...spec.values.map((v) => ({ value: v, label: valueLabel(v) }))];
          const current = value == null || value === "" ? NONE : spec.type === "boolean" ? (value ? "yes" : "no") : String(value);
          return (
            <Field label={fieldLabel} name={path} helper={helper} error={message}>
              <Select
                value={current}
                onValueChange={(v) => field.onChange(v === NONE ? null : spec.type === "boolean" ? v === "yes" : v)}
                options={options}
              />
            </Field>
          );
        }
        const numeric = spec.type === "integer" || spec.type === "number";
        return (
          <Field label={fieldLabel} name={path} helper={helper} error={message}>
            <Input
              ref={field.ref}
              type={numeric ? "number" : "text"}
              inputMode={spec.type === "integer" ? "numeric" : spec.type === "number" ? "decimal" : undefined}
              step={spec.type === "integer" ? 1 : spec.type === "number" ? "any" : undefined}
              min={numeric ? spec.min : undefined}
              max={numeric ? spec.max : undefined}
              maxLength={spec.type === "string" ? spec.max_length : undefined}
              dir={spec.type === "string" && spec.pattern ? "ltr" : "auto"}
              value={value == null ? "" : String(value)}
              onBlur={field.onBlur}
              onChange={(e) => {
                const raw = e.target.value;
                field.onChange(numeric ? (raw === "" ? null : Number(raw)) : raw === "" ? null : raw);
              }}
            />
          </Field>
        );
      }}
    />
  );
}

type T = ReturnType<typeof useTranslations<"listings.attributes">>;

function helperText(t: T, spec: AttributeSpec): string | undefined {
  if (spec.type === "integer" || spec.type === "number") {
    if (spec.min != null && spec.max != null) return t("range", { min: formatNumber(spec.min), max: formatNumber(spec.max) });
    if (spec.min != null) return t("atLeast", { min: formatNumber(spec.min) });
  }
  return undefined;
}

function errorText(t: T, code: string, spec: AttributeSpec): string {
  const c = code.replace(/^attr\./, "");
  const min = "min" in spec && spec.min != null ? formatNumber(spec.min) : "";
  const max = "max" in spec && spec.max != null ? formatNumber(spec.max) : "";
  const maxLength = spec.type === "string" ? formatNumber(spec.max_length ?? 500) : "";
  return t.has(`errors.${c}` as never) ? t(`errors.${c}` as never, { min, max, maxLength } as never) : t("errors.invalid");
}
