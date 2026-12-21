/**
 * AI cost figures shared by the console (FE-ADMIN-014/015) and the workspace AI assistant page (FE-ANL-004):
 * amounts that are often fractions of a cent, and the cost report's days (`ai/costs/` `by_day`, UTC days).
 */
import type { AICostReport } from "@/lib/api/generated/model/aICostReport";

/** AI costs are often fractions of a cent: keep up to 4 significant digits below 1. */
export function formatCost(amount: string | number | null | undefined, currency: string, locale: string): string {
  const n = typeof amount === "number" ? amount : amount == null || amount === "" ? NaN : Number(amount);
  if (!Number.isFinite(n) || !currency) return "—";
  const base = locale === "ur" ? "ur-PK" : locale === "ar" ? "ar-AE" : "en-GB";
  // Two decimals, and enough more to show about three significant digits of a fraction of a cent.
  const extra = Math.abs(n) > 0 && Math.abs(n) < 1 ? Math.ceil(-Math.log10(Math.abs(n))) + 2 : 0;
  return new Intl.NumberFormat(`${base}-u-nu-latn`, {
    style: "currency",
    currency: currency.toUpperCase(),
    currencyDisplay: "code",
    minimumFractionDigits: 2,
    maximumFractionDigits: Math.min(8, Math.max(2, extra)),
  })
    .format(n)
    .replace(/\u00a0/g, " ");
}

/** One cost per day for a currency, every day of the range listed (days without turns read 0 turns). */
export function costDays(report: AICostReport, currency: string): Array<{ date: string; turns: number; cost: number | null }> {
  const byDate = new Map<string, { turns: number; cost: number | null }>();
  for (const r of report.by_day) {
    const prev = byDate.get(r.date) ?? { turns: 0, cost: null };
    const cost = r.currency === currency && r.cost != null ? Number(r.cost) : null;
    byDate.set(r.date, { turns: prev.turns + r.turns, cost: cost == null ? prev.cost : (prev.cost ?? 0) + cost });
  }
  const out = [];
  for (let t = Date.parse(`${report.start}T00:00:00Z`); t <= Date.parse(`${report.end}T00:00:00Z`); t += 86_400_000) {
    const date = new Date(t).toISOString().slice(0, 10);
    out.push({ date, ...(byDate.get(date) ?? { turns: 0, cost: null }) });
  }
  return out;
}
