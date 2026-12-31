/**
 * FE-ACC-001 account endpoints, verified against pakpropai@b25ddb2:
 *
 *   GET/PATCH auth/me/  (apps/users/views.MeView + session.SessionSerializer)
 *     writable: name, email, locale ('' | en | ur | ar), time_zone ('' = follow the active org's market, else
 *     IANA), cnic, ntn, is_filer. Read: phone, role, effective_time_zone, … `cnic` format is NOT checked by
 *     the API (User.clean isn't called by the serializer) — checked here for Pakistani numbers (FBG-081).
 *   POST auth/password/change/ {current_password, new_password} → 200; 400 {detail} wrong current password or
 *     {new_password: [...]} (Django validators: 8+ chars, not common, not all digits, not like the profile).
 *     Every session is revoked — the user signs in again.
 *   GET/PATCH auth/me/notification-preferences/ → channel and event booleans + updated_at.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { SESSION_QUERY_KEY } from "@/lib/session/use-session";

export type MyProfile = {
  id: string;
  phone: string;
  name: string | null;
  email: string;
  role: string;
  locale: string;
  time_zone: string;
  effective_time_zone: string;
  cnic: string | null;
  ntn: string | null;
  is_filer: boolean;
  /** The address was proven with a code, so sign-in codes can go to it. */
  email_verified?: boolean;
  has_password?: boolean;
};
export type ProfileDraft = { name: string; email: string; locale: string; time_zone: string; cnic: string; ntn: string; is_filer: boolean };
export const PROFILE_FIELDS = ["name", "email", "locale", "time_zone", "cnic", "ntn", "is_filer"] as const;

export const PROFILE_KEY = ["account", "profile"] as const;

export function useMyProfile() {
  return useQuery({ queryKey: PROFILE_KEY, queryFn: async () => (await api.get<MyProfile>("/auth/me/")).data });
}

export const toDraft = (p: MyProfile): ProfileDraft => ({
  name: p.name ?? "",
  email: p.email ?? "",
  locale: p.locale ?? "",
  time_zone: p.time_zone ?? "",
  cnic: p.cnic ?? "",
  ntn: p.ntn ?? "",
  is_filer: !!p.is_filer,
});

/** Only the fields that changed (trimmed); identity fields only where the form shows them. */
export function profileChanges(saved: ProfileDraft, draft: ProfileDraft, withIdentity: boolean): Partial<ProfileDraft> {
  const out: Record<string, unknown> = {};
  for (const k of PROFILE_FIELDS) {
    if (!withIdentity && (k === "cnic" || k === "ntn" || k === "is_filer")) continue;
    const v = typeof draft[k] === "string" ? (draft[k] as string).trim() : draft[k];
    if (v !== saved[k]) out[k] = v;
  }
  return out as Partial<ProfileDraft>;
}

/** Pakistani accounts (phone +92) carry CNIC / NTN / filer status. */
export const isPakistani = (phone: string) => phone.startsWith("+92");
export const CNIC_RE = /^\d{5}-\d{7}-\d$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type ProfileProblem = "name" | "email" | "cnic";
export function profileProblems(d: ProfileDraft, withIdentity: boolean): ProfileProblem[] {
  const out: ProfileProblem[] = [];
  if (!d.name.trim()) out.push("name");
  if (d.email.trim() && !EMAIL_RE.test(d.email.trim())) out.push("email");
  if (withIdentity && d.cnic.trim() && !CNIC_RE.test(d.cnic.trim())) out.push("cnic");
  return out;
}

/** "35202-1234567-1" while typing digits. */
export function formatCnic(v: string): string {
  const d = v.replace(/\D/g, "").slice(0, 13);
  return [d.slice(0, 5), d.slice(5, 12), d.slice(12)].filter(Boolean).join("-");
}

/** "•••••-•••••••-1" — only the last digit shows until revealed. */
export const maskId = (v: string) => (v ? v.replace(/\d(?=.*\d)/g, "•") : "");

export function useSaveProfile() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (changes: Partial<ProfileDraft>) => (await api.patch<MyProfile>("/auth/me/", changes)).data,
    onSuccess: (data) => {
      qc.setQueryData(PROFILE_KEY, data);
      void qc.invalidateQueries({ queryKey: SESSION_QUERY_KEY });
    },
  });
}

/** IANA zones the browser knows (the backend accepts the same names). */
export function timeZones(): string[] {
  try {
    return (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.("timeZone") ?? [];
  } catch {
    return [];
  }
}

export const changePassword = (current_password: string, new_password: string) =>
  api.post("/auth/password/change/", { current_password, new_password });

/** Codes by email: prove the profile's address (the password first, then the emailed code). */
export const sendEmailCode = (current_password: string) => api.post("/auth/me/email/send-code/", { current_password });
export const verifyEmailCode = (code: string) => api.post("/auth/me/email/verify/", { code });

/* ── Notification preferences ─────────────────────────────────────────────── */

export type NotificationPrefs = {
  whatsapp_enabled: boolean;
  sms_enabled: boolean;
  email_enabled: boolean;
  push_enabled: boolean;
  lead_updates: boolean;
  appointment_reminders: boolean;
  deal_updates: boolean;
  report_ready: boolean;
  saved_searches: boolean;
  marketing: boolean;
  updated_at: string;
};
/** Channels the backend delivers today (SMS is never sent; push needs Firebase — SCR-ACC-007). */
export const PREF_CHANNELS = ["whatsapp_enabled", "email_enabled"] as const;
export const PREF_EVENTS = ["lead_updates", "appointment_reminders", "deal_updates", "report_ready", "saved_searches", "marketing"] as const;
export type PrefKey = (typeof PREF_CHANNELS)[number] | (typeof PREF_EVENTS)[number];

export const PREFS_KEY = ["account", "notification-preferences"] as const;

export function useNotificationPrefs() {
  return useQuery({
    queryKey: PREFS_KEY,
    queryFn: async () => (await api.get<NotificationPrefs>("/auth/me/notification-preferences/")).data,
  });
}

/** One switch = one PATCH, shown at once and rolled back if it fails. */
export function useSetPref() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ key, value }: { key: PrefKey; value: boolean }) =>
      (await api.patch<NotificationPrefs>("/auth/me/notification-preferences/", { [key]: value })).data,
    onMutate: async ({ key, value }) => {
      await qc.cancelQueries({ queryKey: PREFS_KEY });
      const before = qc.getQueryData<NotificationPrefs>(PREFS_KEY);
      if (before) qc.setQueryData(PREFS_KEY, { ...before, [key]: value });
      return { before };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.before) qc.setQueryData(PREFS_KEY, ctx.before);
    },
    onSuccess: (data) => qc.setQueryData(PREFS_KEY, data),
  });
}
