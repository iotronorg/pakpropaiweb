"use client";

/**
 * FE-ORG-002 organization settings (SCR-ORG-100 profile + licensing, SCR-ORG-101 branding, SCR-ORG-104
 * features) against pakpropai@b25ddb2 apps/organizations:
 *
 *   GET/PATCH organizations/me/             OrganizationDetailSerializer. Account type developer/admin only
 *                                            (else 403) and it resolves the active organization **only if
 *                                            the caller owns it**, else the caller's first owned organization,
 *                                            else 404 (FBG-072). PATCH is JSON or multipart (`logo`); the
 *                                            owner may also write plan/is_active/org_type/country (FBG-073) —
 *                                            this page never sends them. `license_number` is format-checked
 *                                            per market (apps/markets/licensing.format_problem).
 *   GET/PATCH organizations/me/config/      {features: {key: bool}, overrides[], allowed_keys[],
 *                                            platform_only_keys[]}; PATCH {key: bool} → {features}; a
 *                                            platform-only key can't be switched on (400). Developer/admin
 *                                            account type + owner/org admin of the active org (FBG-072).
 *   DELETE organizations/me/config/{key}/   back to the platform default.
 *   GET/PUT organizations/me/theme/         {primary_color, secondary_color, accent_color, logo_url,
 *                                            updated_at}; owner/org admin of the active org (membership).
 *                                            GET answers the platform defaults (no updated_at) until saved.
 */
import { useMutation, useQuery, useQueryClient, type UseMutationResult } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { toApiError } from "@/lib/api/errors";
import { orgKey } from "@/lib/api/query-keys";
import { SESSION_QUERY_KEY } from "@/lib/session/use-session";
import type { WorkspaceOrgId } from "@/lib/session/types";

/* ── Profile ─────────────────────────────────────────────────────────────── */

export const LANGUAGES = ["en", "ar", "ur", "fr", "zh", "es"] as const;
export const MEASUREMENT_SYSTEMS = ["pk_traditional", "imperial", "metric"] as const;
export const NAME_MAX = 200;
export const CITY_MAX = 100;
export const PHONE_MAX = 20;
export const LICENCE_MAX = 50;
export const LOGO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const MAX_LOGO_BYTES = 10 * 1024 * 1024; // settings.IMAGE_MAX_BYTES
// eslint-disable-next-line design-system/no-raw-styles -- the backend's default report colour (data sent to the API), not styling
export const DEFAULT_REPORT_COLOR = "#1B4F72";

export type OrgProfile = {
  id: string;
  name: string;
  slug: string;
  org_type: string;
  plan: string;
  phone: string;
  email: string;
  website: string;
  logo: string | null;
  brand_color: string;
  country: string;
  language: string;
  measurement_system: string;
  city: string;
  address: string;
  license_number: string;
  is_active: boolean;
  is_verified: boolean;
  agent_count?: number;
  lead_count?: number;
  property_count?: number;
  created_at?: string;
  updated_at?: string;
};

/**
 * Why the profile can't be edited here:
 * - `account`: not an owner or admin of the active organization (403, FBG-072);
 * - `owner`:   no organization, or the backend answered another one (never shown or edited).
 */
export type ProfileBlock = "account" | "owner";
export type ProfileResult = { profile: OrgProfile } | { blocked: ProfileBlock };

export const orgSettingsKeys = {
  profile: (orgId: WorkspaceOrgId) => orgKey(orgId, "settings", "profile"),
  features: (orgId: WorkspaceOrgId) => orgKey(orgId, "settings", "features"),
  theme: (orgId: WorkspaceOrgId) => orgKey(orgId, "settings", "theme"),
};

/**
 * `organizations/me/` for the route organization, for its owners and admins (FBG-072). Guard: an answer for
 * another organization is never shown or edited.
 */
export function useOrgProfile(orgId: WorkspaceOrgId) {
  return useQuery<ProfileResult>({
    queryKey: orgSettingsKeys.profile(orgId),
    queryFn: async ({ signal }) => {
      try {
        const data = (await api.get<OrgProfile>("/organizations/me/", { signal })).data;
        return data.id === orgId ? { profile: data } : { blocked: "owner" };
      } catch (e) {
        const err = toApiError(e);
        if (err.status === 403) return { blocked: "account" };
        if (err.status === 404) return { blocked: "owner" };
        throw e;
      }
    },
  });
}

/** Fields this page edits. Never plan, is_active, org_type, country, admin_user, is_verified (FBG-073). */
export const PROFILE_FIELDS = ["name", "phone", "email", "website", "city", "address", "language", "measurement_system", "brand_color", "license_number"] as const;
export type ProfileField = (typeof PROFILE_FIELDS)[number];
export type OrgProfileDraft = Record<ProfileField, string>;

export function toOrgProfileDraft(p: OrgProfile): OrgProfileDraft {
  return {
    name: p.name ?? "",
    phone: p.phone ?? "",
    email: p.email ?? "",
    website: p.website ?? "",
    city: p.city ?? "",
    address: p.address ?? "",
    language: p.language || "en",
    measurement_system: p.measurement_system || "metric",
    brand_color: (p.brand_color || DEFAULT_REPORT_COLOR).toUpperCase(),
    license_number: p.license_number ?? "",
  };
}

/** What a field is sent as: trimmed; phone without spaces/dashes; website with a scheme; colour upper-case. */
export function cleanProfileValue(k: ProfileField, v: string): string {
  const s = v.trim();
  if (k === "phone") return s.replace(/[\s-]/g, "");
  if (k === "website") return s && !/^https?:\/\//i.test(s) ? `https://${s}` : s;
  if (k === "brand_color") return s.toUpperCase();
  return s;
}

/** Changed fields only, cleaned. */
export function profileDiff(saved: OrgProfile, draft: OrgProfileDraft, fields: readonly ProfileField[] = PROFILE_FIELDS): Partial<OrgProfileDraft> {
  const before = toOrgProfileDraft(saved);
  const out: Partial<OrgProfileDraft> = {};
  for (const k of fields) {
    const v = cleanProfileValue(k, draft[k]);
    if (v !== cleanProfileValue(k, before[k])) out[k] = v;
  }
  return out;
}

export type ProfileProblem = "required" | "tooLong" | "phone" | "email" | "website" | "color" | "licence";

/** Client checks that mirror the backend (model max lengths, EmailField, URLField, hex validator, licence rule). */
export function profileProblems(draft: OrgProfileDraft, licence?: { pattern: string } | null): Partial<Record<ProfileField, ProfileProblem>> {
  const out: Partial<Record<ProfileField, ProfileProblem>> = {};
  const name = draft.name.trim();
  if (!name) out.name = "required";
  else if (name.length > NAME_MAX) out.name = "tooLong";
  const phone = cleanProfileValue("phone", draft.phone);
  if (phone && !/^\+[1-9]\d{6,14}$/.test(phone)) out.phone = "phone";
  else if (phone.length > PHONE_MAX) out.phone = "tooLong";
  const email = draft.email.trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) out.email = "email";
  const website = cleanProfileValue("website", draft.website);
  if (website && !/^https?:\/\/[^\s/$.?#][^\s.]*\.[^\s]+$/i.test(website)) out.website = "website";
  if (draft.city.trim().length > CITY_MAX) out.city = "tooLong";
  if (!/^#[0-9A-Fa-f]{6}$/.test(draft.brand_color.trim())) out.brand_color = "color";
  const licence_number = draft.license_number.trim();
  if (licence_number.length > LICENCE_MAX) out.license_number = "tooLong";
  else if (licence_number && licence && !fullMatch(licence.pattern, licence_number)) out.license_number = "licence";
  return out;
}

/** Python re.fullmatch; a pattern the browser can't compile is left to the server. */
function fullMatch(pattern: string, value: string): boolean {
  try {
    return new RegExp(`^(?:${pattern})$`).test(value);
  } catch {
    return true;
  }
}

export function useSaveOrgProfile(orgId: WorkspaceOrgId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (changes: Partial<OrgProfileDraft> | { logo: null }) => api.patch<OrgProfile>("/organizations/me/", changes).then((r) => r.data),
    onSuccess: (data) => {
      qc.setQueryData<ProfileResult>(orgSettingsKeys.profile(orgId), { profile: data });
      // The organization's name is shown in the workspace switcher (session bootstrap). Not awaited: the
      // save is done; the form remounts on the new data, so it must not wait for the session refetch.
      void qc.invalidateQueries({ queryKey: SESSION_QUERY_KEY });
    },
  });
}

export function useUploadOrgLogo(orgId: WorkspaceOrgId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => {
      const form = new FormData();
      form.append("logo", file);
      return api
        .patch<OrgProfile>("/organizations/me/", form, { headers: { "Content-Type": "multipart/form-data" } })
        .then((r) => r.data);
    },
    onSuccess: (data) => qc.setQueryData<ProfileResult>(orgSettingsKeys.profile(orgId), { profile: data }),
  });
}

/** Problem with a picked logo file before it is sent, or null. */
export function logoFileProblem(f: File): "type" | "size" | null {
  if (!(LOGO_TYPES as readonly string[]).includes(f.type)) return "type";
  if (f.size > MAX_LOGO_BYTES) return "size";
  return null;
}

/* ── Features ────────────────────────────────────────────────────────────── */

export type OrgFeatures = {
  features: Record<string, boolean>;
  overrides: string[];
  allowed_keys: string[];
  platform_only_keys: string[];
};
export type FeaturesResult = { config: OrgFeatures } | { blocked: "account" };

/** Display order: what clients meet on WhatsApp first, then team automation. Unknown keys go last. */
export const FEATURE_ORDER = [
  "feature_property_search",
  "feature_property_listing",
  "feature_talk_to_agent",
  "feature_voice_messages",
  "feature_loan_eligibility",
  "feature_tax_advice",
  "feature_scam_check",
  "feature_document_verification",
  "feature_property_audit",
  "feature_deal_lock",
  "feature_follow_up_automation",
  "feature_auto_assign",
] as const;

/** A config answer with defaults filled; older answers carried "true"/"false" strings — read both. */
export function normaliseFeatures(data: Omit<Partial<OrgFeatures>, "features"> & { features?: Record<string, unknown> }): OrgFeatures {
  const features = Object.fromEntries(Object.entries(data.features ?? {}).map(([k, v]) => [k, v === true || v === "true"]));
  return { features, overrides: data.overrides ?? [], allowed_keys: data.allowed_keys ?? [], platform_only_keys: data.platform_only_keys ?? [] };
}

export function orderedFeatureKeys(c: OrgFeatures): string[] {
  const keys = c.allowed_keys?.length ? c.allowed_keys : Object.keys(c.features);
  const rank = (k: string) => {
    const i = (FEATURE_ORDER as readonly string[]).indexOf(k);
    return i < 0 ? FEATURE_ORDER.length : i;
  };
  return [...keys].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
}

export function useOrgFeatures(orgId: WorkspaceOrgId) {
  return useQuery<FeaturesResult>({
    queryKey: orgSettingsKeys.features(orgId),
    queryFn: async ({ signal }) => {
      try {
        return { config: normaliseFeatures((await api.get<OrgFeatures>("/organizations/me/config/", { signal })).data) };
      } catch (e) {
        if (toApiError(e).status === 403) return { blocked: "account" };
        throw e;
      }
    },
  });
}

export type FeatureChangeInput = { key: string; value: boolean } | { key: string; reset: true };
/** What `FeatureList` needs from a feature mutation (organization's own or the platform console's). */
export type FeatureChange = Pick<UseMutationResult<unknown, unknown, FeatureChangeInput>, "mutate" | "isPending">;

export function useFeatureChange(orgId: WorkspaceOrgId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (change: FeatureChangeInput) => {
      if ("reset" in change) await api.delete(`/organizations/me/config/${encodeURIComponent(change.key)}/`);
      else await api.patch("/organizations/me/config/", { [change.key]: change.value });
    },
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: orgSettingsKeys.features(orgId) }),
        // Flags gate capabilities (session bootstrap → membership.features).
        qc.invalidateQueries({ queryKey: SESSION_QUERY_KEY }),
      ]),
  });
}

/* ── Theme ───────────────────────────────────────────────────────────────── */

export type OrgTheme = {
  primary_color: string;
  secondary_color: string;
  accent_color: string;
  logo_url: string;
  /** Absent until the organization saved a theme. */
  updated_at?: string | null;
};

/** RealTron's own brand colour (cobalt-600, FRONTEND_DESIGN_SYSTEM §2.1) — what the workspace shows unthemed. */
// eslint-disable-next-line design-system/no-raw-styles -- brand colour as data for the contrast check and "Use RealTron colour"
export const REALTRON_BRAND = "#2E44C8";

export function useOrgTheme(orgId: WorkspaceOrgId) {
  return useQuery<OrgTheme>({
    queryKey: orgSettingsKeys.theme(orgId),
    queryFn: ({ signal }) => api.get<OrgTheme>("/organizations/me/theme/", { signal }).then((r) => r.data),
  });
}

/**
 * PUT replaces the theme: the saved secondary/accent colours and logo URL (not offered in the workspace —
 * the design system dropped them and nothing renders `logo_url`) are sent back unchanged.
 */
export function useSaveOrgTheme(orgId: WorkspaceOrgId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ saved, primary }: { saved: OrgTheme; primary: string }) =>
      api
        .put<OrgTheme>("/organizations/me/theme/", {
          primary_color: primary,
          secondary_color: saved.secondary_color,
          accent_color: saved.accent_color,
          logo_url: saved.logo_url ?? "",
        })
        .then((r) => r.data),
    onSuccess: (data) => qc.setQueryData<OrgTheme>(orgSettingsKeys.theme(orgId), data),
  });
}

/* ── Media ───────────────────────────────────────────────────────────────── */

const SERVER_ROOT = (process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1").replace(/\/api\/v1\/?$/, "");

/** The serializer has no request context, so a locally stored logo comes back as "/media/…". */
export function mediaSrc(url: string | null | undefined): string | null {
  if (!url) return null;
  return url.startsWith("/") ? `${SERVER_ROOT}${url}` : url;
}
