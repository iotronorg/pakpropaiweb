"use client";

/**
 * FE-ORG-P3 — data for the workspace settings screens SCR-ORG-106 (payments), 107 (API keys), 108
 * (integrations) and 903 (compliance), against pakpropai after backend session 59 (FBG-172, FBG-173). Every
 * call acts for the active organization (X-Organization-ID) and needs its owner or org admin.
 *
 *   GET/PATCH billing/payment-settings/   deal-lock gateway settings (used only while `feature_deal_lock` is
 *        on, so the screen exists only then). Secrets read back as `__configured__`; a blank secret keeps the
 *        stored one. 403 `payment_settings.forbidden`; 400 `payment_settings.invalid` (gateway, environment,
 *        length).
 *   GET  external/keys/                     every key, revoked ones with is_active false; 403 `api_keys.forbidden`
 *   POST external/keys/ {name, scopes, expires_at?}  201 with the raw token, shown once
 *   DELETE external/keys/{id}/              204; 404 `api_keys.not_found` (unknown or already revoked)
 *   inventory/connections/ (paged CRUD; api_key/api_secret read back masked as "••••••" and kept when sent
 *        back unchanged), …/{id}/test/ {status, detail, listings} or {status: "error", code, detail} (code
 *        `inventory.portal_*`, backend KI-149), …/{id}/sync/ 202, …/{id}/logs/ (≤ 100)
 *   inventory/conflicts/ (paged), …/{id}/resolve/ {resolution}  400 `inventory.invalid_resolution`
 *   compliance/*                            the organization's rows (FBG-082); see features/admin/compliance-api.ts
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { billingPaymentSettingsPartialUpdate, billingPaymentSettingsRetrieve } from "@/lib/api/generated/endpoints/billing/billing";
import {
  compliancePiiDetectionsSummaryRetrieve,
  compliancePrivacyAuditList,
  complianceRtbfInitiateCreate,
  complianceRtbfList,
  complianceScreeningsList,
} from "@/lib/api/generated/endpoints/compliance/compliance";
import { externalKeysCreate, externalKeysDestroy, externalKeysList } from "@/lib/api/generated/endpoints/external/external";
import {
  inventoryConflictsList,
  inventoryConflictsResolvePartialUpdate,
  inventoryConnectionsCreate,
  inventoryConnectionsDestroy,
  inventoryConnectionsList,
  inventoryConnectionsLogsList,
  inventoryConnectionsPartialUpdate,
  inventoryConnectionsRetrieve,
  inventoryConnectionsSyncCreate,
  inventoryConnectionsTestCreate,
} from "@/lib/api/generated/endpoints/inventory/inventory";
import type {
  ApiKeyCreated,
  ApiKeyList,
  ExternalPlatformConnection,
  OrgPaymentSettings,
  PatchedExternalPlatformConnectionRequest,
  SyncConflictAlert,
  WebhookDeliveryRecord,
} from "@/lib/api/generated/model";
import { orgKey } from "@/lib/api/query-keys";
import type { WorkspaceOrgId } from "@/lib/session/types";

export type { ApiKeyCreated, ApiKeyList, ExternalPlatformConnection, OrgPaymentSettings, SyncConflictAlert, WebhookDeliveryRecord };

export const toolKeys = {
  payments: (orgId: WorkspaceOrgId) => orgKey(orgId, "payment-settings"),
  apiKeys: (orgId: WorkspaceOrgId) => orgKey(orgId, "api-keys"),
  connections: (orgId: WorkspaceOrgId) => orgKey(orgId, "integrations"),
  connectionList: (orgId: WorkspaceOrgId, page: number) => orgKey(orgId, "integrations", "list", page),
  connection: (orgId: WorkspaceOrgId, id: string) => orgKey(orgId, "integrations", "detail", id),
  logs: (orgId: WorkspaceOrgId, id: string) => orgKey(orgId, "integrations", "logs", id),
  conflicts: (orgId: WorkspaceOrgId, page: number) => orgKey(orgId, "integrations", "conflicts", page),
  compliance: (orgId: WorkspaceOrgId) => orgKey(orgId, "compliance"),
};

/* ── SCR-ORG-106 Payments (deal-lock gateway) ─────────────────────────────── */

export const GATEWAYS = ["manual", "safepay", "bsecure"] as const;
export type Gateway = (typeof GATEWAYS)[number];
export const ENVIRONMENTS = ["sandbox", "production"] as const;
/** What the backend answers for a stored secret. */
export const CONFIGURED = "__configured__";
export const PAYMENT_SECRETS = ["safepay_secret_key", "bsecure_client_secret"] as const;
/** Column lengths in OrgPaymentSettings; longer values are refused (`payment_settings.invalid`). */
export const PAYMENT_LIMITS = {
  safepay_merchant_key: 200,
  safepay_secret_key: 500,
  bsecure_client_id: 200,
  bsecure_client_secret: 500,
  jazzcash_number: 20,
  easypaisa_number: 20,
  bank_account_number: 50,
  bank_account_name: 200,
} as const;
export type PaymentField = keyof typeof PAYMENT_LIMITS;
export type PaymentForm = { gateway: Gateway; safepay_environment: string; bsecure_environment: string } & Record<PaymentField, string>;

/** The form for stored settings: secrets start empty (typing replaces them; empty keeps them). */
export function paymentForm(s: OrgPaymentSettings): PaymentForm {
  const text = (v: string | undefined) => (v ?? "").trim();
  const gateway = (GATEWAYS as readonly string[]).includes(s.gateway ?? "") ? (s.gateway as Gateway) : "manual";
  return {
    gateway,
    safepay_environment: s.safepay_environment === "production" ? "production" : "sandbox",
    bsecure_environment: s.bsecure_environment === "production" ? "production" : "sandbox",
    safepay_merchant_key: text(s.safepay_merchant_key),
    safepay_secret_key: "",
    bsecure_client_id: text(s.bsecure_client_id),
    bsecure_client_secret: "",
    jazzcash_number: text(s.jazzcash_number),
    easypaisa_number: text(s.easypaisa_number),
    bank_account_number: text(s.bank_account_number),
    bank_account_name: text(s.bank_account_name),
  };
}

/** The fields to send: everything, trimmed; an empty secret is left out so the stored one stays. */
export function paymentBody(f: PaymentForm): Record<string, string> {
  const body: Record<string, string> = {};
  for (const [k, v] of Object.entries(f)) {
    const value = v.trim();
    if ((PAYMENT_SECRETS as readonly string[]).includes(k) && !value) continue;
    body[k] = value;
  }
  return body;
}

/** The selected gateway's required fields that are still empty (a stored secret counts as filled). */
export function missingForGateway(f: PaymentForm, stored: OrgPaymentSettings): PaymentField[] {
  const has = (k: PaymentField) => !!f[k].trim() || ((PAYMENT_SECRETS as readonly string[]).includes(k) && stored[k as keyof OrgPaymentSettings] === CONFIGURED);
  const need: PaymentField[] =
    f.gateway === "safepay"
      ? ["safepay_merchant_key", "safepay_secret_key"]
      : f.gateway === "bsecure"
        ? ["bsecure_client_id", "bsecure_client_secret"]
        : [];
  return need.filter((k) => !has(k));
}

export function usePaymentSettings(orgId: WorkspaceOrgId) {
  return useQuery({ queryKey: toolKeys.payments(orgId), queryFn: ({ signal }) => billingPaymentSettingsRetrieve({ signal }) });
}

export function useSavePaymentSettings(orgId: WorkspaceOrgId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (f: PaymentForm) => billingPaymentSettingsPartialUpdate(paymentBody(f)),
    onSuccess: () => qc.invalidateQueries({ queryKey: toolKeys.payments(orgId) }),
  });
}

/* ── SCR-ORG-107 API keys ────────────────────────────────────────────────── */

/**
 * Scopes with an endpoint behind them today (`external/inventory/` GET/POST, `external/leads/` GET). The
 * backend also accepts `leads:write` and `webhooks`, which nothing serves yet, so they are not offered.
 */
export const KEY_SCOPES = ["inventory:read", "inventory:write", "leads:read"] as const;
export const KEY_NAME_MAX = 100;

export function useApiKeys(orgId: WorkspaceOrgId) {
  return useQuery({ queryKey: toolKeys.apiKeys(orgId), queryFn: ({ signal }) => externalKeysList({ signal }) });
}

export function useCreateApiKey(orgId: WorkspaceOrgId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { name: string; scopes: string[]; expiresAt: string | null }) =>
      externalKeysCreate({ name: v.name.trim(), scopes: v.scopes, ...(v.expiresAt ? { expires_at: v.expiresAt } : {}) }),
    onSuccess: () => qc.invalidateQueries({ queryKey: toolKeys.apiKeys(orgId) }),
  });
}

export function useRevokeApiKey(orgId: WorkspaceOrgId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => externalKeysDestroy(encodeURIComponent(id)),
    onSettled: () => qc.invalidateQueries({ queryKey: toolKeys.apiKeys(orgId) }),
  });
}

/** Active, expired or revoked, as of `now`. */
export function keyState(k: Pick<ApiKeyList, "is_active" | "expires_at">, now = Date.now()): "active" | "expired" | "revoked" {
  if (!k.is_active) return "revoked";
  if (k.expires_at && new Date(k.expires_at).getTime() <= now) return "expired";
  return "active";
}

/* ── SCR-ORG-108 Integrations ────────────────────────────────────────────── */

export const PLATFORMS = ["zameen", "bayut", "propertyfinder", "rightmove", "zillow", "custom"] as const;
export const DIRECTIONS = ["inbound", "outbound", "bidirectional"] as const;
export const CONFLICT_RULES = ["manual", "internal_wins", "external_wins"] as const;
export const RESOLUTIONS = ["internal_wins", "external_wins", "manual"] as const;
/** How the backend reads back a stored key or secret; sent back unchanged it keeps the stored value. */
export const MASK = "••••••";
export const BASE_URL_MAX = 200;
export const PAGE_SIZE = 20;
/** While a sync runs, the connection is read again this often. */
export const SYNC_POLL_MS = 4000;

/** Why a connection test failed: the backend's `inventory.portal_*` code (KI-149), `other` when it sent none. */
export const TEST_REASONS = ["auth", "not_found", "rejected", "unreachable", "bad_response"] as const;
export type TestReason = (typeof TEST_REASONS)[number] | "other";
export type TestResult = { ok: true; listings: number } | { ok: false; code?: string };

export function testReason(code: string | undefined): TestReason {
  const reason = code?.startsWith("inventory.portal_") ? code.slice("inventory.portal_".length) : "";
  return (TEST_REASONS as readonly string[]).includes(reason) ? (reason as TestReason) : "other";
}

export type ConnectionForm = {
  platform: string;
  base_url: string;
  api_key: string;
  api_secret: string;
  sync_direction: string;
  conflict_resolution: string;
  is_active: boolean;
};

export const emptyConnection: ConnectionForm = {
  platform: "zameen",
  base_url: "",
  api_key: "",
  api_secret: "",
  sync_direction: "inbound",
  conflict_resolution: "manual",
  is_active: true,
};

export function connectionForm(c: ExternalPlatformConnection): ConnectionForm {
  return {
    platform: c.platform,
    base_url: c.base_url ?? "",
    api_key: "",
    api_secret: "",
    sync_direction: c.sync_direction ?? "inbound",
    conflict_resolution: c.conflict_resolution ?? "manual",
    is_active: c.is_active ?? true,
  };
}

/** A usable https address (the custom platform needs one); empty is "not given". */
export function validBaseUrl(v: string): boolean {
  const s = v.trim();
  if (!s) return true;
  try {
    const u = new URL(s);
    return u.protocol === "https:" && s.length <= BASE_URL_MAX;
  } catch {
    return false;
  }
}

/** The body to send; an empty key or secret is left out (on an existing connection: keep the stored one). */
export function connectionBody(f: ConnectionForm): PatchedExternalPlatformConnectionRequest {
  return {
    platform: f.platform as PatchedExternalPlatformConnectionRequest["platform"],
    base_url: f.base_url.trim(),
    sync_direction: f.sync_direction as PatchedExternalPlatformConnectionRequest["sync_direction"],
    conflict_resolution: f.conflict_resolution as PatchedExternalPlatformConnectionRequest["conflict_resolution"],
    is_active: f.is_active,
    ...(f.api_key.trim() ? { api_key: f.api_key.trim() } : {}),
    ...(f.api_secret.trim() ? { api_secret: f.api_secret.trim() } : {}),
  };
}

function useRefreshConnections(orgId: WorkspaceOrgId) {
  const qc = useQueryClient();
  return useCallback(() => qc.invalidateQueries({ queryKey: toolKeys.connections(orgId) }), [qc, orgId]);
}

export function useConnections(orgId: WorkspaceOrgId, page: number) {
  return useQuery({
    queryKey: toolKeys.connectionList(orgId, page),
    queryFn: ({ signal }) => inventoryConnectionsList({ page }, { signal }),
    placeholderData: keepPreviousData,
    refetchInterval: (q) => (q.state.data?.results.some((c) => c.sync_status === "syncing") ? SYNC_POLL_MS : false),
  });
}

export function useConnection(orgId: WorkspaceOrgId, id: string) {
  return useQuery({
    queryKey: toolKeys.connection(orgId, id),
    queryFn: ({ signal }) => inventoryConnectionsRetrieve(encodeURIComponent(id), { signal }),
    refetchInterval: (q) => (q.state.data?.sync_status === "syncing" ? SYNC_POLL_MS : false),
  });
}

export function useConnectionLogs(orgId: WorkspaceOrgId, id: string) {
  return useQuery({ queryKey: toolKeys.logs(orgId, id), queryFn: ({ signal }) => inventoryConnectionsLogsList(encodeURIComponent(id), { signal }) });
}

export function useSaveConnection(orgId: WorkspaceOrgId, id?: string) {
  const refresh = useRefreshConnections(orgId);
  return useMutation({
    mutationFn: (f: ConnectionForm) =>
      id
        ? inventoryConnectionsPartialUpdate(encodeURIComponent(id), connectionBody(f))
        : inventoryConnectionsCreate({ ...connectionBody(f), platform: f.platform as ExternalPlatformConnection["platform"] }),
    onSuccess: refresh,
  });
}

export type ConnectionAction = "test" | "sync" | "delete";

export function useConnectionAction(orgId: WorkspaceOrgId, id: string) {
  const refresh = useRefreshConnections(orgId);
  const qc = useQueryClient();
  const path = encodeURIComponent(id);
  return useMutation({
    mutationFn: (action: ConnectionAction): Promise<unknown> =>
      action === "test" ? inventoryConnectionsTestCreate(path) : action === "sync" ? inventoryConnectionsSyncCreate(path) : inventoryConnectionsDestroy(path),
    onSuccess: (_d, action) => {
      if (action === "delete") qc.removeQueries({ queryKey: toolKeys.connection(orgId, id) });
      return action === "test" ? undefined : refresh();
    },
  });
}

export function useConflicts(orgId: WorkspaceOrgId, page: number) {
  return useQuery({
    queryKey: toolKeys.conflicts(orgId, page),
    queryFn: ({ signal }) => inventoryConflictsList({ page }, { signal }),
    placeholderData: keepPreviousData,
  });
}

export function useResolveConflict(orgId: WorkspaceOrgId) {
  const refresh = useRefreshConnections(orgId);
  return useMutation({
    mutationFn: (v: { id: string; resolution: (typeof RESOLUTIONS)[number] }) =>
      inventoryConflictsResolvePartialUpdate(encodeURIComponent(v.id), { resolution: v.resolution }),
    onSuccess: refresh,
  });
}

/* ── SCR-ORG-903 Compliance ──────────────────────────────────────────────── */

export const COMPLIANCE_LIMIT = 200;
export const ERASURE_PAGE = 20;

export function useOrgScreenings(orgId: WorkspaceOrgId) {
  return useQuery({ queryKey: [...toolKeys.compliance(orgId), "screenings"], queryFn: ({ signal }) => complianceScreeningsList({}, { signal }) });
}

export function useOrgPrivacyLog(orgId: WorkspaceOrgId) {
  return useQuery({ queryKey: [...toolKeys.compliance(orgId), "audit"], queryFn: ({ signal }) => compliancePrivacyAuditList({}, { signal }) });
}

export function useOrgPii(orgId: WorkspaceOrgId) {
  return useQuery({
    queryKey: [...toolKeys.compliance(orgId), "pii"],
    queryFn: async ({ signal }) =>
      Object.entries(await compliancePiiDetectionsSummaryRetrieve({ signal }))
        .filter((e): e is [string, number] => typeof e[1] === "number")
        .sort((a, b) => b[1] - a[1]),
  });
}

/** Erasure requests the organization started — its owner only (the backend refuses org admins). */
export function useOrgErasures(orgId: WorkspaceOrgId, page: number, enabled: boolean) {
  return useQuery({
    queryKey: [...toolKeys.compliance(orgId), "erasures", page],
    queryFn: ({ signal }) => complianceRtbfList({ limit: ERASURE_PAGE, offset: (page - 1) * ERASURE_PAGE }, { signal }),
    enabled,
    placeholderData: keepPreviousData,
    refetchInterval: (q) => (q.state.data?.results.some((r) => r.status === "pending" || r.status === "processing") ? 10_000 : false),
  });
}

export function useOrgStartErasure(orgId: WorkspaceOrgId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (phone: string) => complianceRtbfInitiateCreate({ phone_e164: phone }),
    onSettled: () => qc.invalidateQueries({ queryKey: toolKeys.compliance(orgId) }),
  });
}
