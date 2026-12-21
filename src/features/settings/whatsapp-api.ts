"use client";

/**
 * FE-ORG-003 WhatsApp settings (SCR-ORG-102) against pakpropai@c045d69:
 *
 *   GET   whatsapp/config/               OrgWhatsAppConfigSerializer + `configured` (FBG-047: reading never
 *                                         creates a row; secrets come back as "••••••••" when set, "" when not)
 *   PATCH whatsapp/config/               partial; the mask string or an omitted key keeps a secret; answers the
 *                                         config without `configured`; queues a profile push to Meta when a token
 *                                         and phone number ID are set
 *   POST  whatsapp/config/verify/        {ok, receives_messages, detail, code?} — 400 missing credentials / Meta refused /
 *                                         number not yours or taken (FBG-070), 502 unreachable
 *   POST  whatsapp/config/test-message/  {ok} — sent to the caller's own phone; 400 no phone, 502 not accepted (FBG-069)
 *   POST  whatsapp/config/sync/          {status:"queued", synced_at} — 404 no config, 400 no credentials
 *   GET   provisioning/status/           OrgProvisioningRecord — 404 until provisioning was first started
 *   POST  provisioning/start/            202 — 409 already production, 400 no WABA ID / token
 *   POST  provisioning/retry/            202 — 400 unless the last run failed
 *
 * Access: owner and org admin of the active organization (`X-Organization-ID`); everyone else 403.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { ApiError, toApiError } from "@/lib/api/errors";
import { orgKey } from "@/lib/api/query-keys";
import type { WorkspaceOrgId } from "@/lib/session/types";

export const SECRET_MASK = "••••••••";
export const SECRET_FIELDS = ["access_token", "app_secret", "verify_token"] as const;
export type SecretField = (typeof SECRET_FIELDS)[number];

type DayHours = { open: string; close: string; closed: boolean };
type SupportHours = Partial<Record<"mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun", DayHours>>;

/** Meta WABA verticals offered by the legacy profile page. */
export const VERTICALS = ["REAL_ESTATE", "FINANCE", "LEGAL", "PROFESSIONAL_SERVICES", "CONSTRUCTION", "OTHER"] as const;
export const GREETING_MAX = 256;

export type WaConfig = {
  phone_number_id: string;
  display_phone: string;
  access_token: string;
  app_id: string;
  app_secret: string;
  verify_token: string;
  is_active: boolean;
  webhook_verified_at: string | null;
  ai_enabled: boolean;
  auto_reply_enabled: boolean;
  /** Meta confirmed the saved number is this organization's (FBG-070); read only. */
  receives_messages?: boolean;
  otp_template_name: string;
  waba_id: string;
  directory_keywords: string[];
  category_tags: string[];
  localized_greeting: string;
  support_hours: SupportHours;
  meta_profile_synced_at: string | null;
  /** False until the organization saved settings once (GET only). */
  configured?: boolean;
};

export type ProvisioningMode = "sandbox" | "provisioning" | "production" | "failed";
export type ProvisioningStep = "" | "waba" | "webhook" | "templates" | "data" | "complete";
export type ProvisioningRecord = {
  operational_mode: ProvisioningMode | string;
  last_step: ProvisioningStep | string;
  error_detail: string;
  waba_verified_at: string | null;
  webhook_verified_at: string | null;
  templates_approved_at: string | null;
  data_migrated_at: string | null;
  sandbox_leads_migrated: number;
  sandbox_sessions_migrated: number;
  sandbox_properties_migrated: number;
  updated_at: string;
};

/** Same key as the Home banner (features/home), so a save there refreshes it. */
export const waKeys = {
  config: (orgId: WorkspaceOrgId) => orgKey(orgId, "whatsapp", "config"),
  provisioning: (orgId: WorkspaceOrgId) => orgKey(orgId, "whatsapp", "provisioning"),
};

export function useWaConfig(orgId: WorkspaceOrgId) {
  return useQuery<WaConfig>({
    queryKey: waKeys.config(orgId),
    queryFn: ({ signal }) => api.get<WaConfig>("/whatsapp/config/", { signal }).then((r) => r.data),
  });
}

export function useSaveWaConfig(orgId: WorkspaceOrgId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (changes: Partial<WaConfig>) => api.patch<WaConfig>("/whatsapp/config/", changes).then((r) => r.data),
    // A successful PATCH always leaves a saved row behind.
    onSuccess: (data) => qc.setQueryData<WaConfig>(waKeys.config(orgId), { ...data, configured: true }),
  });
}

export type CheckResult = { ok: boolean; detail?: string; receives_messages?: boolean };

export function useVerifyConnection(orgId: WorkspaceOrgId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => api.post<CheckResult>("/whatsapp/config/verify/").then((r) => r.data),
    onSuccess: ({ receives_messages }) => {
      if (receives_messages === undefined) return;
      const key = waKeys.config(orgId);
      // Same time stamp: the forms are keyed by it, and a check must not clear unsaved typing.
      qc.setQueryData<WaConfig>(key, (c) => c && { ...c, receives_messages }, { updatedAt: qc.getQueryState(key)?.dataUpdatedAt });
    },
  });
}

export function useSendTestMessage() {
  return useMutation({
    mutationFn: () => api.post<CheckResult>("/whatsapp/config/test-message/").then((r) => r.data),
  });
}

export function useSyncProfile() {
  return useMutation({
    mutationFn: () => api.post<{ status: string; synced_at: string | null }>("/whatsapp/config/sync/").then((r) => r.data),
  });
}

/** Polled every 3 s while a run is in progress; `null` = never started (the backend answers 404). */
export function useProvisioning(orgId: WorkspaceOrgId) {
  return useQuery<ProvisioningRecord | null>({
    queryKey: waKeys.provisioning(orgId),
    queryFn: async ({ signal }) => {
      try {
        return (await api.get<ProvisioningRecord>("/provisioning/status/", { signal })).data;
      } catch (e) {
        if (toApiError(e).status === 404) return null;
        throw e;
      }
    },
    refetchInterval: (q) => (q.state.data?.operational_mode === "provisioning" ? 3000 : false),
  });
}

export function useProvisioningAction(orgId: WorkspaceOrgId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (action: "start" | "retry") => api.post<{ detail: string }>(`/provisioning/${action}/`).then((r) => r.data),
    onSuccess: () => {
      // The run is queued: show "in progress" at once; polling replaces it with the server's record.
      qc.setQueryData<ProvisioningRecord | null>(waKeys.provisioning(orgId), (r) =>
        r ? { ...r, operational_mode: "provisioning", error_detail: "" } : r,
      );
      qc.invalidateQueries({ queryKey: waKeys.provisioning(orgId) });
    },
  });
}

/* ── Derived state ───────────────────────────────────────────────────────── */

export type ConnectionState = "not_configured" | "missing_credentials" | "inactive" | "number_unconfirmed" | "webhook_unverified" | "connected";

/** Where the connection stands, most basic problem first. AI off is reported separately. */
export function connectionState(c: WaConfig): ConnectionState {
  if (!c.configured && !c.phone_number_id) return "not_configured";
  if (!c.phone_number_id || !c.access_token) return "missing_credentials";
  if (!c.is_active) return "inactive";
  if (c.receives_messages === false) return "number_unconfirmed";
  if (!c.webhook_verified_at) return "webhook_unverified";
  return "connected";
}

export const isSecretSet = (v: string | undefined) => v === SECRET_MASK;

/** Text fields of the connection form. Secrets start empty: typing replaces, empty keeps. */
export const CONNECTION_FIELDS = ["display_phone", "phone_number_id", "waba_id", "app_id", "otp_template_name"] as const;
export type ConnectionField = (typeof CONNECTION_FIELDS)[number];
export type ConnectionDraft = Record<ConnectionField | SecretField, string>;

/**
 * The saved business number when it is a real number. Until FBG-067 the
 * backend stored "[PHONE]" instead, and old rows still hold it: treat that as not saved.
 */
export function savedDisplayPhone(c: Pick<WaConfig, "display_phone">): string {
  const v = c.display_phone ?? "";
  return v && validDisplayPhone(v) ? v : "";
}

/** True when the backend stored something that isn't a number (the "[PHONE]" mask). */
export const displayPhoneMangled = (c: Pick<WaConfig, "display_phone">) => !!c.display_phone && !savedDisplayPhone(c);

export function toConnectionDraft(c: WaConfig): ConnectionDraft {
  return {
    display_phone: savedDisplayPhone(c),
    phone_number_id: c.phone_number_id ?? "",
    waba_id: c.waba_id ?? "",
    app_id: c.app_id ?? "",
    otp_template_name: c.otp_template_name ?? "",
    access_token: "",
    app_secret: "",
    verify_token: "",
  };
}

/** Changed fields only; a secret is sent only when a new value was typed (never "" — that would erase it). */
export function connectionDiff(saved: WaConfig, draft: ConnectionDraft): Partial<WaConfig> {
  const out: Record<string, string> = {};
  for (const k of CONNECTION_FIELDS) {
    const v = draft[k].trim();
    const was = k === "display_phone" ? savedDisplayPhone(saved) : (saved[k] ?? "");
    if (v !== was) out[k] = v;
  }
  for (const k of SECRET_FIELDS) {
    const v = draft[k].trim();
    if (v) out[k] = v;
  }
  return out as Partial<WaConfig>;
}

/** E.164 as Meta shows it: "+" then 8–15 digits (spaces/dashes allowed while typing). */
export function validDisplayPhone(v: string): boolean {
  const s = v.replace(/[\s-]/g, "");
  return s === "" || /^\+[1-9]\d{7,14}$/.test(s);
}

/** Meta IDs are digits only. */
export const validNumericId = (v: string) => v.trim() === "" || /^\d{5,25}$/.test(v.trim());

/* ── Business profile ──────────────────────────────────────────────────────
 * Only what the backend uses (b25ddb2): `localized_greeting` replaces the opening line of the AI's
 * first message (markets/greetings.py) and is pushed to Meta as the description (first 256 chars);
 * the first of `category_tags` is pushed as the vertical. `directory_keywords` and `support_hours`
 * are stored but read nowhere (FBG-066), so the page doesn't offer them and never sends them.
 */

export type ProfileDraft = { vertical: string; greeting: string };

export function toProfileDraft(c: WaConfig): ProfileDraft {
  return { vertical: c.category_tags?.[0] ?? "", greeting: c.localized_greeting ?? "" };
}

/** The chosen vertical goes first (Meta reads only the first); other saved tags are kept. */
export function profilePayload(saved: WaConfig, p: ProfileDraft): Partial<WaConfig> {
  const rest = (saved.category_tags ?? []).slice(1).filter((t) => t !== p.vertical);
  return { category_tags: p.vertical ? [p.vertical, ...rest] : rest, localized_greeting: p.greeting.trim() };
}

export const sameProfile = (a: ProfileDraft, b: ProfileDraft) => a.vertical === b.vertical && a.greeting.trim() === b.greeting.trim();

/** Reasons Meta can't confirm the number (FBG-070); others show the server's own text. */
export const NUMBER_PROBLEMS = ["whatsapp.number_taken", "whatsapp.number_not_yours", "whatsapp.credentials_missing"] as const;
export function numberProblem(e: unknown): "taken" | "notYours" | "credentials" | null {
  const { code } = toApiError(e);
  return code === NUMBER_PROBLEMS[0] ? "taken" : code === NUMBER_PROBLEMS[1] ? "notYours" : code === NUMBER_PROBLEMS[2] ? "credentials" : null;
}

/** 502 from verify / test message: Meta could not be reached or refused — the server text is not shown. */
export const isUpstreamFailure = (e: unknown) => {
  const err = e instanceof ApiError ? e : toApiError(e);
  return err.status === 502 || err.status === 504;
};
