/**
 * FE-ANL-006 period helpers shared by the analytics screens (SCR-ORG-080…083). Periods are the organization's
 * local days, both ends included, at most 366 days (`apps/reports/performance.period`). The address keeps
 * `range` (a preset) or `from`/`to` (custom), and `compare=1` for the period just before, of the same length.
 * Dates are plain `YYYY-MM-DD` strings; arithmetic runs in UTC so a day never moves.
 */

export const MAX_DAYS = 366;
export const PRESETS = ["7d", "30d", "90d", "month", "last_month", "custom"] as const;
export type Preset = (typeof PRESETS)[number];
export const DEFAULT_PRESET: Preset = "30d";

export type DayRange = { from: string; to: string };

const DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_DAY = 86_400_000;

function toMs(day: string): number | null {
  const m = DAY.exec(day);
  if (!m) return null;
  const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return new Date(ms).toISOString().slice(0, 10) === day ? ms : null;
}
const fromMs = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export const isDay = (v: string | null | undefined): v is string => !!v && toMs(v) !== null;

export function addDays(day: string, n: number): string {
  return fromMs((toMs(day) as number) + n * MS_DAY);
}

/** Days in the range, both ends included. */
export function rangeDays({ from, to }: DayRange): number {
  return Math.round(((toMs(to) as number) - (toMs(from) as number)) / MS_DAY) + 1;
}

/** Today in an IANA zone (the browser's when none), as YYYY-MM-DD. */
export function todayIn(timeZone?: string | null, now: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat("en-CA", { timeZone: timeZone || undefined, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  } catch {
    return new Intl.DateTimeFormat("en-CA", { year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  }
}

export function presetRange(preset: Exclude<Preset, "custom">, today: string): DayRange {
  switch (preset) {
    case "7d":
      return { from: addDays(today, -6), to: today };
    case "90d":
      return { from: addDays(today, -89), to: today };
    case "month":
      return { from: `${today.slice(0, 8)}01`, to: today };
    case "last_month": {
      const lastDay = addDays(`${today.slice(0, 8)}01`, -1);
      return { from: `${lastDay.slice(0, 8)}01`, to: lastDay };
    }
    default:
      return { from: addDays(today, -29), to: today };
  }
}

/** The period of the same length that ends the day before `range` starts. */
export function previousRange(range: DayRange): DayRange {
  const n = rangeDays(range);
  return { from: addDays(range.from, -n), to: addDays(range.from, -1) };
}

export type RangeProblem = "missing" | "order" | "tooLong";

/** The backend's rules for a custom period (`PeriodInvalid`), checked before asking. */
export function checkRange(from: string, to: string): RangeProblem | null {
  if (!isDay(from) || !isDay(to)) return "missing";
  if (from > to) return "order";
  if (rangeDays({ from, to }) > MAX_DAYS) return "tooLong";
  return null;
}

export type RangeState = { preset: Preset; range: DayRange; compare: boolean; problem: RangeProblem | null };

/** Reads the address. A custom period with a problem falls back to the default range (and reports it). */
export function readRange(q: URLSearchParams, today: string): RangeState {
  const compare = q.get("compare") === "1";
  const raw = q.get("range");
  const from = q.get("from") ?? "";
  const to = q.get("to") ?? "";
  if (raw === "custom" || (!raw && (from || to))) {
    const problem = checkRange(from, to);
    if (!problem) return { preset: "custom", range: { from, to }, compare, problem: null };
    return { preset: "custom", range: presetRange("30d", today), compare, problem };
  }
  const preset: Exclude<Preset, "custom"> = (PRESETS as readonly string[]).includes(raw ?? "") ? (raw as Exclude<Preset, "custom">) : "30d";
  return { preset, range: presetRange(preset, today), compare, problem: null };
}

/**
 * Change between two figures for a StatTile: counts and minutes as a percentage of the earlier figure,
 * percentages and ratings as the plain difference. Nothing when either side is missing or the earlier count is 0.
 */
export function change(now: number | null | undefined, before: number | null | undefined, kind: "relative" | "points"): number | null {
  if (now == null || before == null) return null;
  if (kind === "points") return Math.round((now - before) * 10) / 10;
  if (before === 0) return null;
  return Math.round(((now - before) / before) * 1000) / 10;
}
