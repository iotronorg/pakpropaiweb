/**
 * FE-PROP-003 listing form model, shared by the wizard (SCR-ORG-061) and the
 * edit form (SCR-ORG-063). Client rules mirror the backend
 * (PropertyCreateSerializer, Property.v2_errors @ pakpropai 0dc22d9); the
 * server still has the last word and its 400 fields map back onto these names.
 * Market attributes (FE-PROP-004) are validated against the market's listing schema
 * (`markets/{code}/`), read through a getter so the schema can arrive after the form mounts.
 */
import { z } from "zod";
import { attributeErrors, type AttributeValue, type ListingSchema } from "@/lib/market/api";
import type { ListingDetail } from "./api";

export const FORM_PURPOSES = ["sale", "rent_long", "rent_short", "lease_commercial"] as const;
export const FORM_CATEGORIES = ["residential", "commercial", "industrial", "land", "hospitality"] as const;
export const FURNISHED = ["furnished", "semi_furnished", "unfurnished"] as const;
export const CONSTRUCTION = ["ready", "under_construction", "builder"] as const;
export const PRICE_TYPES = ["total", "per_month", "per_year", "per_sqm"] as const;
const PERIODIC = ["per_month", "per_year"];

type PriceType = (typeof PRICE_TYPES)[number];

/**
 * Price types that make sense for a purpose, the market's usual one first (rents are quoted per year
 * in the UAE). The backend refuses periodic prices for sale, and won't publish a long-term rent that
 * isn't per month or per year.
 */
export function priceTypesFor(purpose: string, rentPeriod: "month" | "year" = "month"): PriceType[] {
  if (purpose === "sale") return ["total", "per_sqm"];
  if (purpose === "rent_short") return ["per_month", "per_year", "total"]; // short stays aren't quoted per year anywhere
  const periods: PriceType[] = rentPeriod === "year" ? ["per_year", "per_month"] : ["per_month", "per_year"];
  return purpose === "rent_long" ? periods : [...periods, "total"];
}

/** The price type after the purpose changes: kept when it still fits, else the market's usual one. */
export function priceTypeAfter(from: string, to: string, current: PriceType, rentPeriod: "month" | "year"): PriceType {
  const types = priceTypesFor(to, rentPeriod);
  // "Total" from a sale says nothing about how the rent is paid.
  if (from === "sale" && to !== "sale") return types[0];
  return types.includes(current) ? current : types[0];
}

const count = z.number().int().min(0).max(32767).nullable();
const maxYear = new Date().getFullYear() + 10;

// A Controller for an unset attribute registers `undefined`: unset, like null / "".
const attributeValue = z.union([z.string(), z.number(), z.boolean(), z.null(), z.undefined()]);

/**
 * The form schema. `getAttributeSchema` returns the market's listing schema when known (null: no
 * attribute rules yet — the server still checks).
 */
export function makeListingFormSchema(getAttributeSchema: () => ListingSchema | null = () => null) {
  return z
  .object({
    purpose: z.enum(FORM_PURPOSES),
    category: z.enum(FORM_CATEGORIES),
    subtype: z.string().nullable(),
    title: z.string().trim().min(1, "required").max(500, "tooLong"),
    description: z.string().max(10000, "tooLong"),
    city: z.string().trim().min(1, "required").max(100, "tooLong"),
    location: z.string().trim().min(1, "required").max(300, "tooLong"),
    /** Matched hierarchy node; null = typed text (the server matches it later). */
    location_id: z.number().int().nullable(),
    size: z.object({ value: z.number().positive("positive").nullable(), unit: z.string() }),
    bedrooms: count,
    bathrooms: count,
    floor: z.number().int().min(-10).max(300).nullable(),
    total_floors: z.number().int().min(0).max(300).nullable(),
    year_built: z.number().int().min(1800, "year").max(maxYear, "year").nullable(),
    parking_spaces: count,
    furnished_status: z.enum(FURNISHED).nullable(),
    construction_status: z.enum(CONSTRUCTION).nullable(),
    pets_allowed: z.boolean().nullable(),
    amenities: z.array(z.string()).max(60),
    price: z.number().positive("positive").nullable(),
    currency: z.string().length(3),
    price_type: z.enum(PRICE_TYPES),
    price_negotiable: z.boolean(),
    price_on_request: z.boolean(),
    deposit: z.number().min(0).nullable(),
    service_charge: z.number().min(0).nullable(),
    assigned_agent: z.number().int().nullable(),
    attributes: z.record(z.string(), attributeValue),
  })
  .superRefine((v, ctx) => {
    if (v.floor != null && v.total_floors != null && v.floor > v.total_floors)
      ctx.addIssue({ code: "custom", path: ["floor"], message: "floorAboveTotal" });
    if (v.purpose === "sale" && PERIODIC.includes(v.price_type))
      ctx.addIssue({ code: "custom", path: ["price_type"], message: "salePeriodic" });
    for (const [key, code] of Object.entries(attributeErrors(getAttributeSchema(), v.attributes)))
      ctx.addIssue({ code: "custom", path: ["attributes", key], message: `attr.${code}` });
  });
}

/** Without market rules (tests, callers that only need the shape). */
export const listingFormSchema = makeListingFormSchema();

export type ListingFormValues = z.input<typeof listingFormSchema>;

/** Field → section, for step validation, "go to" links and error routing. */
export const SECTION_FIELDS = {
  type: ["purpose", "category", "subtype", "title"],
  location: ["city", "location", "location_id"],
  details: [
    "description", "size", "bedrooms", "bathrooms", "floor", "total_floors", "year_built",
    "parking_spaces", "furnished_status", "construction_status", "pets_allowed", "amenities", "attributes", "assigned_agent",
  ],
  price: ["price", "currency", "price_type", "price_negotiable", "price_on_request", "deposit", "service_charge"],
} as const satisfies Record<string, ReadonlyArray<keyof ListingFormValues>>;
export type FormSection = keyof typeof SECTION_FIELDS;
export const FORM_SECTIONS = Object.keys(SECTION_FIELDS) as FormSection[];
export const FORM_FIELDS = Object.values(SECTION_FIELDS).flat() as Array<keyof ListingFormValues>;

/** Backend field name (400 `fields`, publish problems) → form field + section. `attributes.<key>` stays dotted. */
export function sectionOfServerField(field: string): FormSection | null {
  const name = field === "size_value" || field === "size_unit" ? "size" : field.startsWith("attributes.") ? "attributes" : field;
  for (const s of FORM_SECTIONS) if ((SECTION_FIELDS[s] as readonly string[]).includes(name)) return s;
  return null;
}
export function formFieldOfServerField(field: string): keyof ListingFormValues | null {
  if (/^attributes\.[a-z][a-z0-9_]*$/.test(field)) return field as keyof ListingFormValues; // a dotted form path
  const name = field === "size_value" || field === "size_unit" ? "size" : field;
  return (FORM_FIELDS as string[]).includes(name) ? (name as keyof ListingFormValues) : null;
}

/**
 * Server field errors as the form names them: a nested `attributes` error is also reported per key
 * (`attributes.<key>`, see lib/api/errors) — keep only the per‑key ones so the message isn't shown twice.
 */
export function dedupeAttributeErrors(fields: Record<string, string[]>): Record<string, string[]> {
  if (!Object.keys(fields).some((k) => k.startsWith("attributes."))) return fields;
  const { attributes: _whole, ...rest } = fields;
  void _whole;
  return rest;
}

export function emptyListingForm(market: { currency: string; defaultAreaUnit: string; rentPeriod: "month" | "year" }): ListingFormValues {
  return {
    purpose: "sale", category: "residential", subtype: null, title: "", description: "",
    city: "", location: "", location_id: null,
    size: { value: null, unit: market.defaultAreaUnit },
    bedrooms: null, bathrooms: null, floor: null, total_floors: null, year_built: null, parking_spaces: null,
    furnished_status: null, construction_status: null, pets_allowed: null, amenities: [],
    price: null, currency: market.currency, price_type: "total", price_negotiable: false, price_on_request: false,
    deposit: null, service_charge: null, assigned_agent: null, attributes: {},
  };
}

const num = (v: unknown): number | null => (v == null || v === "" ? null : Number.isFinite(Number(v)) ? Number(v) : null);
const oneOf = <T extends string>(list: readonly T[], v: unknown): T | null => (list.includes(v as T) ? (v as T) : null);

export function listingToForm(d: ListingDetail, fallback: ListingFormValues): ListingFormValues {
  return {
    purpose: oneOf(FORM_PURPOSES, d.purpose) ?? fallback.purpose,
    category: oneOf(FORM_CATEGORIES, d.category) ?? fallback.category,
    subtype: d.subtype ?? null,
    title: d.title ?? "",
    description: d.description ?? "",
    city: d.city ?? "",
    location: d.location ?? "",
    location_id: d.location_ref?.id ?? null,
    size: { value: num(d.size_value), unit: d.size_unit ?? fallback.size.unit },
    bedrooms: num(d.bedrooms),
    bathrooms: num(d.bathrooms),
    floor: num(d.floor),
    total_floors: num(d.total_floors),
    year_built: num(d.year_built),
    parking_spaces: num(d.parking_spaces),
    furnished_status: oneOf(FURNISHED, d.furnished_status),
    construction_status: oneOf(CONSTRUCTION, d.construction_status),
    pets_allowed: d.pets_allowed ?? null,
    amenities: d.amenities ?? [],
    price: num(d.price),
    currency: d.currency || fallback.currency,
    price_type: oneOf(PRICE_TYPES, d.price_type) ?? "total",
    price_negotiable: Boolean(d.price_negotiable),
    price_on_request: Boolean(d.price_on_request),
    deposit: num(d.deposit),
    service_charge: num(d.service_charge),
    assigned_agent: d.assigned_agent ?? null,
    attributes: { ...(d.attributes ?? {}) },
  };
}

export type ListingPayload = Record<string, unknown>;

/** Form values → backend body (v2 names only). */
export function formToPayload(v: ListingFormValues): ListingPayload {
  const rent = v.purpose !== "sale";
  return {
    purpose: v.purpose,
    category: v.category,
    subtype: v.subtype || null,
    title: v.title.trim(),
    description: v.description,
    city: v.city.trim(),
    location: v.location.trim(),
    location_id: v.location_id,
    size_value: v.size.value,
    size_unit: v.size.value == null ? null : v.size.unit,
    bedrooms: v.bedrooms,
    bathrooms: v.bathrooms,
    floor: v.floor,
    total_floors: v.total_floors,
    year_built: v.year_built,
    parking_spaces: v.parking_spaces,
    furnished_status: v.furnished_status,
    construction_status: v.construction_status,
    pets_allowed: v.pets_allowed,
    amenities: v.amenities,
    price: v.price_on_request ? null : v.price,
    currency: v.currency,
    price_type: v.price_type,
    price_negotiable: v.price_negotiable,
    price_on_request: v.price_on_request,
    deposit: rent ? v.deposit : null,
    service_charge: v.service_charge,
    assigned_agent: v.assigned_agent,
    attributes: cleanAttributes(v.attributes),
  };
}

/** Unknown values ("" / null) are left out: the backend replaces the whole object, so leaving a key out clears it. */
export function cleanAttributes(a: Record<string, AttributeValue | undefined> | undefined): Record<string, AttributeValue> {
  return Object.fromEntries(Object.entries(a ?? {}).filter(([, v]) => v != null && v !== "")) as Record<string, AttributeValue>;
}

/** Keys whose value differs (deep compare by JSON). */
export function payloadDiff(next: ListingPayload, saved: ListingPayload): ListingPayload {
  const out: ListingPayload = {};
  for (const [k, val] of Object.entries(next)) if (JSON.stringify(val) !== JSON.stringify(saved[k])) out[k] = val;
  return out;
}

/**
 * Payload of only the fields that pass the client rules — autosave must not
 * send a half-typed invalid value (it would 400 the whole PATCH).
 */
export function validPayload(v: ListingFormValues): ListingPayload {
  const payload = formToPayload(v);
  const result = listingFormSchema.safeParse(v);
  if (result.success) return payload;
  for (const issue of result.error.issues) {
    const field = String(issue.path[0]);
    if (field === "size") {
      delete payload.size_value;
      delete payload.size_unit;
    } else delete payload[field];
    if (field === "location" || field === "city") delete payload.location_id;
  }
  return payload;
}
