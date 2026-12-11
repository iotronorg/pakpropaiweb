/**
 * FE-ADMIN-004 fraud desk (SCR-ADM-015 signals, 016 blacklist, 017 flagged accounts). Generated client;
 * no organization header. Checked in pakpropai@c045d69 + backend session 48 (`apps/verification/views.py`
 * FraudStatsView … FlaggedUsersView, `services.py` FraudCheckService):
 *
 *   GET    verification/fraud/stats/                 seven platform-wide counts
 *   GET    verification/fraud/alerts/?limit          newest first, ≤ limit (1–200, default 50); no paging
 *          {id, type: document_scan|verification|property, severity, phone, code, flags[], document_type, ai_score, detail (English), owner, created_at}
 *   GET    verification/fraud/blacklist/             entries in force (expired ones left out), newest first
 *   POST   verification/fraud/blacklist/ {token, reason, ttl_days?}   token stored lower-case, whitespace
 *          collapsed, 1–6 words (400 `blacklist.too_many_words`); reason required (400
 *          `blacklist.reason_required`); the same token again updates the entry (200, created: false; the
 *          first lister stays `added_by`) — 201 when new; ttl_days ≤ 3650, 0 = never
 *   DELETE verification/fraud/blacklist/{id}/        204; 404 when gone
 *   GET    verification/fraud/users/                 ≤ 100 phones: suspicious scans, heavy WhatsApp use
 *   POST   verification/fraud-check/ {query ≤ 500}   {risk, flags, recommendation, verify_steps, source}, with codes
 *          beside the fixed texts and `language` / `market` for the rest (FBG-165):
 *          blacklist words first (no AI cost), else the AI (rate-limited, may cost money)
 *
 * The fraud views are super/ops/compliance since session 48 (`admin.fraud`). Blacklist adds, updates and
 * removals are audited (backend session 49, FBG-110). How the blacklist is used: fraud checks look up every
 * run of one to six words in the text, so a phrase entry (a society name) matches the same words; report
 * jobs look up the owner's phone.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  verificationFraudAlertsRetrieve,
  verificationFraudBlacklistCreate,
  verificationFraudBlacklistDestroy,
  verificationFraudBlacklistRetrieve,
  verificationFraudCheckCreate,
  verificationFraudStatsRetrieve,
  verificationFraudUsersRetrieve,
} from "@/lib/api/generated/endpoints/verification/verification";
import type { FlaggedUser } from "@/lib/api/generated/model/flaggedUser";
import type { FraudCheckResult as FraudCheckAnswer } from "@/lib/api/generated/model/fraudCheckResult";
import type { FraudAlert } from "@/lib/api/generated/model/fraudAlert";
import type { FraudBlacklistEntry } from "@/lib/api/generated/model/fraudBlacklistEntry";
import type { FraudStats } from "@/lib/api/generated/model/fraudStats";

export type { FlaggedUser, FraudAlert, FraudBlacklistEntry, FraudStats };

export const ALERT_LIMIT = 100;
export const MAX_TOKEN = 200;
export const MAX_QUERY = 500;
/** A blacklist entry is one to six words (apps/verification/services.py MAX_PHRASE_WORDS). */
export const MAX_WORDS = 6;
/** Offered expiry choices in days; 0 = until removed. */
export const TTL_CHOICES = [0, 7, 30, 90, 365] as const;

export const fraudKeys = {
  all: ["admin", "fraud"] as const,
  stats: () => [...fraudKeys.all, "stats"] as const,
  alerts: () => [...fraudKeys.all, "alerts"] as const,
  blacklist: () => [...fraudKeys.all, "blacklist"] as const,
  users: () => [...fraudKeys.all, "users"] as const,
};

export function useFraudStats() {
  return useQuery({ queryKey: fraudKeys.stats(), queryFn: ({ signal }) => verificationFraudStatsRetrieve({ signal }) });
}

export function useFraudAlerts() {
  return useQuery({
    queryKey: fraudKeys.alerts(),
    queryFn: async ({ signal }) => (await verificationFraudAlertsRetrieve({ limit: ALERT_LIMIT }, { signal })).results,
  });
}

export function useBlacklist() {
  return useQuery({ queryKey: fraudKeys.blacklist(), queryFn: async ({ signal }) => (await verificationFraudBlacklistRetrieve({ signal })).results });
}

export function useFlaggedUsers() {
  return useQuery({ queryKey: fraudKeys.users(), queryFn: async ({ signal }) => (await verificationFraudUsersRetrieve({ signal })).results });
}

/** What the person typed, as the backend will store and match it (lower case, single spaces); null when empty, too long or over six words. */
export function normaliseToken(raw: string): string | null {
  const words = raw.toLowerCase().split(/\s+/).filter(Boolean);
  const v = words.join(" ");
  return v && words.length <= MAX_WORDS && v.length <= MAX_TOKEN ? v : null;
}

/** The blacklist form field a backend refusal belongs to (FBG-110), or null. */
export function blacklistRefusalField(code: string): "token" | "reason" | null {
  if (code === "blacklist.too_many_words") return "token";
  if (code === "blacklist.reason_required") return "reason";
  return null;
}

export function useAddToBlacklist() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { token: string; reason: string; ttlDays: number }) =>
      verificationFraudBlacklistCreate({ token: v.token, reason: v.reason, ...(v.ttlDays > 0 ? { ttl_days: v.ttlDays } : {}) }),
    onSettled: () => Promise.all([qc.invalidateQueries({ queryKey: fraudKeys.blacklist() }), qc.invalidateQueries({ queryKey: fraudKeys.stats() })]),
  });
}

export function useRemoveFromBlacklist() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => verificationFraudBlacklistDestroy(id),
    onSettled: () => Promise.all([qc.invalidateQueries({ queryKey: fraudKeys.blacklist() }), qc.invalidateQueries({ queryKey: fraudKeys.stats() })]),
  });
}

export type FraudCheckResult = {
  /** Codes of the fixed answers; empty when the words are the AI's. `stepCodes[i]` says `verifySteps[i]`. */
  flagCodes: string[];
  stepCodes: string[];
  recommendationCode: string;
  token: string;
  /** The language of the texts. */
  language: string;
  risk: "high" | "medium" | "low" | "unknown" | string;
  flags: string[];
  recommendation: string;
  verifySteps: string[];
  source: "blacklist" | "ai" | "fallback" | string;
};

const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x) => x != null).map(String).filter(Boolean) : []);

/** The AI's part of the answer is loosely shaped: read only the documented keys, as text. */
export function readCheck(raw: { [K in keyof FraudCheckAnswer]?: unknown }): FraudCheckResult {
  return {
    risk: String(raw.risk ?? "unknown").toLowerCase(),
    flags: strings(raw.flags),
    recommendation: raw.recommendation == null ? "" : String(raw.recommendation),
    verifySteps: strings(raw.verify_steps),
    source: String(raw.source ?? ""),
    flagCodes: strings(raw.flag_codes),
    stepCodes: strings(raw.verify_step_codes),
    recommendationCode: raw.recommendation_code == null ? "" : String(raw.recommendation_code),
    token: String((raw.params as { token?: unknown } | null | undefined)?.token ?? ""),
    language: String(raw.language ?? "en"),
  };
}

export function useFraudCheck() {
  return useMutation({ mutationFn: async (v: { query: string; language: string; market: string }) =>
      readCheck(await verificationFraudCheckCreate({ query: v.query, language: v.language, ...(v.market ? { market: v.market } : {}) })),
  });
}
