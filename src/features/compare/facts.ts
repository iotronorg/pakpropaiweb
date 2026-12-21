/** What both comparisons (public, read on the server, and the workspace's) share: no server or browser code here. */
import type { ComparedMoney } from "@/lib/api/generated/model/comparedMoney";

export const MIN_IDS = 2;
export const MAX_IDS = 4;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** The ids from `?ids=` as the backend reads them: comma-separated, trimmed, duplicates dropped. */
export function parseIds(raw: string | string[] | undefined): string[] | null {
  const text = Array.isArray(raw) ? raw.join(",") : (raw ?? "");
  const ids = [...new Set(text.split(",").map((x) => x.trim().toLowerCase()).filter(Boolean))];
  if (ids.length < MIN_IDS || ids.length > MAX_IDS || !ids.every((id) => UUID.test(id))) return null;
  return ids;
}

/** `running_costs` is free JSON in the schema; this is its shape (`comparison.running_costs`). */
export type CostMoney = ComparedMoney & { source?: string };
export type RunningCosts = {
  purchase_costs: CostMoney | null;
  annual_property_tax: CostMoney | null;
  annual_service_charge: CostMoney | null;
  annual_total: CostMoney | null;
  notes: string[];
};

export function readRunningCosts(value: unknown): RunningCosts | null {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  const money = (x: unknown): CostMoney | null => {
    if (!x || typeof x !== "object") return null;
    const m = x as Record<string, unknown>;
    return typeof m.amount === "number" && typeof m.currency === "string"
      ? { amount: m.amount, currency: m.currency, basis: typeof m.basis === "string" ? m.basis : null, converted: typeof m.converted === "number" ? m.converted : null }
      : null;
  };
  const out = {
    purchase_costs: money(v.purchase_costs),
    annual_property_tax: money(v.annual_property_tax),
    annual_service_charge: money(v.annual_service_charge),
    annual_total: money(v.annual_total),
    notes: Array.isArray(v.notes) ? v.notes.filter((n): n is string => typeof n === "string") : [],
  };
  return out.purchase_costs || out.annual_total ? out : null;
}

export function amenityLabel(key: string, labels: Record<string, Record<string, string>>, locale: string): string {
  const l = labels[key];
  const tidy = key.replace(/_/g, " ");
  return l?.[locale] || l?.en || tidy.charAt(0).toUpperCase() + tidy.slice(1);
}
