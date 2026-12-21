/**
 * FE-ACC-001 part 2: privacy endpoints, checked against pakpropai@c045d69 (code and live).
 *
 *   GET me/preferences/               {consent, consent_text, items[]}
 *   PUT me/preferences/consent/       {consent}; turning it off deletes every item and the 90-day activity
 *   DELETE me/preferences/            forget every item, memory stays on
 *   DELETE me/preferences/{id}/       forget one item
 *   POST compliance/export/           202 {id, status}; 200 with the open request if one is under an hour old
 *   GET compliance/export/{id}/       {id, status, requested_at, expires_at}; own exports only (404 otherwise)
 *   GET compliance/export/{id}/download/   JSON file; 404 once expired (7 days by default)
 *   GET compliance/export/            {results: own exports, newest first, at most 20} (FBG-084)
 *   GET compliance/consent/           {results: [{purpose, chosen, is_active, editable, updated_at}]} (FBG-083)
 *   POST compliance/consent/          {purpose, revoke} → {purpose, is_active}; AI memory is not editable there
 *   DELETE compliance/my-data/        202 (cookies cleared), or 409 with a code (FBG-085): owners, staff, reservations.
 *                                     The account is blocked at once. There is no undo and no status to read.
 *
 * Not used:
 *   compliance/rtbf/* is for admins erasing a customer, not for deleting your own account.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";

/* ── AI memory ────────────────────────────────────────────────────────────── */

export type MemoryItem = {
  id: string;
  market: string;
  key: string;
  value: unknown;
  source: "stated" | "inferred";
  confidence: number;
  updated_at: string;
};
export type Memory = { consent: boolean; consent_text: string; items: MemoryItem[] };

export const MEMORY_KEY = ["account", "ai-memory"] as const;

export function useMemory() {
  return useQuery({ queryKey: MEMORY_KEY, queryFn: async () => (await api.get<Memory>("/me/preferences/")).data });
}

export function useSetMemory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (consent: boolean) => (await api.put<Memory>("/me/preferences/consent/", { consent })).data,
    onSuccess: (data) => qc.setQueryData(MEMORY_KEY, data),
  });
}

/** Forget one item, or everything when no id is given. */
export function useForget() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id?: string) => {
      await api.delete(id ? `/me/preferences/${id}/` : "/me/preferences/");
    },
    onSuccess: (_d, id) => {
      qc.setQueryData<Memory>(MEMORY_KEY, (m) => m && { ...m, items: id ? m.items.filter((i) => i.id !== id) : [] });
    },
    // Already gone (the backend re-infers items): show the real list.
    onError: () => void qc.invalidateQueries({ queryKey: MEMORY_KEY }),
  });
}

/* ── Choices ──────────────────────────────────────────────────────────────── */

export type ConsentRow = { purpose: string; is_active: boolean; editable: boolean };

/** The purposes this page has texts for, in order; AI memory has its own card. */
export const CONSENT_PURPOSES = ["ai_processing", "marketing", "analytics"] as const;
export type ConsentPurpose = (typeof CONSENT_PURPOSES)[number];
export const CONSENT_KEY = ["account", "consent"] as const;

export function useConsents() {
  return useQuery({
    queryKey: CONSENT_KEY,
    queryFn: async () => (await api.get<{ results: ConsentRow[] }>("/compliance/consent/")).data.results,
  });
}

export function useSetConsent() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ purpose, on }: { purpose: ConsentPurpose; on: boolean }) =>
      (await api.post<{ purpose: string; is_active: boolean }>("/compliance/consent/", { purpose, revoke: !on })).data,
    onSuccess: (r) =>
      qc.setQueryData<ConsentRow[]>(CONSENT_KEY, (rows) => rows?.map((x) => (x.purpose === r.purpose ? { ...x, is_active: r.is_active } : x))),
  });
}

/* ── Data export ──────────────────────────────────────────────────────────── */

export type ExportStatus = "pending" | "processing" | "ready" | "expired";
export type DataExport = { id: string; status: ExportStatus; requested_at: string; expires_at: string | null };

/** The file's end date counts even before the hourly cleanup marks the request expired. */
export function exportState(e: DataExport, now: Date = new Date()): ExportStatus {
  return e.status === "ready" && e.expires_at && new Date(e.expires_at) <= now ? "expired" : e.status;
}

export const EXPORT_POLL_MS = 5_000;

export function useDataExport(id: string) {
  return useQuery({
    queryKey: ["account", "export", id],
    queryFn: async () => (await api.get<DataExport>(`/compliance/export/${id}/`)).data,
    refetchInterval: (q) => (q.state.data && ["pending", "processing"].includes(q.state.data.status) ? EXPORT_POLL_MS : false),
  });
}

/** Newest first, at most 20 (FBG-084). */
export function useExports() {
  return useQuery({
    queryKey: ["account", "exports"],
    queryFn: async () => (await api.get<{ results: DataExport[] }>("/compliance/export/")).data.results,
  });
}

export const requestExport = async () => (await api.post<{ id: string }>("/compliance/export/")).data.id;

export async function downloadExport(id: string): Promise<void> {
  const { data } = await api.get<Blob>(`/compliance/export/${id}/download/`, { responseType: "blob" });
  const url = URL.createObjectURL(data);
  const a = document.createElement("a");
  a.href = url;
  a.download = `realtron-data-${id}.json`;
  a.click();
  URL.revokeObjectURL(url);
}

/* ── Account deletion ─────────────────────────────────────────────────────── */

export const deleteMyAccount = () => api.delete("/compliance/my-data/");

export type DeleteBlock = "owner" | "staff" | "reservation";
const BLOCKS: Record<string, DeleteBlock> = {
  "account.owns_organization": "owner",
  "account.staff": "staff",
  "account.reservation_open": "reservation",
};
/** Why a deletion was refused, from the 409's code (FBG-085). */
export const deleteBlock = (code: string): DeleteBlock | null => BLOCKS[code] ?? null;
