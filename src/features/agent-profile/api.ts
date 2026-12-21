"use client";

/**
 * SCR-ORG-005 My agent profile (FE-ORG-007). Contract read from the backend (apps/agents):
 *
 *   GET/PATCH agents/me/              the caller's own `Agent` (AgentSelfSerializer); 404 without one.
 *                                     PATCH is JSON or multipart (`profile_photo`: re-encoded, EXIF/GPS
 *                                     stripped, longest side 1024 px). Organization, agent/employment type,
 *                                     active, featured and availability are read-only here (FBG-079); the
 *                                     licence is format-checked for the organization's market (FBG-078).
 *                                     `languages` (codes, at most 10) and `years_experience` (0–70) since
 *                                     backend session 52 (FBG-157); an older backend sends neither.
 *   PATCH agents/me/availability/     {availability_status: available|busy|offline}.
 *
 * Not used: `agents/freelance-profile/` — retired (owner decision 2026-12-11, FBG-158): the licence on this page
 * is the one licence, and its status is the agent's own approval shown in the summary.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { meKey } from "@/lib/api/query-keys";
import { toLanguageCodes } from "@/lib/format/language";

export type Availability = "available" | "busy" | "offline";
export const AVAILABILITY: readonly Availability[] = ["available", "busy", "offline"];

/** apps/agents/models.Agent.Specialization. */
export const SPECIALIZATIONS = ["residential_buy", "residential_rent", "commercial", "plots", "new_projects", "luxury", "industrial"] as const;
export type Specialization = (typeof SPECIALIZATIONS)[number];

export type AgentMe = {
  id: number | string;
  name: string;
  agent_type: string;
  employment_type: string;
  phone: string;
  whatsapp_number: string;
  email: string;
  company_name: string;
  designation: string;
  bio: string;
  specializations: string[];
  cities: string[];
  areas: string[];
  primary_city: string;
  license_number: string;
  /** Codes, or names in older profiles. Absent before backend session 52. */
  languages?: string[];
  years_experience?: number;
  is_verified: boolean;
  is_active: boolean;
  is_featured: boolean;
  availability_status: Availability;
  registration_status: string;
  rejection_reason: string;
  organization: string | null;
  organization_name: string | null;
  profile_photo: string | null;
  joined_at: string;
};

/** Model limits (apps/agents/models.Agent). */
export const LIMITS = { name: 200, company_name: 200, designation: 100, primary_city: 100, whatsapp_number: 20, license_number: 100, email: 254 } as const;
/** Cities and areas: a JSON list on the model; kept to a size a person can read. */
export const MAX_PLACES = 30;
export const MAX_PLACE = 100;
export const MAX_LANGUAGES = 10;
export const MAX_YEARS = 70;
export const PHOTO_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const MAX_PHOTO_BYTES = 10 * 1024 * 1024; // settings.IMAGE_MAX_BYTES

export const agentMeKey = meKey("agent-profile");
/** The account page's licence card reads the same record under its own key. */
const ACCOUNT_LICENCE_KEY = ["account", "agent"] as const;

export function useAgentMe() {
  return useQuery<AgentMe>({
    queryKey: agentMeKey,
    queryFn: ({ signal }) => api.get<AgentMe>("/agents/me/", { signal }).then((r) => r.data),
    retry: (count, error) => count < 2 && (error as { response?: { status?: number } }).response?.status !== 404,
  });
}

function useStore() {
  const qc = useQueryClient();
  return (data: AgentMe) => {
    qc.setQueryData(agentMeKey, data);
    void qc.invalidateQueries({ queryKey: ACCOUNT_LICENCE_KEY });
  };
}

export function useSaveAgentMe() {
  const store = useStore();
  return useMutation({
    mutationFn: (changes: Changes | { profile_photo: null }) => api.patch<AgentMe>("/agents/me/", changes).then((r) => r.data),
    onSuccess: store,
  });
}

export function useUploadAgentPhoto() {
  const store = useStore();
  return useMutation({
    mutationFn: (file: File) => {
      const form = new FormData();
      form.append("profile_photo", file);
      return api.patch<AgentMe>("/agents/me/", form, { headers: { "Content-Type": "multipart/form-data" } }).then((r) => r.data);
    },
    onSuccess: store,
  });
}

export function useSetAvailability() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (status: Availability) =>
      api.patch<{ availability_status: Availability }>("/agents/me/availability/", { availability_status: status }).then((r) => r.data),
    onSuccess: ({ availability_status }) =>
      qc.setQueryData<AgentMe>(agentMeKey, (old) => (old ? { ...old, availability_status } : old)),
  });
}

export function photoProblem(f: File): "type" | "size" | null {
  if (!(PHOTO_TYPES as readonly string[]).includes(f.type)) return "type";
  if (f.size > MAX_PHOTO_BYTES) return "size";
  return null;
}

/* ── Form model ──────────────────────────────────────────────────────────── */

export type Draft = {
  name: string;
  designation: string;
  company_name: string;
  email: string;
  whatsapp_number: string;
  bio: string;
  primary_city: string;
  cities: string[];
  areas: string[];
  specializations: string[];
  license_number: string;
  languages: string[];
  /** As typed. */
  years_experience: string;
};
/** The PATCH body: changed fields only. */
export type Changes = Partial<Omit<Draft, "years_experience">> & { years_experience?: number };
export type DraftField = keyof Draft;
const TEXT_FIELDS = ["name", "designation", "company_name", "email", "whatsapp_number", "bio", "primary_city", "license_number"] as const;
const LIST_FIELDS = ["cities", "areas", "specializations", "languages"] as const;

export function toDraft(p: AgentMe): Draft {
  return {
    name: p.name ?? "",
    designation: p.designation ?? "",
    company_name: p.company_name ?? "",
    email: p.email ?? "",
    whatsapp_number: p.whatsapp_number ?? "",
    bio: p.bio ?? "",
    primary_city: p.primary_city ?? "",
    cities: p.cities ?? [],
    areas: p.areas ?? [],
    specializations: p.specializations ?? [],
    license_number: p.license_number ?? "",
    languages: toLanguageCodes(p.languages ?? []),
    years_experience: String(p.years_experience ?? 0),
  };
}

/** Collapses inner whitespace; lists keep the order they were entered in. */
export const clean = (s: string) => s.replace(/\s+/g, " ").trim();

/** The bio keeps its line breaks; a WhatsApp number is sent without spaces or dashes. */
function norm(k: (typeof TEXT_FIELDS)[number], v: string): string {
  if (k === "bio") return v.trim();
  if (k === "whatsapp_number") return v.replace(/[\s-]/g, "");
  return clean(v);
}

/** The fields that differ from the saved profile, cleaned — the PATCH body. */
export function diff(saved: AgentMe, draft: Draft): Changes {
  const base = toDraft(saved);
  const out: Changes = {};
  for (const k of TEXT_FIELDS) {
    const v = norm(k, draft[k]);
    if (v !== norm(k, base[k])) out[k] = v;
  }
  for (const k of LIST_FIELDS) if (draft[k].join("\n") !== base[k].join("\n")) out[k] = draft[k];
  const years = draft.years_experience.trim();
  if (years !== base.years_experience) out.years_experience = Number(years);
  return out;
}

export type Problem = "required" | "tooLong" | "email" | "phone" | "years";
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
/** International format; the backend stores whatever is sent (20 characters at most). */
const PHONE = /^\+[1-9]\d{6,14}$/;

/** Client checks matching the backend's (the licence format is the backend's, per market). */
export function problems(d: Draft): Partial<Record<DraftField, Problem>> {
  const out: Partial<Record<DraftField, Problem>> = {};
  if (!clean(d.name)) out.name = "required";
  for (const k of ["name", "designation", "company_name", "primary_city", "license_number", "email"] as const) {
    if (!out[k] && clean(d[k]).length > LIMITS[k]) out[k] = "tooLong";
  }
  if (!out.email && clean(d.email) && !EMAIL.test(clean(d.email))) out.email = "email";
  const wa = d.whatsapp_number.replace(/[\s-]/g, "");
  if (wa && !PHONE.test(wa)) out.whatsapp_number = "phone";
  const years = d.years_experience.trim();
  if (!/^\d{1,2}$/.test(years) || Number(years) > MAX_YEARS) out.years_experience = "years";
  return out;
}
