"use client";

/**
 * FE-ADMIN-016 observability (SCR-ADM-037, `/admin/observability`, `admin.system`). Replaces the legacy page
 * (English only, no error state): the same figures — errors today, waiting tasks, slowest-request time per
 * route against the 500 ms objective, open connections, one route's timings — plus the trace exporter's health.
 * Refreshes every 15 s; the route is kept in the address (`?route=`).
 */
import { RefreshCw } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatTile } from "@/components/ui/StatTile";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Card } from "@/components/ui/Surface";
import { formatDateTime, formatNumber, type AppLocale } from "@/lib/format";
import { useSession } from "@/lib/session/use-session";
import { Code, Header, useSetParams } from "./AiPages";
import { CONNECTIONS, SLO_MS, backlogTone, errorRows, latencyTone, useObsMetrics, useOtelHealth, useRouteLatency } from "./observability-api";

function Section({ id, title, help, children }: { id: string; title: string; help?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-2">
      <h2 id={id} className="text-lg font-semibold text-default">
        {title}
      </h2>
      {help && <p className="text-sm text-muted">{help}</p>}
      {children}
    </section>
  );
}

export function ObservabilityPage() {
  const t = useTranslations("admin.observability");
  const locale = useLocale() as AppLocale;
  const { data: session } = useSession();
  const timeZone = session?.timeZone ?? undefined;
  const search = useSearchParams();
  const setParams = useSetParams();
  const metrics = useObsMetrics();
  const health = useOtelHealth();
  const n = (v: number) => formatNumber(v, { locale });
  const ms = (v: number | null | undefined) => (v && v > 0 ? t("ms", { n: formatNumber(v, { locale, maximumFractionDigits: 1 }) }) : t("noSamples"));

  const m = metrics.data;
  const routes = Object.keys(m?.p99_latencies ?? {});
  const asked = search.get("route") ?? "";
  const route = routes.includes(asked) ? asked : (routes[0] ?? "");

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Header title={t("title")} subtitle={t("subtitle")}>
        <div className="flex items-center gap-3">
          {m && (
            <span className="text-xs text-muted" aria-live="polite">
              {t("asOf", { time: formatDateTime(m.as_of, { locale, timeZone }) })}
            </span>
          )}
          <Button variant="secondary" size="sm" icon={<RefreshCw aria-hidden className="size-4" />} loading={metrics.isFetching} onClick={() => void metrics.refetch()}>
            {t("refresh")}
          </Button>
        </div>
      </Header>

      {metrics.isError && !m ? (
        <ErrorState error={metrics.error} onRetry={() => void metrics.refetch()} />
      ) : (
        <>
          <Section id="obs-health" title={t("health.title")} help={t("health.help")}>
            <ExporterHealth health={health} />
          </Section>

          <Section id="obs-connections" title={t("connections.title")}>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {CONNECTIONS.map((k) => (
                <StatTile key={k} label={t(`connections.${k}`)} value={m ? n(m.active_connections[k] ?? 0) : "—"} loading={metrics.isPending} />
              ))}
            </div>
          </Section>

          <Section id="obs-backlog" title={t("backlog.title")} help={t("backlog.help")}>
            {metrics.isPending || !m ? (
              <Skeleton className="h-20 w-56" />
            ) : (
              <Card className="inline-flex items-center gap-3 px-5 py-4">
                <span className="text-3xl font-semibold tabular-nums text-default">{n(m.dlq_depth)}</span>
                <StatusBadge tone={backlogTone(m.dlq_depth)} label={t(`backlog.${backlogTone(m.dlq_depth)}`)} />
              </Card>
            )}
          </Section>

          <Section id="obs-errors" title={t("errors.title")} help={t("errors.help")}>
            {metrics.isPending || !m ? <Skeleton className="h-32 w-full" /> : <ErrorsTable dist={m.error_distribution} />}
          </Section>

          <Section id="obs-latency" title={t("latency.title")} help={t("latency.help", { slo: n(SLO_MS) })}>
            {metrics.isPending || !m ? (
              <Skeleton className="h-48 w-full" />
            ) : routes.length === 0 ? (
              <Card>
                <EmptyState title={t("latency.empty")} />
              </Card>
            ) : (
              <Card className="overflow-x-auto p-0" tabIndex={0} role="region" aria-label={t("latency.title")}>
                <table className="w-full text-sm">
                  <caption className="sr-only">{t("latency.title")}</caption>
                  <thead className="bg-subtle text-xs text-muted">
                    <tr>
                      <th scope="col" className="px-4 py-2 text-start font-medium">{t("latency.route")}</th>
                      <th scope="col" className="px-4 py-2 text-end font-medium">{t("latency.p99")}</th>
                      <th scope="col" className="px-4 py-2 text-start font-medium">{t("latency.against")}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-default">
                    {routes.map((r) => {
                      const v = m.p99_latencies[r];
                      const tone = latencyTone(v);
                      return (
                        <tr key={r}>
                          <td className="px-4 py-2"><Code>{r}</Code></td>
                          <td className="px-4 py-2 text-end tabular-nums">{ms(v)}</td>
                          <td className="px-4 py-2">{tone !== "neutral" && <StatusBadge tone={tone} label={t(`latency.tone.${tone}`)} />}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </Card>
            )}
          </Section>

          <Section id="obs-route" title={t("route.title")} help={t("route.help")}>
            <RouteTimings routes={routes} route={route} onRoute={(r) => setParams({ route: r === routes[0] ? null : r })} ms={ms} />
          </Section>
        </>
      )}
    </div>
  );
}

function ExporterHealth({ health }: { health: ReturnType<typeof useOtelHealth> }) {
  const t = useTranslations("admin.observability.health");
  const locale = useLocale() as AppLocale;
  if (health.isPending) return <Skeleton className="h-20 w-full" />;
  if (health.isError) return <ErrorState error={health.error} onRetry={() => void health.refetch()} />;
  const h = health.data;
  return (
    <Card className="p-4">
      <dl className="grid gap-x-6 gap-y-3 text-sm sm:grid-cols-3">
        <div>
          <dt className="text-muted">{t("exporter")}</dt>
          <dd className="mt-1">
            <StatusBadge tone={h.exporter_reachable ? "success" : "danger"} label={h.exporter_reachable ? t("reachable") : t("unreachable")} />
          </dd>
        </div>
        <div className="min-w-0">
          <dt className="text-muted">{t("url")}</dt>
          <dd className="mt-1">{h.exporter_url ? <Code>{h.exporter_url}</Code> : "—"}</dd>
        </div>
        <div>
          <dt className="text-muted">{t("queue")}</dt>
          <dd className="mt-1 tabular-nums">{h.span_processor_queue_depth < 0 ? t("unknown") : formatNumber(h.span_processor_queue_depth, { locale })}</dd>
        </div>
      </dl>
    </Card>
  );
}

function ErrorsTable({ dist }: { dist: Record<string, number> }) {
  const t = useTranslations("admin.observability.errors");
  const locale = useLocale() as AppLocale;
  const rows = errorRows(dist);
  if (rows.length === 0) {
    return (
      <Card>
        <EmptyState title={t("empty")} />
      </Card>
    );
  }
  const max = Math.max(...rows.map((r) => r.count));
  return (
    <Card className="overflow-x-auto p-0" tabIndex={0} role="region" aria-label={t("title")}>
      <table className="w-full text-sm">
        <caption className="sr-only">{t("title")}</caption>
        <thead className="bg-subtle text-xs text-muted">
          <tr>
            <th scope="col" className="px-4 py-2 text-start font-medium">{t("type")}</th>
            <th scope="col" className="px-4 py-2 text-start font-medium">{t("status")}</th>
            <th scope="col" className="px-4 py-2 text-end font-medium">{t("count")}</th>
            <th scope="col" className="w-1/3 px-4 py-2"><span className="sr-only">{t("share")}</span></th>
          </tr>
        </thead>
        <tbody className="divide-y divide-default">
          {rows.map((r) => (
            <tr key={r.key}>
              <td className="px-4 py-2"><Code>{r.type}</Code></td>
              <td className="px-4 py-2 tabular-nums">{r.status || "—"}</td>
              <td className="px-4 py-2 text-end tabular-nums">{formatNumber(r.count, { locale })}</td>
              <td className="px-4 py-2" aria-hidden>
                <span className="block h-2 rounded-full bg-subtle">
                  <span className="block h-2 rounded-full bg-danger-solid" style={{ width: `${Math.max(2, (r.count / max) * 100)}%` }} />
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </Card>
  );
}

function RouteTimings({ routes, route, onRoute, ms }: { routes: string[]; route: string; onRoute: (r: string) => void; ms: (v: number | null | undefined) => string }) {
  const t = useTranslations("admin.observability.route");
  const locale = useLocale() as AppLocale;
  const q = useRouteLatency(route);
  if (routes.length === 0) return null;
  return (
    <div className="space-y-3">
      <div className="max-w-xs">
        <Field label={t("pick")}>
          <Select value={route} onValueChange={onRoute} options={routes.map((r) => ({ value: r, label: r }))} />
        </Field>
      </div>
      {q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : (
        <>
          <div className="grid grid-cols-3 gap-3">
            {(["p50_ms", "p95_ms", "p99_ms"] as const).map((k) => (
              <StatTile key={k} label={t(k)} value={q.data ? ms(q.data[k]) : "—"} loading={q.isPending} />
            ))}
          </div>
          {q.data && <p className="text-xs text-muted">{t("samples", { count: q.data.sample_count, shown: formatNumber(q.data.sample_count, { locale }) })}</p>}
        </>
      )}
    </div>
  );
}
