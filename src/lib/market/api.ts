"use client";

/**
 * FE-FOUND-011 market configuration from the API (FBG-004) — pakpropai@b25ddb2 apps/markets/views.py:
 *
 *   GET markets/{code}/   public, Cache-Control max-age=3600 →
 *     {code, name, status, default_currency, currencies[], currency_symbol, languages[], default_language,
 *      area_units[], default_area_unit, time_zones[], number_format: {grouping, price_words}, rent_period,
 *      rent_cheques, listing_schema: {fields: {key: spec}, additional}, licence: {required_for_publish,
 *      fields: [{kind, field, label, pattern, example}]}, disclaimers, phone: {country_code}}
 *   404 markets.not_found for an unknown code.
 *
 * `fallback.ts` stays as the value used while the request is in flight or when it fails, so formatting
 * never waits on the network; the API wins as soon as it answers.
 */
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { DEFAULT_MARKET, getMarketConventions, type MarketConventions, type NumberGrouping } from "./fallback";

export type AttributeSpec =
  | { type: "string"; label?: string; max_length?: number; pattern?: string }
  | { type: "integer" | "number"; label?: string; min?: number; max?: number }
  | { type: "boolean"; label?: string }
  | { type: "enum"; label?: string; values: string[] };

export type ListingSchema = { fields?: Record<string, AttributeSpec>; additional?: "reject" | "allow" };

export type LicenceField = { kind: "permit" | "agent" | "org" | string; field: string; label: string; pattern: string; example: string };

export type Market = {
  code: string;
  name: string;
  status: string;
  default_currency: string;
  currencies: string[];
  currency_symbol?: string;
  languages: string[];
  default_language: string;
  area_units: string[];
  default_area_unit: string;
  time_zones: string[];
  number_format: { grouping: NumberGrouping | string; price_words?: string };
  rent_period: "month" | "year" | string;
  rent_cheques: boolean;
  listing_schema: ListingSchema;
  licence: { required_for_publish: boolean; fields: LicenceField[] };
  disclaimers?: Record<string, string>;
  phone?: { country_code: string | null };
};

const HOUR = 60 * 60_000;

/** Market data is public and the same for everyone: keyed outside any workspace. */
export const marketKey = (code: string) => ["market", code.toUpperCase()] as const;

export function useMarket(code: string | null | undefined) {
  const c = (code || DEFAULT_MARKET).toUpperCase();
  return useQuery<Market>({
    queryKey: marketKey(c),
    queryFn: ({ signal }) => api.get<Market>(`/markets/${encodeURIComponent(c)}/`, { signal }).then((r) => r.data),
    staleTime: HOUR,
    gcTime: 2 * HOUR,
    retry: 1,
  });
}

export type MarketConfig = MarketConventions & {
  areaUnits: string[];
  currencies: string[];
  /** null until the API answers (no attribute rules are applied meanwhile). */
  schema: ListingSchema | null;
  licence: Market["licence"] | null;
  /** True once the values came from the API. */
  live: boolean;
};

/** API values over the fallback conventions. */
export function marketConfig(code: string | null | undefined, m: Market | undefined): MarketConfig {
  const base = getMarketConventions(m?.code ?? code);
  if (!m) return { ...base, areaUnits: [base.defaultAreaUnit], currencies: [base.currency], schema: null, licence: null, live: false };
  return {
    ...base,
    code: m.code as MarketConventions["code"],
    name: m.name || base.name,
    currency: m.default_currency || base.currency,
    defaultAreaUnit: m.default_area_unit || base.defaultAreaUnit,
    timeZone: m.time_zones?.[0] || base.timeZone,
    rentPeriod: m.rent_period === "year" ? "year" : "month",
    numberGrouping: m.number_format?.grouping === "lakh_crore" ? "lakh_crore" : "standard",
    areaUnits: m.area_units?.length ? m.area_units : [m.default_area_unit || base.defaultAreaUnit],
    currencies: m.currencies?.length ? m.currencies : [m.default_currency || base.currency],
    schema: m.listing_schema ?? {},
    licence: m.licence ?? null,
    live: true,
  };
}

export function useMarketConfig(code: string | null | undefined): MarketConfig & { isPending: boolean } {
  const q = useMarket(code);
  return { ...marketConfig(code, q.data), isPending: q.isPending };
}

/* ── Listing attributes (mirrors apps/markets/listing_schema.attribute_errors) ── */

export type AttributeValue = string | number | boolean | null;
export type AttributeError = "notInMarket" | "bool" | "enum" | "string" | "tooLong" | "pattern" | "number" | "integer" | "min" | "max";

const MAX_STRING = 500;

/** Error code for one value, or null. Empty ("" / null) is "unknown" and always allowed. */
export function attributeValueError(spec: AttributeSpec, value: AttributeValue | undefined): AttributeError | null {
  if (value == null || value === "") return null;
  switch (spec.type) {
    case "boolean":
      return typeof value === "boolean" ? null : "bool";
    case "enum":
      return spec.values.includes(String(value)) ? null : "enum";
    case "string": {
      if (typeof value !== "string") return "string";
      if (value.length > (spec.max_length ?? MAX_STRING)) return "tooLong";
      if (spec.pattern && !fullMatch(spec.pattern, value)) return "pattern";
      return null;
    }
    default: {
      if (typeof value !== "number" || !Number.isFinite(value)) return "number";
      if (spec.type === "integer" && !Number.isInteger(value)) return "integer";
      if (spec.min != null && value < spec.min) return "min";
      if (spec.max != null && value > spec.max) return "max";
      return null;
    }
  }
}

/** Python re.fullmatch; a pattern the browser can't compile is left to the server. */
function fullMatch(pattern: string, value: string): boolean {
  try {
    return new RegExp(`^(?:${pattern})$`).test(value);
  } catch {
    return true;
  }
}

export function attributeErrors(schema: ListingSchema | null, attributes: Record<string, AttributeValue | undefined>): Record<string, AttributeError> {
  if (!schema || !schema.fields) return {};
  const out: Record<string, AttributeError> = {};
  for (const [key, value] of Object.entries(attributes)) {
    const spec = schema.fields[key];
    if (!spec) {
      if ((schema.additional ?? "reject") === "reject" && value != null && value !== "") out[key] = "notInMarket";
      continue;
    }
    const e = attributeValueError(spec, value);
    if (e) out[key] = e;
  }
  return out;
}

/** Attribute keys the market's licence rules need before publishing (e.g. AE `rera_permit_number`). */
export function requiredAttributeKeys(licence: Market["licence"] | null): string[] {
  if (!licence?.required_for_publish) return [];
  return licence.fields.filter((f) => f.field.startsWith("attributes.")).map((f) => f.field.slice("attributes.".length));
}

/** The market's name in the reader's language; English keeps the market's own name. */
export function marketName(code: string, fallback: string, locale: string): string {
  if (locale === "en") return fallback;
  try {
    return new Intl.DisplayNames([locale], { type: "region", fallback: "none" }).of(code) ?? fallback;
  } catch {
    return fallback; // not a region code
  }
}

/** Licence kinds → our translated labels (`publicListing.licence.*`), for the one market that has rules. */
const AE_LICENCE_LABEL: Record<string, string> = { permit: "permit", agent: "brn", org: "orn" };

export function licenceLabelKey(market: string, kind: string): string | null {
  return market === "AE" && AE_LICENCE_LABEL[kind] ? `publicListing.licence.${AE_LICENCE_LABEL[kind]}` : null;
}
