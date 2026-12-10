/**
 * FE-ADMIN-016 observability (SCR-ADM-037, `admin.system`: super and ops admins = backend `PlatformSystem`).
 * Contracts in `apps/observability/{views,metrics_collector,openapi}.py` (backend session 50, FBG-129):
 *
 *  observability/metrics/  {error_distribution: {"<type>:<status>": n} today (server day), dlq_depth (WhatsApp
 *                          inbound messages whose retries ran out), reserved_tasks (taken by workers, not
 *                          started), p99_latencies: {route: ms over the last 24 h, 0 = no samples},
 *                          active_connections: {websocket, celery_workers, redis, postgres}, as_of}
 *  observability/traces/   ?route&hours (1–720, default 24) → {route, hours, p50_ms, p95_ms, p99_ms, sample_count},
 *                          percentiles over the durations recorded in that window. Only `whatsapp.webhook`
 *                          records samples so far; other routes answer "no samples".
 *  observability/health/   {exporter_reachable, exporter_url (no credentials), span_processor_queue_depth (-1 unknown)}
 *
 * Each read degrades to zeros on the backend when Redis/Celery are unreachable; it never errors for that.
 */
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  observabilityHealthRetrieve,
  observabilityMetricsRetrieve,
  observabilityTracesRetrieve,
} from "@/lib/api/generated/endpoints/observability/observability";

export const SLO_MS = 500;
export const METRICS_REFRESH_MS = 15_000;
export const CONNECTIONS = ["websocket", "celery_workers", "redis", "postgres"] as const;

export const obsKeys = {
  all: ["admin", "observability"] as const,
  metrics: () => [...obsKeys.all, "metrics"] as const,
  route: (route: string, hours: number) => [...obsKeys.all, "route", route, hours] as const,
  health: () => [...obsKeys.all, "health"] as const,
};

export function useObsMetrics() {
  return useQuery({
    queryKey: obsKeys.metrics(),
    queryFn: ({ signal }) => observabilityMetricsRetrieve({ signal }),
    refetchInterval: METRICS_REFRESH_MS,
  });
}

/** Windows offered for one route's timings, in hours (backend: 1–720). */
export const ROUTE_WINDOWS = [1, 24, 168, 720] as const;
export type RouteWindow = (typeof ROUTE_WINDOWS)[number];
export const DEFAULT_WINDOW: RouteWindow = 24;

export function readWindow(v: string | null): RouteWindow {
  const n = Number(v);
  return (ROUTE_WINDOWS as readonly number[]).includes(n) ? (n as RouteWindow) : DEFAULT_WINDOW;
}

export function useRouteLatency(route: string, hours: RouteWindow) {
  return useQuery({
    queryKey: obsKeys.route(route, hours),
    queryFn: ({ signal }) => observabilityTracesRetrieve({ route, hours }, { signal }),
    enabled: route !== "",
    refetchInterval: 30_000,
    placeholderData: keepPreviousData,
  });
}

export function useOtelHealth() {
  return useQuery({
    queryKey: obsKeys.health(),
    queryFn: ({ signal }) => observabilityHealthRetrieve({ signal }),
    refetchInterval: 60_000,
  });
}

/** Errors today, most first: `"<type>:<status>"` split at the last colon (a type may itself hold colons). */
export function errorRows(dist: Record<string, number> | null | undefined): Array<{ key: string; type: string; status: string; count: number }> {
  return Object.entries(dist ?? {})
    .filter(([, n]) => typeof n === "number" && n > 0)
    .map(([key, count]) => {
      const i = key.lastIndexOf(":");
      const status = i > 0 ? key.slice(i + 1) : "";
      return /^\d{3}$/.test(status) ? { key, type: key.slice(0, i), status, count } : { key, type: key, status: "", count };
    })
    .sort((a, b) => b.count - a.count || a.key.localeCompare(b.key));
}

export type LatencyTone = "success" | "warning" | "danger" | "neutral";
/** Against the 500 ms objective: under 200 ms good, under 500 ms close, else over. 0 = no samples. */
export function latencyTone(ms: number | null | undefined): LatencyTone {
  if (!ms || ms <= 0) return "neutral";
  if (ms < 200) return "success";
  if (ms < SLO_MS) return "warning";
  return "danger";
}

/** Waiting-task backlog: none, some, or critical over 50 (the legacy page's thresholds). */
export function backlogTone(n: number): "success" | "warning" | "danger" {
  return n <= 0 ? "success" : n > 50 ? "danger" : "warning";
}

/** WhatsApp dead letters: any message whose retries ran out needs a person. */
export function deadLetterTone(n: number): "success" | "danger" {
  return n <= 0 ? "success" : "danger";
}
