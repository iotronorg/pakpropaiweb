/**
 * FE-ADMIN-020 market trends (SCR-ADM-044, `/admin/market-trends`, `admin.reports`). Contract in
 * `apps/properties/views.py` `PropertyMarketTrendsView` @ fdd14d2:
 *
 *   GET properties/market-trends/?city=&period=monthly|weekly&purpose=sale|rent_long|rent_short|lease_commercial
 *     {results: [{period (first day, caller's time zone), city, property_type, purpose, price_type, currency, avg_price, count}]} — listing-v1-ok: the trends answer's own field
 *     active listings with a price, every period since the first listing, grouped by city × type × period ×
 *     purpose × price type × currency (admins: every organization). `city` matches "contains", case-insensitive.
 *
 * Since backend session 50 (FBG-132) no row mixes sale and rent prices or currencies. The console always asks
 * for one purpose (default sale) and keeps each currency and price type of a city in its own table.
 * The legacy page read a bare array with `listing_count` and so never showed anything.
 */
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { propertiesMarketTrendsRetrieve } from "@/lib/api/generated/endpoints/properties/properties";
import type { MarketTrendRow } from "@/lib/api/generated/model/marketTrendRow";

export const TREND_PERIODS = ["monthly", "weekly"] as const;
export type TrendPeriod = (typeof TREND_PERIODS)[number];
export const readTrendPeriod = (v: string | null): TrendPeriod => (v === "weekly" ? "weekly" : "monthly");
export const TREND_PURPOSES = ["sale", "rent_long", "rent_short", "lease_commercial"] as const;
export type TrendPurpose = (typeof TREND_PURPOSES)[number];
export const readTrendPurpose = (v: string | null): TrendPurpose => ((TREND_PURPOSES as readonly string[]).includes(v ?? "") ? (v as TrendPurpose) : "sale");
/** Periods shown per city before "Show all". */
export const RECENT_PERIODS = 12;

export function useMarketTrends(period: TrendPeriod, city: string, purpose: TrendPurpose) {
  return useQuery<MarketTrendRow[]>({
    queryKey: ["admin", "market-trends", period, city, purpose],
    queryFn: ({ signal }) => propertiesMarketTrendsRetrieve({ period, purpose, ...(city ? { city } : {}) }, { signal }).then((r) => r.results),
    placeholderData: keepPreviousData,
  });
}

export type CityPeriod = { period: string; count: number; avg: number };
export type CityTrend = { key: string; city: string; currency: string; priceType: string; total: number; periods: CityPeriod[] };

/** The backend's legacy type for a listing category (`taxonomy._CATEGORY_TO_PT`): `plot` is land. */
export const typeKey = (t: string | null) => (t === "plot" ? "land" : (t ?? "residential"));

/**
 * Rows → one entry per city × currency × price type (most listings first), its periods newest first, types
 * merged (or only `type`) with the average weighted by listing count. Prices in different currencies or price
 * types (total, per month…) are never averaged together.
 */
export function cityTrends(rows: readonly MarketTrendRow[], type: string | null): CityTrend[] {
  const groups = new Map<string, { city: string; currency: string; priceType: string; periods: Map<string, { count: number; sum: number }> }>();
  for (const r of rows) {
    if (type && typeKey(r.property_type) !== type) continue; // listing-v1-ok: MarketTrendRow field
    const city = r.city.trim() || "—";
    const currency = (r.currency ?? "").toUpperCase();
    const priceType = r.price_type || "total";
    const key = `${city}|${currency}|${priceType}`;
    const g = groups.get(key) ?? { city, currency, priceType, periods: new Map() };
    const p = g.periods.get(r.period) ?? { count: 0, sum: 0 };
    p.count += r.count;
    p.sum += r.avg_price * r.count;
    g.periods.set(r.period, p);
    groups.set(key, g);
  }
  return [...groups.entries()]
    .map(([key, g]) => {
      const list = [...g.periods.entries()]
        .map(([period, p]) => ({ period, count: p.count, avg: p.count ? p.sum / p.count : 0 }))
        .sort((a, b) => b.period.localeCompare(a.period));
      return { key, city: g.city, currency: g.currency, priceType: g.priceType, total: list.reduce((s, p) => s + p.count, 0), periods: list };
    })
    .sort((a, b) => b.total - a.total || a.city.localeCompare(b.city) || a.currency.localeCompare(b.currency) || a.priceType.localeCompare(b.priceType));
}

/** Distinct cities among the tables (for the summary line). */
export const cityCount = (trends: readonly CityTrend[]) => new Set(trends.map((c) => c.city)).size;

/** The types present in the answer, for the filter. */
export const typesIn = (rows: readonly MarketTrendRow[]) => [...new Set(rows.map((r) => typeKey(r.property_type)))].sort(); // listing-v1-ok: MarketTrendRow field
