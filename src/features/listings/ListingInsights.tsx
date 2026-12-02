"use client";

/**
 * FE-PROP-008 listing detail tabs (SCR-ORG-062): Insights, Verification, Similar.
 * Each tab mounts only when opened (Radix), so its requests run on demand.
 */
import { ArrowDownRight, ArrowUpRight, ExternalLink, ImageOff, ShieldCheck } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatTile } from "@/components/ui/StatTile";
import { StatusBadge, type Tone } from "@/components/ui/StatusBadge";
import { Alert, Card } from "@/components/ui/Surface";
import { isRTL } from "@/i18n/config";
import { toApiError } from "@/lib/api/errors";
import { formatDate, formatDateTime, formatMoney, formatNumber, type AppLocale } from "@/lib/format";
import { listingSize } from "@/lib/listings";
import { useCan } from "@/lib/permissions/react";
import type { WorkspaceOrgId } from "@/lib/session/types";
import { useSession } from "@/lib/session/use-session";
import type { ListingDetail, ListingRow } from "./api";
import {
  COUNTERS,
  useCertificate,
  useListingPerformance,
  usePriceContext,
  usePriceHistory,
  useVerifications,
  useRequestVerification,
  useSimilarListings,
  type ListingPerformance,
  type PriceContext,
  type PriceHistoryRow,
} from "./insights";

type T = ReturnType<typeof useTranslations<"listings.insights">>;

/** Keep "5.8%" in order inside Urdu/Arabic sentences (LTR isolate). */
const isolate = (text: string, locale: AppLocale) => (isRTL(locale) ? `\u2066${text}\u2069` : text);

/** Card section heading (h2 under the page h1; the tab panel has no heading of its own). */
function SectionTitle({ title, description }: { title: string; description?: string }) {
  return (
    <div className="mb-4">
      <h2 className="text-lg font-semibold text-default">{title}</h2>
      {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
    </div>
  );
}

/* ── Insights ─────────────────────────────────────────────────────────── */

export function InsightsTab({ orgId, listing, manage }: { orgId: WorkspaceOrgId; listing: ListingDetail; manage: boolean }) {
  return (
    <div className="space-y-5">
      {manage && <PerformanceCard orgId={orgId} id={listing.id} />}
      <PriceContextCard orgId={orgId} listing={listing} />
      <PriceHistoryCard orgId={orgId} id={listing.id} />
    </div>
  );
}

function PerformanceCard({ orgId, id }: { orgId: WorkspaceOrgId; id: string }) {
  const t = useTranslations("listings.insights");
  const locale = useLocale() as AppLocale;
  const q = useListingPerformance(orgId, id, true);
  const pct = (v: number | null) => (v == null ? "—" : isolate(`${formatNumber(v, { locale, maximumFractionDigits: 1 })}%`, locale));

  return (
    <Card className="p-4 md:p-6">
      <SectionTitle
        title={t("performance.title")}
        description={q.data ? t("performance.period", { from: formatDate(q.data.from, { locale }), to: formatDate(q.data.to, { locale }) }) : undefined}
      />
      {q.error ? (
        toApiError(q.error).kind === "not_found" ? <p className="text-sm text-muted">{t("performance.notAvailable")}</p> : <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {COUNTERS.map((c) => {
              const rate = c === "detail_views" ? q.data?.totals.view_rate_pct : c === "saves" ? q.data?.totals.save_rate_pct : c === "enquiries" ? q.data?.totals.enquiry_rate_pct : undefined;
              return (
                <StatTile
                  key={c}
                  loading={q.isPending}
                  label={t(`performance.${c}`)}
                  value={q.data ? formatNumber(q.data.totals[c], { locale }) : ""}
                  hint={rate !== undefined ? t(`performance.rate.${c}` as "performance.rate.saves", { pct: pct(rate ?? null) }) : undefined}
                />
              );
            })}
          </div>
          {q.data?.daily && <DailyBars data={q.data} t={t} locale={locale} />}
        </>
      )}
    </Card>
  );
}

/** Detail views per day — one series, so no legend; hover/focus a day to read it; table for screen readers. */
function DailyBars({ data, t, locale }: { data: ListingPerformance; t: T; locale: AppLocale }) {
  const days = data.daily ?? [];
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(1, ...days.map((d) => d.detail_views));
  const total = days.reduce((s, d) => s + d.detail_views, 0);
  const shown = active != null ? days[active] : null;
  const label = (d: { day: string }) => formatDate(d.day, { locale });

  return (
    <figure className="mt-5">
      <figcaption className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
        <span className="font-medium text-default">{t("performance.dailyTitle")}</span>
        <span className="tabular-nums text-muted" aria-live="polite">
          {shown ? t("performance.dayValue", { day: label(shown), count: shown.detail_views }) : t("performance.hoverHint")}
        </span>
      </figcaption>
      {total === 0 ? (
        <p className="mt-3 text-sm text-muted">{t("performance.noViews")}</p>
      ) : (
        <div className="mt-3 flex h-28 items-end gap-0.5 border-b border-default" aria-hidden onMouseLeave={() => setActive(null)}>
          {days.map((d, i) => (
            <div
              key={d.day}
              className="flex h-full min-w-0 flex-1 cursor-default items-end"
              onMouseEnter={() => setActive(i)}
            >
              <div
                className={`w-full rounded-t-[4px] ${active === i ? "bg-brand-solid-hover" : "bg-brand-solid"}`}
                style={{ height: d.detail_views ? `${Math.max(4, (d.detail_views / max) * 100)}%` : 0 }}
              />
            </div>
          ))}
        </div>
      )}
      {total > 0 && (
        <div className="mt-1 flex justify-between text-xs text-muted" aria-hidden>
          <span>{label(days[0])}</span>
          <span>{label(days[days.length - 1])}</span>
        </div>
      )}
      {/* sr-only on a <table> itself doesn't shrink it (tables ignore width) and it overflowed in RTL. */}
      <div className="sr-only">
      <table>
        <caption>{t("performance.dailyTitle")}</caption>
        <thead>
          <tr><th scope="col">{t("performance.day")}</th>{COUNTERS.map((c) => <th key={c} scope="col">{t(`performance.${c}`)}</th>)}</tr>
        </thead>
        <tbody>
          {days.map((d) => (
            <tr key={d.day}><th scope="row">{label(d)}</th>{COUNTERS.map((c) => <td key={c}>{d[c]}</td>)}</tr>
          ))}
        </tbody>
      </table>
      </div>
    </figure>
  );
}

const CONFIDENCE_TONE: Record<string, Tone> = { high: "success", medium: "warning", low: "neutral" };

function PriceContextCard({ orgId, listing }: { orgId: WorkspaceOrgId; listing: ListingDetail }) {
  const t = useTranslations("listings.insights");
  const locale = useLocale() as AppLocale;
  const q = usePriceContext(orgId, listing.id);
  const money = (v: number, cur: string) => formatMoney(v, cur, { locale });

  let body: React.ReactNode;
  if (q.isPending) body = <Skeleton className="h-32 w-full" />;
  else if (q.error) {
    const e = toApiError(q.error);
    body = e.status === 429 ? <p className="text-sm text-muted">{t("context.busy")}</p> : <ErrorState error={q.error} onRetry={() => q.refetch()} />;
  } else if (!q.data.available) {
    const d = q.data;
    body = (
      <p className="text-sm text-muted">
        {d.reason === "no_size" ? t("context.noSize") : d.reason === "too_few_comparables" ? t("context.tooFew", { n: d.n ?? 0, min: d.min_sample ?? 0 }) : t("context.unavailable")}
      </p>
    );
  } else {
    const d = q.data as Extract<PriceContext, { available: true }>;
    const ppm = d.price_per_m2;
    body = (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted">
          <StatusBadge tone={CONFIDENCE_TONE[d.confidence.level] ?? "neutral"} label={t(`context.confidence.${d.confidence.level}` as never)} />
          <span>
            {t("context.basis", { n: d.comparables.n, place: d.comparables.place, date: formatDate(d.comparables.as_of, { locale }) })}
          </span>
        </div>
        <dl className="grid grid-cols-3 gap-3">
          {(["p25", "median", "p75"] as const).map((k) => (
            <div key={k} className="rounded-card border border-default p-3">
              <dt className="text-xs text-muted">{t(`context.${k}`)}</dt>
              <dd className="mt-0.5 font-semibold tabular-nums text-default"><bdi>{money(ppm[k].value, d.currency)}</bdi></dd>
            </div>
          ))}
        </dl>
        <RangeStrip d={d} t={t} money={(v) => money(v, d.currency)} />
        {d.subject ? (
          <p className="text-sm text-default">
            {t(`context.position.${d.subject.position}`, { price: money(d.subject.asking_price_per_m2.value, d.currency), pct: d.subject.percentile })}
          </p>
        ) : (
          <p className="text-sm text-muted">{t("context.noSubject")}</p>
        )}
        {d.confidence.reasons.length > 0 && (
          <p className="text-xs text-muted">
            {t("context.reasonsLead")} {d.confidence.reasons.map((r) => (t.has(`context.reason.${r}` as never) ? t(`context.reason.${r}` as never) : r)).join(" · ")}
          </p>
        )}
        {/* Backend disclaimer (English; KI-FE-041). Always shown with the figures. */}
        <Alert tone="info" title={t("context.notValuation")}>
          <span lang="en" dir="auto">{d.disclaimer}</span>
        </Alert>
      </div>
    );
  }

  return (
    <Card className="p-4 md:p-6">
      <SectionTitle title={t("context.title")} description={t("context.subtitle")} />
      {body}
    </Card>
  );
}

/** Min–max track, middle half (p25–p75) band, median tick and this listing's marker. Text above says the same. */
function RangeStrip({ d, t, money }: { d: Extract<PriceContext, { available: true }>; t: T; money: (v: number) => string }) {
  const p = d.price_per_m2;
  const own = d.subject?.asking_price_per_m2.value;
  const lo = Math.min(p.min.value, own ?? Infinity);
  const hi = Math.max(p.max.value, own ?? -Infinity);
  const at = (v: number) => (hi === lo ? 50 : ((v - lo) / (hi - lo)) * 100);
  return (
    <div aria-hidden className="pt-5">
      <div className="relative h-2 rounded-full bg-muted">
        <div className="absolute inset-y-0 rounded-full bg-brand-border" style={{ insetInlineStart: `${at(p.p25.value)}%`, width: `${at(p.p75.value) - at(p.p25.value)}%` }} />
        <div className="absolute -top-1 h-4 w-0.5 bg-brand-solid" style={{ insetInlineStart: `${at(p.median.value)}%` }} />
        {own != null && (
          <div className="absolute -top-5 -translate-x-1/2 rtl:translate-x-1/2" style={{ insetInlineStart: `${at(own)}%` }}>
            <span className="block whitespace-nowrap text-[11px] font-medium text-default">{t("context.thisListing")}</span>
            <span className="mx-auto mt-0.5 block size-2.5 rounded-full bg-[var(--ds-fg-default)] ring-2 ring-[var(--ds-bg-surface)]" />
          </div>
        )}
      </div>
      <div className="mt-1.5 flex justify-between text-xs tabular-nums text-muted">
        <bdi>{money(p.min.value)}</bdi>
        <bdi>{money(p.max.value)}</bdi>
      </div>
    </div>
  );
}

function PriceHistoryCard({ orgId, id }: { orgId: WorkspaceOrgId; id: string }) {
  const t = useTranslations("listings.insights");
  const l = useTranslations("listings");
  const locale = useLocale() as AppLocale;
  const q = usePriceHistory(orgId, id);
  const price = (r: PriceHistoryRow) =>
    r.price_on_request
      ? l("priceOnRequest")
      : r.price == null
        ? "—"
        : formatMoney(r.price, r.currency, { locale, period: r.price_type === "per_month" ? "month" : r.price_type === "per_year" ? "year" : undefined });

  return (
    <Card className="p-4 md:p-6">
      <SectionTitle title={t("history.title")} />
      {q.isPending ? (
        <Skeleton className="h-24 w-full" />
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} />
      ) : q.data.length === 0 ? (
        <p className="text-sm text-muted">{t("history.empty")}</p>
      ) : (
        <table className="w-full text-sm">
          <caption className="sr-only">{t("history.title")}</caption>
          <thead>
            <tr className="border-b border-default text-start text-xs text-muted">
              <th scope="col" className="py-2 text-start font-medium">{t("history.date")}</th>
              <th scope="col" className="py-2 text-start font-medium">{t("history.price")}</th>
              <th scope="col" className="py-2 text-start font-medium">{t("history.change")}</th>
              <th scope="col" className="hidden py-2 text-start font-medium sm:table-cell">{t("history.source")}</th>
            </tr>
          </thead>
          <tbody>
            {q.data.map((r, i) => {
              const prev = q.data[i + 1]; // newest first
              return (
                <tr key={`${r.changed_at}-${i}`} className="border-b border-default last:border-0">
                  <td className="py-2 text-muted">{formatDate(r.changed_at, { locale })}</td>
                  <td className="py-2 font-medium tabular-nums text-default"><bdi>{price(r)}</bdi></td>
                  <td className="py-2"><Change now={r} prev={prev} t={t} locale={locale} /></td>
                  <td className="hidden py-2 text-muted sm:table-cell">{t.has(`history.sources.${r.source}` as never) ? t(`history.sources.${r.source}` as never) : r.source}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </Card>
  );
}

function Change({ now, prev, t, locale }: { now: PriceHistoryRow; prev?: PriceHistoryRow; t: T; locale: AppLocale }) {
  if (!prev) return <span className="text-muted">{t("history.first")}</span>;
  const comparable = now.price != null && prev.price != null && prev.price > 0 && now.currency === prev.currency && now.price_type === prev.price_type && !now.price_on_request && !prev.price_on_request;
  if (!comparable) return <span className="text-muted">{t("history.termsChanged")}</span>;
  const pct = ((now.price! - prev.price!) / prev.price!) * 100;
  if (pct === 0) return <span className="text-muted">{t("history.same")}</span>;
  const up = pct > 0;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  const shown = isolate(`${formatNumber(Math.abs(pct), { locale, maximumFractionDigits: 1 })}%`, locale);
  // Neutral ink: a price change isn't good or bad in itself.
  return (
    <span className="inline-flex items-center gap-1 tabular-nums text-default">
      <Icon aria-hidden className="size-3.5" />
      {up ? t("history.up", { pct: shown }) : t("history.down", { pct: shown })}
    </span>
  );
}

/* ── Verification ─────────────────────────────────────────────────────── */

const LEGAL_TONE: Record<string, Tone> = { verified: "success", pending: "info", disputed: "danger", unverified: "neutral" };

export function VerificationTab({ orgId, listing }: { orgId: WorkspaceOrgId; listing: ListingDetail }) {
  const t = useTranslations("listings.insights.verification");
  const v = useTranslations("listings.verification");
  const locale = useLocale() as AppLocale;
  const timeZone = useSession().data?.timeZone ?? undefined;
  const status = listing.legal_status || "unverified";
  const canRequest = useCan("listings.request_verification");
  // Managers can read the requests (FBG-053); others get no list (and no request button).
  const requests = useVerifications(orgId, listing.id, listing.can_manage !== false);
  const request = useRequestVerification(orgId, listing.id);
  const cert = useCertificate(orgId, listing.id, status === "verified");
  const rows = requests.data ?? [];
  const open = rows.find((r) => r.status === "pending");
  const requestable = canRequest && requests.isSuccess && requests.data !== null && !open && (status === "unverified" || status === "disputed");

  return (
    <Card className="space-y-4 p-4 md:p-6">
      <div className="flex flex-wrap items-center gap-3">
        <ShieldCheck aria-hidden className="size-5 text-muted" />
        <h2 className="text-lg font-semibold text-default">{t("title")}</h2>
        <StatusBadge tone={LEGAL_TONE[status] ?? "neutral"} label={v.has(status as never) ? v(status as never) : status} />
      </div>
      <p className="text-sm text-muted">{t.has(`about.${status}` as never) ? t(`about.${status}` as never) : t("about.unverified")}</p>

      {status === "verified" && cert.data?.state === "ready" && (
        <a href={cert.data.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm font-medium text-brand-fg underline">
          {t("certificate")}
          <ExternalLink aria-hidden className="size-3.5" />
          <span className="sr-only">{t("newTab")}</span>
        </a>
      )}
      {status === "verified" && cert.data?.state === "generating" && <p className="text-sm text-muted">{t("certificateGenerating")}</p>}

      {open && (
        <Alert tone="info" title={t("requestedTitle")}>
          {t("requestedBody", { date: formatDateTime(open.requested_at, { locale, timeZone }) })}
        </Alert>
      )}
      {request.error && <Alert tone="danger" title={toApiError(request.error).message} />}
      {requests.error && <ErrorState error={requests.error} onRetry={() => requests.refetch()} />}
      {requestable && (
        <div className="space-y-2">
          <p className="text-sm text-default">{t("requestHelp")}</p>
          <Button loading={request.isPending} onClick={() => request.mutate()}>{t("request")}</Button>
        </div>
      )}

      {rows.some((r) => r.status !== "pending") && (
        <section aria-labelledby="verification-history" className="space-y-2 border-t border-default pt-4">
          <h3 id="verification-history" className="text-sm font-semibold text-default">{t("history")}</h3>
          <ul className="divide-y divide-default">
            {rows
              .filter((r) => r.status !== "pending")
              .map((r) => (
                <li key={r.id} className="space-y-1 py-2 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge tone={REQUEST_TONE[r.status] ?? "neutral"} label={t.has(`outcome.${r.status}` as never) ? t(`outcome.${r.status}` as never) : r.status} />
                    <span className="text-muted">
                      {t("requestedOn", { date: formatDateTime(r.requested_at, { locale, timeZone }) })}
                      {r.reviewed_at && <> · {t("reviewedOn", { date: formatDateTime(r.reviewed_at, { locale, timeZone }) })}</>}
                    </span>
                  </div>
                  {r.reason && <p className="whitespace-pre-line text-default" dir="auto">{r.reason}</p>}
                </li>
              ))}
          </ul>
        </section>
      )}
    </Card>
  );
}

const REQUEST_TONE: Record<string, Tone> = { passed: "success", failed: "danger", disputed: "danger", pending: "info" };

/* ── Similar ──────────────────────────────────────────────────────────── */

export function SimilarTab({ orgId, listingId }: { orgId: WorkspaceOrgId; listingId: string }) {
  const t = useTranslations("listings.insights.similar");
  const l = useTranslations("listings");
  const locale = useLocale() as AppLocale;
  const q = useSimilarListings(orgId, listingId);

  if (q.isPending)
    return (
      <div aria-busy className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-56 rounded-card" />)}
      </div>
    );
  if (q.error) return <Card><ErrorState error={q.error} onRetry={() => q.refetch()} /></Card>;
  if (q.data.length === 0) return <Card className="p-6"><p className="text-sm text-muted">{t("empty")}</p></Card>;
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">{t("intro")}</p>
      <ul aria-label={t("title")} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {q.data.map((r) => <SimilarCard key={r.id} r={r} l={l} locale={locale} />)}
      </ul>
    </div>
  );
}

function SimilarCard({ r, l, locale }: { r: ListingRow; l: ReturnType<typeof useTranslations<"listings">>; locale: AppLocale }) {
  const price = r.price_on_request ? l("priceOnRequest") : r.price == null || r.price === "" ? "—" : formatMoney(r.price, r.currency, { locale });
  return (
    <li>
      <Card className="overflow-hidden p-0">
        <div className="flex aspect-[4/3] items-center justify-center bg-muted text-subtle">
          {r.primary_image ? (
            // eslint-disable-next-line @next/next/no-img-element -- photo hosts vary (media host, object storage)
            <img src={r.primary_image} alt="" loading="lazy" className="size-full object-cover" />
          ) : (
            <ImageOff aria-hidden className="size-6" />
          )}
        </div>
        <div className="space-y-1 p-3">
          <p className="font-medium text-default"><bdi>{r.title}</bdi></p>
          <p className="text-sm text-muted"><bdi>{[r.location, r.city].filter(Boolean).join(", ")}</bdi></p>
          <p className="text-sm text-default">
            <bdi className="font-medium">{price}</bdi>
            <span className="text-muted"> · <bdi>{listingSize(r, { locale })}</bdi>{r.bedrooms != null ? ` · ${l("insights.similar.beds", { count: r.bedrooms })}` : ""}</span>
          </p>
          <p className="text-xs text-muted" dir="ltr">{r.ref_no}</p>
        </div>
      </Card>
    </li>
  );
}
