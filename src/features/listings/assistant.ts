"use client";

/**
 * FE-PROP-007 AI listing assistant (SCR-ORG-065) — backend T-3050
 * (`apps/properties/assistant_views.py`, `apps/ai/listing_assistant.py` @ pakpropai 0dc22d9).
 *
 *   GET  properties/{id}/ai/missing-info/            deterministic, no model, no flag
 *   POST properties/{id}/ai/describe/  {notes?, language?}  flag feature_listing_assistant, throttled
 *   POST properties/{id}/ai/extract/   {text?}       flag, throttled; no text = the saved description
 *
 * All three read the SAVED listing and save nothing: answers are drafts the
 * person accepts into the form and then saves with the normal PATCH.
 * 503 `ai.stopped` / `ai.unavailable` when no model can answer.
 */
import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { orgKey } from "@/lib/api/query-keys";
import type { WorkspaceOrgId } from "@/lib/session/types";
import { CONSTRUCTION, FURNISHED, sectionOfServerField, type FormSection, type ListingFormValues } from "./form";

/** Backend limits (MAX_NOTES, MAX_TEXT). */
export const ASSIST_MAX_NOTES = 2000;
export const ASSIST_MAX_TEXT = 5000;

export type MissingSeverity = "required" | "recommended" | "optional";
export type MissingGap = { field: string; label: string; severity: MissingSeverity; message: string; code?: string; params?: Record<string, unknown> };
export type MissingInfo = {
  listing_id: string;
  market: string | null;
  ready_to_publish: boolean;
  completeness_pct: number;
  missing: MissingGap[];
};

export type DescribeSentence = { text: string; sources: string[]; supported: boolean; problems: string[]; reasons: string[] };
export type DescribeResult = {
  listing_id: string;
  /** FBG-164: the draft's language; `title.language` is "en" when the plain fallback title replaced it. */
  language?: string;
  title: { text: string; language?: string; generated: string; supported: boolean; problems: string[]; reasons: string[] };
  description: string;
  sentences: DescribeSentence[];
  removed: number;
  sources: Record<string, string>;
  notice: string;
};

export type ExtractSuggestion = { field: string; value: unknown; current: unknown; quote: string };
export type ExtractResult = {
  listing_id: string;
  suggestions: ExtractSuggestion[];
  rejected: Array<{ field: string; reason: string }>;
  patch: Record<string, unknown>;
  notice: string;
};

export const assistantKeys = {
  missing: (orgId: WorkspaceOrgId, id: string) => orgKey(orgId, "listings", "assistant", id, "missing"),
};

const path = (id: string, action: string) => `/properties/${encodeURIComponent(id)}/ai/${action}/`;

/** `before`: make the saved listing current first (wizard autosave flush); its result doesn't stop the check. */
export function useMissingInfo(orgId: WorkspaceOrgId, id: string, enabled: boolean, before?: () => Promise<boolean>) {
  return useQuery<MissingInfo>({
    queryKey: assistantKeys.missing(orgId, id),
    queryFn: async ({ signal }) => {
      if (before) await before();
      return api.get<MissingInfo>(path(id, "missing-info"), { signal }).then((r) => r.data);
    },
    enabled: enabled && Boolean(id),
    staleTime: 0,
  });
}

export type DescribeInput = { notes: string; language: string };

export function useDescribeListing(id: string) {
  return useMutation({
    mutationFn: ({ notes, language }: DescribeInput) =>
      api.post<DescribeResult>(path(id, "describe"), { ...(notes.trim() ? { notes: notes.trim() } : {}), language }).then((r) => r.data),
  });
}

export function useExtractListing(id: string) {
  return useMutation({
    // Empty → {} so the backend reads the saved description.
    mutationFn: (text: string) =>
      api.post<ExtractResult>(path(id, "extract"), text.trim() ? { text: text.trim() } : {}).then((r) => r.data),
  });
}

/* ── Pure helpers ─────────────────────────────────────────────────────── */

/** Where a missing field is edited: a form section, the photos step, or nowhere yet (market attributes, FBG-004). */
export function sectionOfGap(field: string): FormSection | "photos" | null {
  if (field === "images") return "photos";
  if (field.startsWith("attributes.")) return null;
  return sectionOfServerField(field);
}

export const SEVERITIES: MissingSeverity[] = ["required", "recommended", "optional"];

const INT_FIELDS = ["bedrooms", "bathrooms", "parking_spaces", "floor", "total_floors", "year_built"] as const;

export type FormPatch = { [K in keyof ListingFormValues]?: ListingFormValues[K] };

/**
 * The form change one extract suggestion makes, or null when the form has no
 * place for it (market attributes — FBG-004; instalments) or the value
 * doesn't fit the form's rules. Amenities are added to the ones already ticked.
 */
export function suggestionToForm(s: ExtractSuggestion, values: ListingFormValues): FormPatch | null {
  const v = s.value;
  const isInt = (x: unknown): x is number => typeof x === "number" && Number.isInteger(x);
  if ((INT_FIELDS as readonly string[]).includes(s.field)) return isInt(v) ? { [s.field]: v } : null;
  switch (s.field) {
    case "pets_allowed":
      return typeof v === "boolean" ? { pets_allowed: v } : null;
    case "furnished_status":
      return (FURNISHED as readonly unknown[]).includes(v) ? { furnished_status: v as (typeof FURNISHED)[number] } : null;
    case "construction_status":
      return (CONSTRUCTION as readonly unknown[]).includes(v) ? { construction_status: v as (typeof CONSTRUCTION)[number] } : null;
    case "deposit":
      // The form only keeps a deposit for rentals (formToPayload clears it for sale).
      return typeof v === "number" && v >= 0 && values.purpose !== "sale" ? { deposit: v } : null;
    case "service_charge":
      return typeof v === "number" && v >= 0 ? { service_charge: v } : null;
    case "size": {
      const size = v as { value?: unknown; unit?: unknown } | null;
      return size && typeof size.value === "number" && size.value > 0 && typeof size.unit === "string"
        ? { size: { value: size.value, unit: size.unit } }
        : null;
    }
    case "amenities":
      return Array.isArray(v) && v.every((x) => typeof x === "string")
        ? { amenities: Array.from(new Set([...values.amenities, ...(v as string[])])) }
        : null;
    default:
      return null;
  }
}

/** True when the form already holds what the suggestion says (accepted, or typed meanwhile). */
export function suggestionApplied(s: ExtractSuggestion, values: ListingFormValues): boolean {
  const patch = suggestionToForm(s, values);
  if (!patch) return false;
  return Object.entries(patch).every(([k, val]) => JSON.stringify(values[k as keyof ListingFormValues]) === JSON.stringify(val));
}
