/**
 * Reports, shared by the console (FE-ADMIN-017) and the workspace (FE-ANL-005, SCR-ORG-084). Contracts in
 * `apps/reports/{views,exports}.py` @ 38f8bf6:
 *
 *  GET  reports/mine/?organization the caller's last 50 reports; since backend session 51 (FBG-142)
 *                                  `organization=<uuid>|none` keeps those made in one organization (an older
 *                                  backend ignores it and answers every organization's); PDFs carry `file_url`
 *                                  when ready, CSV exports never do
 *  POST reports/generate/          AI report: 202 queued (pending → generating → ready|failed); 400 type/required,
 *                                  404 listing, 429 throttled. `leads_csv`/`listings_csv`: owners and org admins of
 *                                  the active organization (403 otherwise), 202 already "ready"; optional filters
 *                                  `status`, and for leads `created_after`/`created_before` (ISO; a bare day is
 *                                  midnight UTC; `created_before` excludes its moment) — not in the schema (FBG-142)
 *  GET  reports/{id}/download/     CSV: built now and streamed, only to the person who asked (404 otherwise),
 *                                  every download recorded in the organization's audit log; 409 when not ready
 *  GET  reports/monthly/           report readers (owner, org admin, team and sales managers, viewer): the
 *                                  organization's monthly PDFs, newest 24, made on the 1st for the month before
 */
import { useMutation, useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { reportsGenerateCreate, reportsMineList, reportsMonthlyList } from "@/lib/api/generated/endpoints/reports/reports";
import type { ReportHistoryItem } from "@/lib/api/generated/model/reportHistoryItem";
import { wallToIso } from "@/features/calendar/time";
import { generateBody, type GenerateInput } from "./generate";

export const REPORT_STATES = ["pending", "generating", "ready", "failed"] as const;
export const CSV_TYPES = ["leads_csv", "listings_csv"] as const;
export type CsvType = (typeof CSV_TYPES)[number];
export const isCsv = (type: string): type is CsvType => (CSV_TYPES as readonly string[]).includes(type);

const busy = (r: { status: string }) => r.status === "pending" || r.status === "generating";

/** Generated reports: refreshed every 15 s while one is still being made. */
export function useMyReports(queryKey: QueryKey, organization?: string) {
  return useQuery({
    queryKey,
    queryFn: ({ signal }) => reportsMineList(organization ? { organization } : undefined, { signal }),
    refetchInterval: (q) => (q.state.data?.some(busy) ? 15_000 : false),
  });
}

export function useGenerateReport(mineKey: QueryKey) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: GenerateInput) => reportsGenerateCreate(generateBody(v)),
    onSuccess: () => qc.invalidateQueries({ queryKey: mineKey }),
  });
}

/* ── CSV exports ─────────────────────────────────────────────────────────── */

/** `timeZone`: the days are the person's (UX-AUD-117); without one, UTC days as before. */
export type ExportInput = { type: CsvType; status: string; from: string; to: string; timeZone?: string };

const DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
/** A real calendar day: the backend answers 500 for 2026-02-31 or 2026-13-01 (FBG-159), so they are never sent. */
const DAY = {
  test(v: string) {
    if (!DAY_PATTERN.test(v)) return false;
    const [y, m, d] = v.split("-").map(Number);
    const at = new Date(Date.UTC(y, m - 1, d));
    return at.getUTCFullYear() === y && at.getUTCMonth() === m - 1 && at.getUTCDate() === d;
  },
};
const nextDay = (d: string) => {
  const t = new Date(`${d}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + 1);
  return t.toISOString().slice(0, 10);
};

/** Checks the days (the backend reads them only when the file is downloaded, and then fails the download). */
export function checkExport(v: ExportInput): Partial<Record<"from" | "to", "day" | "order">> {
  if (v.type !== "leads_csv") return {};
  const out: ReturnType<typeof checkExport> = {};
  if (v.from && !DAY.test(v.from)) out.from = "day";
  if (v.to && !DAY.test(v.to)) out.to = "day";
  if (!out.from && !out.to && v.from && v.to && v.from > v.to) out.to = "order";
  return out;
}

/**
 * The body: status, and for leads the days with the last day included. With a time zone the days start at
 * that zone's midnight (an ISO instant, which the backend accepts); without one they are UTC days.
 */
export function exportBody(v: ExportInput): Record<string, string> {
  const body: Record<string, string> = { report_type: v.type };
  if (v.status) body.status = v.status;
  const start = (day: string) => (v.timeZone ? (wallToIso(`${day}T00:00`, v.timeZone) ?? day) : day);
  if (v.type === "leads_csv") {
    if (v.from) body.created_after = start(v.from);
    if (v.to) body.created_before = start(nextDay(v.to));
  }
  return body;
}

/** The file name the backend gives (`leads-YYYYMMDD.csv`), from the local day. */
export function exportFileName(type: string, now = new Date()) {
  const d = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;
  return `${type.replace(/_csv$/, "")}-${d}.csv`;
}

/** Downloads a CSV export through the API (it needs the sign-in) and saves it. */
export async function downloadCsv(r: Pick<ReportHistoryItem, "id" | "report_type">) {
  const { data } = await api.get<Blob>(`/reports/${r.id}/download/`, { responseType: "blob" });
  const url = URL.createObjectURL(data instanceof Blob ? data : new Blob([data as BlobPart], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = exportFileName(r.report_type);
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

/** Starts an export and downloads it straight away (it is ready at once). */
export function useExport(mineKey: QueryKey) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (v: ExportInput) => {
      const { data } = await api.post<{ id: string; report_type: string; status: string }>("/reports/generate/", exportBody(v));
      await downloadCsv({ id: data.id, report_type: data.report_type || v.type });
      return data;
    },
    onSettled: () => qc.invalidateQueries({ queryKey: mineKey }),
  });
}

/* ── Monthly reports ─────────────────────────────────────────────────────── */

export function useMonthlyReports(queryKey: QueryKey, enabled: boolean) {
  return useQuery({ queryKey, queryFn: ({ signal }) => reportsMonthlyList(undefined, { signal }), enabled, staleTime: 5 * 60_000 });
}

/** A stored file address the browser may open (never a script or relative address). */
export const safeFileUrl = (u: string | null | undefined) => (u && /^https?:\/\//i.test(u) ? u : null);
