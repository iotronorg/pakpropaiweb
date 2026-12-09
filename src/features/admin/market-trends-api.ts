/**
 * FE-ADMIN-020 market trends (SCR-ADM-044, `/admin/market-trends`, `admin.reports`). Contract in
 * `apps/properties/views.py` `PropertyMarketTrendsView` @ fdd14d2:
 *
 *   GET properties/market-trends/?city=&period=monthly|weekly
 *     {results: [{period (first day, caller's time zone), city, property_type, avg_price, count}]} — listing-v1-ok: the trends answer's own field
 *     active listings with a price, every period since the first listing, grouped by city × type × period
 *     (admins: every organization). `city` matches "contains", case-insensitive. Default period monthly.
 *
 * Averages are of asking prices as listed: sale and rent together, no currency in the answer (FBG-132).
 * The legacy page read a bare array with `listing_count` and so never showed anything.
 */
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { propertiesMarketTrendsRetrieve } from "@/lib/api/generated/endpoints/properties/properties";
import type { MarketTrendRow } from "@/lib/api/generated/model/marketTrendRow";

export const TREND_PERIODS = ["monthly", "weekly"] as const;
export type TrendPeriod = (typeof TREND_PERIODS)[number];
export const readTrendPeriod = (v: string | null): TrendPeriod => (v === "weekly" ? "weekly" : "monthly");
/** Periods shown per city before "Show all". */
export const RECENT_PERIODS = 12;

export function useMarketTrends(period: TrendPeriod, city: string) {
  return useQuery<MarketTrendRow[]>({
    queryKey: ["admin", "market-trends", period, city],
    queryFn: ({ signal }) => propertiesMarketTrendsRetrieve({ period, ...(city ? { city } : {}) }, { signal }).then((r) => r.results),
    placeholderData: keepPreviousData,
  });
}

export type CityPeriod = { period: string; count: number; avg: number };
export type CityTrend = { city: string; total: number; periods: CityPeriod[] };

/** The backend's legacy type for a listing category (`taxonomy._CATEGORY_TO_PT`): `plot` is land. */
export const typeKey = (t: string | null) => (t === "plot" ? "land" : (t ?? "residential"));

/**
 * Rows → one entry per city (most listings first), its periods newest first, types merged
 * (or only `type`) with the average weighted by listing count.
 */
export function cityTrends(rows: readonly MarketTrendRow[], type: string | null): CityTrend[] {
  const cities = new Map<string, Map<string, { count: number; sum: number }>>();
  for (const r of rows) {
    if (type && typeKey(r.property_type) !== type) continue; // listing-v1-ok: MarketTrendRow field
    const city = r.city.trim() || "—";
    const periods = cities.get(city) ?? new Map();
    const p = periods.get(r.period) ?? { count: 0, sum: 0 };
    p.count += r.count;
    p.sum += r.avg_price * r.count;
    periods.set(r.period, p);
    cities.set(city, periods);
  }
  return [...cities.entries()]
    .map(([city, periods]) => {
      const list = [...periods.entries()]
        .map(([period, p]) => ({ period, count: p.count, avg: p.count ? p.sum / p.count : 0 }))
        .sort((a, b) => b.period.localeCompare(a.period));
      return { city, total: list.reduce((s, p) => s + p.count, 0), periods: list };
    })
    .sort((a, b) => b.total - a.total || a.city.localeCompare(b.city));
}

/** The types present in the answer, for the filter. */
export const typesIn = (rows: readonly MarketTrendRow[]) => [...new Set(rows.map((r) => typeKey(r.property_type)))].sort(); // listing-v1-ok: MarketTrendRow field
