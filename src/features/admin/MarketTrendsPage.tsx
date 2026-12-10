"use client";

/**
 * FE-ADMIN-020 market trends (SCR-ADM-044, `/admin/market-trends`, `admin.reports`). Replaces the legacy page,
 * which read the answer in the wrong shape (so it was always empty), offered a hard-coded city list and was
 * English only. Shows, per city, the number of new active listings and their average asking price for each
 * month or week, with the mandatory label: platform listings only, asking prices. Since backend session 50
 * (FBG-132) one purpose is shown at a time (default sale) and each currency and price type has its own table.
 * Period, purpose and city search go to the backend and stay in the address (`?period=weekly`,
 * `?purpose=rent_long`, `?city=`); the type filter is applied here (`?type=`).
 */
import { MapPin } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { Alert } from "@/components/ui/Surface";
import { formatMoney, formatNumber, type AppLocale } from "@/lib/format";
import { Header, useSetParams } from "./AiPages";
import {
  RECENT_PERIODS,
  TREND_PERIODS,
  TREND_PURPOSES,
  cityCount,
  cityTrends,
  readTrendPeriod,
  readTrendPurpose,
  typesIn,
  useMarketTrends,
  type CityTrend,
  type TrendPeriod,
} from "./market-trends-api";

const ALL = "all";

export function MarketTrendsPage() {
  const t = useTranslations("admin.marketTrends");
  const tc = useTranslations("listings.category");
  const search = useSearchParams();
  const setParams = useSetParams();
  const period = readTrendPeriod(search.get("period"));
  const city = (search.get("city") ?? "").trim();
  const type = search.get("type");
  const purpose = readTrendPurpose(search.get("purpose"));
  const q = useMarketTrends(period, city, purpose);
  const [text, setText] = useState(city);
  const setParamsRef = useRef(setParams);
  useEffect(() => {
    setParamsRef.current = setParams;
  });

  useEffect(() => {
    if (text.trim() === city) return;
    const id = setTimeout(() => setParamsRef.current({ city: text.trim() || null }), 350);
    return () => clearTimeout(id);
  }, [text, city]);

  const rows = q.data ?? [];
  const types = typesIn(rows);
  const activeType = type && types.includes(type) ? type : null;
  const cities = cityTrends(rows, activeType);
  const typeLabel = (k: string) => (tc.has(k) ? tc(k) : k.replace(/_/g, " "));

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <Header title={t("title")} subtitle={t("subtitle")} />

      <Alert tone="info" title={t("label.title")}>
        {t("label.body")}
      </Alert>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Field label={t("city")} helper={t("cityHelp")}>
          <Input type="search" value={text} onChange={(e) => setText(e.target.value)} maxLength={100} />
        </Field>
        <Field label={t("purpose")}>
          <Select
            value={purpose}
            onValueChange={(v) => setParams({ purpose: v === "sale" ? null : v, type: null })}
            options={TREND_PURPOSES.map((p) => ({ value: p, label: t(`purposes.${p}`) }))}
          />
        </Field>
        <Field label={t("period")}>
          <Select
            value={period}
            onValueChange={(v) => setParams({ period: v === "monthly" ? null : v })}
            options={TREND_PERIODS.map((p) => ({ value: p, label: t(`periods.${p}`) }))}
          />
        </Field>
        <Field label={t("type")}>
          <Select
            value={activeType ?? ALL}
            onValueChange={(v) => setParams({ type: v === ALL ? null : v })}
            options={[{ value: ALL, label: t("allTypes") }, ...types.map((k) => ({ value: k, label: typeLabel(k) }))]}
          />
        </Field>
      </div>

      {q.isPending ? (
        <div className="grid gap-4 lg:grid-cols-2" aria-busy="true">
          <Skeleton className="h-64 w-full" />
          <Skeleton className="h-64 w-full" />
        </div>
      ) : q.isError ? (
        <ErrorState error={q.error} onRetry={() => void q.refetch()} />
      ) : cities.length === 0 ? (
        <EmptyState icon={<MapPin />} title={t("empty.title")} description={city ? t("empty.city", { city }) : t("empty.body")} />
      ) : (
        <>
          <p className="text-sm text-muted" role="status">
            {t("summary", { cities: cityCount(cities), listings: cities.reduce((s, c) => s + c.total, 0) })}
          </p>
          <div className="grid gap-4 lg:grid-cols-2">
            {cities.map((c) => (
              <CityTable key={c.key} trend={c} period={period} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/** "Mar 2026" or "Week of 3 Mar 2026"; UTC so the day never moves. */
function usePeriodLabel() {
  const t = useTranslations("admin.marketTrends");
  const locale = useLocale();
  return (p: string, kind: TrendPeriod) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(p);
    if (!m) return p;
    const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
    if (kind === "monthly") return new Intl.DateTimeFormat(locale, { month: "short", year: "numeric", timeZone: "UTC" }).format(d);
    return t("weekOf", { day: new Intl.DateTimeFormat(locale, { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(d) });
  };
}

function CityTable({ trend, period }: { trend: CityTrend; period: TrendPeriod }) {
  const t = useTranslations("admin.marketTrends");
  const locale = useLocale() as AppLocale;
  const label = usePeriodLabel();
  const [all, setAll] = useState(false);
  const shown = all ? trend.periods : trend.periods.slice(0, RECENT_PERIODS);
  const max = Math.max(1, ...shown.map((p) => p.count));
  const unit = trend.priceType !== "total" && t.has(`priceType.${trend.priceType}`) ? t(`priceType.${trend.priceType}` as "priceType.per_month") : null;
  const caption = t("caption", { city: trend.city, currency: trend.currency || "—" }) + (unit ? ` (${unit})` : "");
  const full = `${trend.city}, ${trend.currency || "—"}${unit ? ` (${unit})` : ""}`;
  return (
    <section className="space-y-2">
      <div className="overflow-x-auto rounded-card border border-default" tabIndex={0} role="region" aria-label={caption}>
        <table className="w-full text-sm">
          <caption className="bg-subtle px-3 py-2 text-start text-sm font-semibold text-default">
            <bdi>{trend.city}</bdi>
            <span className="ms-2 text-xs font-normal text-muted">
              {trend.currency}
              {unit && ` · ${unit}`} · {t("listings", { count: trend.total })}
            </span>
          </caption>
          <thead className="text-xs text-muted">
            <tr className="border-b border-default">
              <th scope="col" className="px-3 py-1.5 text-start font-medium">{t("col.period")}</th>
              <th scope="col" className="px-3 py-1.5 text-end font-medium">{t("col.listings")}</th>
              <th scope="col" className="px-3 py-1.5 text-end font-medium">{t("col.avg")}</th>
              <th scope="col" className="w-1/4 px-3 py-1.5"><span className="sr-only">{t("col.bar")}</span></th>
            </tr>
          </thead>
          <tbody className="divide-y divide-default">
            {shown.map((p) => (
              <tr key={p.period}>
                <th scope="row" className="whitespace-nowrap px-3 py-1.5 text-start font-normal text-default">{label(p.period, period)}</th>
                <td className="px-3 py-1.5 text-end tabular-nums">{formatNumber(p.count, { locale })}</td>
                <td className="whitespace-nowrap px-3 py-1.5 text-end tabular-nums">
                  {trend.currency ? formatMoney(Math.round(p.avg), trend.currency, { locale }) : formatNumber(Math.round(p.avg), { locale })}
                </td>
                <td className="px-3 py-1.5" aria-hidden>
                  <span className="block h-2 rounded-full bg-subtle">
                    <span className="block h-2 rounded-full bg-brand-solid" style={{ width: `${Math.max(2, (p.count / max) * 100)}%` }} />
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {trend.periods.length > RECENT_PERIODS && (
        <div className="flex items-center justify-between gap-2 text-xs text-muted">
          <span>{all ? t("allShown", { count: trend.periods.length }) : t("recentShown", { shown: RECENT_PERIODS, count: trend.periods.length })}</span>
          <Button variant="ghost" size="sm" onClick={() => setAll((v) => !v)} aria-label={all ? t("showRecentFor", { city: full }) : t("showAllFor", { city: full })}>
            {all ? t("showRecent") : t("showAll")}
          </Button>
        </div>
      )}
    </section>
  );
}
