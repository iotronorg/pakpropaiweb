/**
 * FE-ADMIN-007 data layer: platform configuration and flags (SCR-ADM-035), circuits (SCR-ADM-036), API security
 * events (SCR-ADM-038) and the unified audit trail (SCR-ADM-039). Backend session 49 (FBG-119…124):
 *
 *   config/                        GET, PATCH   PlatformSystem (super, ops; others 403) = `admin.system`.
 *                                               Values are what the platform uses, as text; secrets come back
 *                                               as `__configured__` or ""; plus `sources` {key: db|env|default}
 *                                               and `read_only` (environment-only keys PATCH skips). Turning a
 *                                               frozen module on → 400 `config.frozen_flag` unless the deploy
 *                                               allows it; nothing saved. Changes audited as `config.updated`
 *   sla/status/                    GET          PlatformSystem; `outages.*.updated_at` ISO 8601 or ""
 *   sla/circuits/{service}/reset/  POST         PlatformSystem; audited as `circuit.reset`
 *   security/events/               GET          PlatformAudit (super, ops, compliance); 20 a page;
 *                                               `event_type`, `ip`, `org_id`
 *   security/chain-verify/         GET          PlatformAudit; checks the NEWEST `limit` rows (default 1000);
 *                                               `records_checked` is the number actually read
 *   audit-events/                  GET          AuditEventPage
 *   audit-events/verify/           GET          AuditChainVerdict
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { auditEventsRetrieve, auditEventsVerifyRetrieve } from "@/lib/api/generated/endpoints/audit-events/audit-events";
import { auditLogList } from "@/lib/api/generated/endpoints/audit-log/audit-log";
import type { AuditLogEntry } from "@/lib/api/generated/model/auditLogEntry";
import type { AuditLogListParams } from "@/lib/api/generated/model/auditLogListParams";
import { configPartialUpdate, configRetrieve } from "@/lib/api/generated/endpoints/config/config";
import { securityChainVerifyRetrieve, securityEventsList } from "@/lib/api/generated/endpoints/security/security";
import { slaCircuitsResetCreate, slaStatusRetrieve } from "@/lib/api/generated/endpoints/sla/sla";
import type { ApiSecurityEvent } from "@/lib/api/generated/model/apiSecurityEvent";
import type { AuditChainVerdict } from "@/lib/api/generated/model/auditChainVerdict";
import type { AuditEvent } from "@/lib/api/generated/model/auditEvent";
import type { AuditEventPage } from "@/lib/api/generated/model/auditEventPage";
import type { AuditEventsRetrieveParams } from "@/lib/api/generated/model/auditEventsRetrieveParams";
import type { SecurityEventsListParams } from "@/lib/api/generated/model/securityEventsListParams";
import type { SecurityChainVerify } from "@/lib/api/generated/model/securityChainVerify";
import type { SlaStatus } from "@/lib/api/generated/model/slaStatus";

export type { ApiSecurityEvent, AuditChainVerdict, AuditEvent, AuditEventPage, SecurityChainVerify, SlaStatus };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const isDay = (v: string) => DAY.test(v) && !Number.isNaN(Date.parse(`${v}T00:00:00Z`));
const pageOf = (v: string | null) => {
  const n = Number(v);
  return Number.isInteger(n) && n > 1 && n < 100_000 ? n : 1;
};

export const systemKeys = {
  all: ["admin", "system"] as const,
  config: () => [...systemKeys.all, "config"] as const,
  sla: () => [...systemKeys.all, "sla"] as const,
  security: (f: SecurityFilters) => [...systemKeys.all, "security", f] as const,
  audit: (f: AuditFilters) => [...systemKeys.all, "audit", f] as const,
  log: (f: LogFilters) => [...systemKeys.all, "log", f] as const,
};

/* ── Configuration ────────────────────────────────────────────────────────── */

/** What the backend sends back for a secret that has a value (apps/config/services.py SENTINEL). */
export const SECRET_SET = "__configured__";

export type ConfigKind = "flag" | "secret" | "text" | "number" | "choice";
export type ConfigField = {
  key: string;
  kind: ConfigKind;
  choices?: readonly string[];
  /** MVP_SCOPE §4.2 frozen modules (apps/core/release_checks.py FROZEN_FLAGS): turning one on is confirmed. */
  frozen?: boolean;
  /** Off until someone decides (release_checks.py REVIEW_FLAGS). */
  review?: boolean;
};
export type ConfigGroup = { id: "flags" | "whatsapp" | "ai" | "billing" | "payments" | "other"; fields: ConfigField[] };

const flag = (key: string, extra: Partial<ConfigField> = {}): ConfigField => ({ key, kind: "flag", ...extra });
const text = (key: string): ConfigField => ({ key, kind: "text" });
const secret = (key: string): ConfigField => ({ key, kind: "secret" });
const num = (key: string): ConfigField => ({ key, kind: "number" });
const PLANS = ["basic", "professional", "enterprise"] as const;

/** Every key in `SystemConfig.DEFAULTS` (apps/config/models.py), grouped. Keys the backend adds later land in "other". */
export const CONFIG_GROUPS: ConfigGroup[] = [
  {
    id: "flags",
    fields: [
      flag("feature_property_search"),
      flag("feature_property_listing"),
      flag("feature_tax_advice"),
      flag("feature_loan_eligibility"),
      flag("feature_scam_check"),
      flag("feature_document_verification"),
      flag("feature_property_audit"),
      flag("feature_talk_to_agent"),
      flag("feature_listing_assistant"),
      flag("feature_comparison_narrative"),
      flag("feature_market_knowledge"),
      flag("feature_voice_messages"),
      flag("feature_follow_up_automation"),
      flag("feature_auto_assign"),
      flag("feature_investment_commentary", { review: true }),
      flag("semantic_cache_enabled", { review: true }),
      flag("feature_deal_lock", { frozen: true }),
      flag("feature_voice_calls", { frozen: true }),
      flag("feature_syndication", { frozen: true }),
      flag("scraper_search_enabled", { frozen: true }),
    ],
  },
  {
    id: "whatsapp",
    fields: [secret("wa_access_token"), text("wa_phone_number_id"), text("wa_waba_id"), text("wa_verify_token"), secret("wa_app_secret"), text("wa_otp_template_name")],
  },
  { id: "ai", fields: [{ key: "ai_backend", kind: "choice", choices: ["gemini", "local"] }, secret("gemini_api_key"), text("gemini_model"), secret("openai_api_key"), text("base_url")] },
  {
    id: "billing",
    fields: [
      { key: "billing_gateway", kind: "choice", choices: ["manual", "stripe", "safepay", "bsecure"] },
      secret("stripe_secret_key"),
      secret("stripe_webhook_secret"),
      ...PLANS.map((p) => text(`stripe_price_${p}`)),
      ...(["aed", "usd"] as const).flatMap((c) => PLANS.map((p) => text(`stripe_price_${p}_${c}`))),
      ...(["pkr", "aed", "usd"] as const).flatMap((c) => PLANS.map((p) => num(`billing_price_${p}_${c}`))),
    ],
  },
  {
    id: "payments",
    fields: [
      { key: "active_payment_gateway", kind: "choice", choices: ["manual", "safepay", "bsecure"] },
      text("jazzcash_number"),
      text("easypaisa_number"),
      text("bank_account_name"),
      text("bank_account_number"),
      secret("safepay_merchant_key"),
      secret("safepay_secret_key"),
      { key: "safepay_environment", kind: "choice", choices: ["sandbox", "production"] },
      secret("bsecure_client_id"),
      secret("bsecure_client_secret"),
      { key: "bsecure_environment", kind: "choice", choices: ["sandbox", "production"] },
      num("deal_lock_min_amount"),
      num("deal_lock_max_amount"),
    ],
  },
];

const KNOWN = new Set(CONFIG_GROUPS.flatMap((g) => g.fields.map((f) => f.key)));

/** Where a value comes from (FBG-124): saved here, the server's environment, or the built-in default. */
export type ConfigSource = "db" | "env" | "default";
export type PlatformConfig = {
  values: Record<string, string>;
  setupComplete: boolean;
  missingRequired: string[];
  groups: ConfigGroup[];
  sources: Record<string, ConfigSource>;
  /** Keys set only by the server's environment: shown, never sent (the backend skips them). */
  readOnly: string[];
};

const META_KEYS = new Set(["setup_complete", "missing_required", "sources", "read_only"]);
const SOURCES = new Set<string>(["db", "env", "default"]);

/** The config answer as text values, with any key the catalogue doesn't know in an "other" group. */
export function readConfig(raw: Record<string, unknown>): PlatformConfig {
  const values: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (META_KEYS.has(k) || (v !== null && typeof v === "object")) continue;
    values[k] = v == null ? "" : String(v);
  }
  const sources: Record<string, ConfigSource> = {};
  if (raw.sources && typeof raw.sources === "object")
    for (const [k, v] of Object.entries(raw.sources as Record<string, unknown>)) if (SOURCES.has(String(v))) sources[k] = v as ConfigSource;
  const readOnly = Array.isArray(raw.read_only) ? (raw.read_only as unknown[]).map(String) : [];
  const other = Object.keys(values)
    .filter((k) => !KNOWN.has(k))
    .sort()
    .map(text);
  const groups = CONFIG_GROUPS.map((g) => ({ ...g, fields: g.fields.filter((f) => f.key in values) })).filter((g) => g.fields.length > 0);
  if (other.length) groups.push({ id: "other", fields: other });
  const missing = Array.isArray(raw.missing_required) ? (raw.missing_required as unknown[]).map(String).sort() : [];
  return { values, setupComplete: raw.setup_complete === true, missingRequired: missing, groups, sources, readOnly };
}

/** The `config.frozen_flag` refusal (FBG-119): the deploy doesn't allow a frozen module on; nothing was saved. */
export const FROZEN_REFUSED = "config.frozen_flag";

export const isOn = (v: string | undefined) => v === "true";

/** Changed keys only; a secret left empty keeps its value; read-only keys are never sent. */
export function configChanges(fields: ConfigField[], before: Record<string, string>, draft: Record<string, string>, readOnly: readonly string[] = []): Record<string, string> {
  const out: Record<string, string> = {};
  for (const f of fields) {
    if (readOnly.includes(f.key)) continue;
    const next = draft[f.key];
    if (next === undefined) continue;
    if (f.kind === "secret") {
      if (next.trim()) out[f.key] = next.trim();
    } else if (next !== (before[f.key] ?? "")) out[f.key] = f.kind === "flag" ? next : next.trim();
  }
  return out;
}

/** Number fields are whole, non-negative amounts (prices, deal lock bounds; 0 = no bound). */
export const isAmount = (v: string) => /^\d{1,12}$/.test(v.trim());

export function useConfig(enabled = true) {
  return useQuery({
    queryKey: systemKeys.config(),
    queryFn: ({ signal }) => configRetrieve({ signal }).then(readConfig),
    enabled,
  });
}

export function useSaveConfig() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (changes: Record<string, string>) => configPartialUpdate(changes).then((r) => readConfig(r as Record<string, unknown>)),
    onSuccess: (cfg) => {
      qc.setQueryData(systemKeys.config(), cfg);
      void qc.invalidateQueries({ queryKey: ["session"] }); // platform flags reach the session's `features`
    },
  });
}

/* ── Circuits ─────────────────────────────────────────────────────────────── */

export type Circuit = { service: string; state: string; errorRate: number | null; since: string | null };

/** `updated_at` is ISO 8601 or empty (FBG‑122). */
export function outageTime(v: string | undefined): string | null {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

/** One row per circuit, open first, then recovering, then by name. Outage info joins by service name. */
export function circuitRows(s: SlaStatus): Circuit[] {
  const rank = (state: string) => (state === "OPEN" ? 0 : state === "HALF_OPEN" ? 1 : 2);
  return Object.entries(s.circuits as Record<string, string>)
    .map(([service, state]) => {
      const o = (s.outages as Record<string, { is_open?: boolean; error_rate?: number; updated_at?: string } | undefined>)[service];
      return { service, state, errorRate: typeof o?.error_rate === "number" && o.error_rate > 0 ? o.error_rate : null, since: o?.is_open ? outageTime(o.updated_at) : null };
    })
    .sort((a, b) => rank(a.state) - rank(b.state) || a.service.localeCompare(b.service));
}

export function useSla() {
  return useQuery({
    queryKey: systemKeys.sla(),
    queryFn: ({ signal }) => slaStatusRetrieve({ signal }),
    refetchInterval: 30_000,
  });
}

export function useResetCircuit() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (service: string) => slaCircuitsResetCreate(encodeURIComponent(service)),
    onSettled: () => {
      void qc.invalidateQueries({ queryKey: systemKeys.sla() });
      void qc.invalidateQueries({ queryKey: ["admin", "overview", "circuits"] });
    },
  });
}

/* ── Security events ──────────────────────────────────────────────────────── */

export const EVENT_TYPES = ["sql_injection", "cross_tenant", "jwt_anomaly", "auth_failure", "rate_limit_blocked", "suspicious_header", "parameter_tampering"] as const;
export const SECURITY_PAGE = 20;
export type SecurityFilters = { type: string; ip: string; org: string; page: number };

const IP = /^(?:\d{1,3}(?:\.\d{1,3}){3}|[0-9a-f:]{2,39})$/i;
export const isIp = (v: string) => IP.test(v.trim());

export function readSecurityFilters(q: URLSearchParams): SecurityFilters {
  const type = q.get("type") ?? "";
  const ip = q.get("ip") ?? "";
  const org = q.get("org") ?? "";
  return {
    type: (EVENT_TYPES as readonly string[]).includes(type) ? type : "",
    ip: isIp(ip) ? ip.trim() : "",
    org: UUID.test(org) ? org.toLowerCase() : "",
    page: pageOf(q.get("page")),
  };
}

export function useSecurityEvents(f: SecurityFilters) {
  return useQuery({
    queryKey: systemKeys.security(f),
    queryFn: ({ signal }) => {
      const params: SecurityEventsListParams = { page: f.page };
      if (f.type) params.event_type = f.type;
      if (f.ip) params.ip = f.ip;
      if (f.org) params.org_id = f.org;
      return securityEventsList(params, { signal });
    },
    placeholderData: keepPreviousData,
  });
}

export function useSecurityChainCheck() {
  return useMutation({ mutationFn: (limit: number) => securityChainVerifyRetrieve({ limit }) });
}

/* ── Audit trail ──────────────────────────────────────────────────────────── */

export const AUDIT_CATEGORIES = ["admin", "organization", "privacy", "security", "ai", "listing"] as const;
export const AUDIT_PAGE = 50;


export type AuditFilters = { category: string; action: string; actor: string; org: string; targetType: string; targetId: string; from: string; to: string; page: number };
export const AUDIT_TEXT = ["action", "actor", "targetType", "targetId"] as const;
const PARAM: Record<(typeof AUDIT_TEXT)[number], "action" | "actor" | "target_type" | "target_id"> = { action: "action", actor: "actor", targetType: "target_type", targetId: "target_id" };

export function readAuditFilters(q: URLSearchParams): AuditFilters {
  const category = q.get("category") ?? "";
  const org = q.get("org") ?? "";
  const clip = (k: string) => (q.get(k) ?? "").trim().slice(0, 100);
  let from = q.get("from") ?? "";
  let to = q.get("to") ?? "";
  if (!isDay(from)) from = "";
  if (!isDay(to)) to = "";
  if (from && to && from > to) [from, to] = [to, from];
  return {
    category: (AUDIT_CATEGORIES as readonly string[]).includes(category) ? category : "",
    action: clip("action"),
    actor: clip("actor"),
    org: UUID.test(org) ? org.toLowerCase() : "",
    targetType: clip("target_type"),
    targetId: clip("target_id"),
    from,
    to,
    page: pageOf(q.get("page")),
  };
}

export function auditQuery(f: AuditFilters): AuditEventsRetrieveParams {
  const p: AuditEventsRetrieveParams = { limit: AUDIT_PAGE, offset: (f.page - 1) * AUDIT_PAGE };
  if (f.category) p.category = f.category as AuditEventsRetrieveParams["category"];
  for (const k of AUDIT_TEXT) if (f[k]) p[PARAM[k]] = f[k];
  if (f.org) p.organization = f.org;
  if (f.from) p.from = f.from;
  if (f.to) p.to = f.to;
  return p;
}

export function useAuditEvents(f: AuditFilters) {
  return useQuery({
    queryKey: systemKeys.audit(f),
    queryFn: ({ signal }) => auditEventsRetrieve(auditQuery(f), { signal }),
    placeholderData: keepPreviousData,
  });
}

export function useAuditChainCheck() {
  return useMutation({ mutationFn: () => auditEventsVerifyRetrieve() });
}

/** Short, readable form of a JSON value for the meta and details lists. */
export function show(v: unknown): string {
  if (v == null || v === "") return "—";
  if (typeof v === "string") return v;
  if (typeof v === "number" || typeof v === "boolean") return String(v);
  return JSON.stringify(v);
}

/* ── System log (SCR-ADM-040, FE-ADMIN-020) ───────────────────────────────── */

/**
 * `GET audit-log/` (`apps/core/views.AuditLogView` @ fdd14d2, `PlatformAudit` = super, ops, compliance):
 * the older admin log (`core.AuditLog`), mirrored into the audit trail as it is written (`apps/core/audit.py`).
 * Filters: `actor` = phone contains, `action` exact, `target_model` case-insensitive exact, `target_id` exact;
 * `limit` ≤ 200 (default 50), `offset`; newest first; `{count, limit, offset, results}`.
 */
export type { AuditLogEntry };
export const LOG_ACTIONS = ["create", "update", "delete", "login", "logout", "approve", "reject", "ban", "config"] as const;
export const LOG_PAGE = 50;
export type LogFilters = { action: string; actor: string; model: string; targetId: string; page: number };

export function readLogFilters(q: URLSearchParams): LogFilters {
  const action = q.get("action") ?? "";
  const clip = (k: string) => (q.get(k) ?? "").trim().slice(0, 100);
  return {
    action: (LOG_ACTIONS as readonly string[]).includes(action) ? action : "",
    actor: clip("actor"),
    model: clip("model"),
    targetId: clip("target_id"),
    page: pageOf(q.get("page")),
  };
}

export function logQuery(f: LogFilters): AuditLogListParams {
  const p: AuditLogListParams = { limit: LOG_PAGE, offset: (f.page - 1) * LOG_PAGE };
  if (f.action) p.action = f.action;
  if (f.actor) p.actor = f.actor;
  if (f.model) p.target_model = f.model;
  if (f.targetId) p.target_id = f.targetId;
  return p;
}

export function useSystemLog(f: LogFilters) {
  return useQuery({
    queryKey: systemKeys.log(f),
    queryFn: ({ signal }) => auditLogList(logQuery(f), { signal }),
    placeholderData: keepPreviousData,
  });
}
