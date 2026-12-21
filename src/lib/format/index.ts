/**
 * Market- and locale-aware formatting (FRONTEND_ARCHITECTURE §10,
 * FRONTEND_DESIGN_SYSTEM §10).
 *
 * Rules
 * - Money is in major units with an ISO currency on every amount; never convert.
 * - Amounts may arrive as Decimal strings from the API ("12500000.00").
 * - Workspaces use Latin digits in every locale (Arabic-Indic digits are a P3 setting).
 * - PK displays lakh/crore grouping (1,25,00,000); other markets standard grouping.
 * - Dates are shown in the session time zone and always carry the zone in
 *   calendars/tooltips (`withZone`).
 *
 * New code uses this module. `formatCurrency`/`formatArea` in lib/utils.ts are
 * legacy and are replaced screen by screen.
 */
import { groupingForCurrency, type NumberGrouping } from "@/lib/market/fallback";
import { formatNational, PHONE_COUNTRIES, splitE164 } from "./phone";

export type AppLocale = "en" | "ur" | "ar";

const EMPTY = "—";

function toNumber(value: number | string | null | undefined): number | null {
  if (value == null || value === "") return null;
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : null;
}

/** Intl locale with Latin digits; lakh/crore grouping comes from the en-IN pattern. */
function intlLocale(locale: AppLocale, grouping: NumberGrouping = "standard"): string {
  if (grouping === "lakh_crore") return "en-IN-u-nu-latn";
  const base = locale === "ur" ? "ur-PK" : locale === "ar" ? "ar-AE" : "en-GB";
  return `${base}-u-nu-latn`;
}

export type NumberOptions = {
  locale?: AppLocale;
  grouping?: NumberGrouping;
  maximumFractionDigits?: number;
};

export function formatNumber(value: number | string | null | undefined, opts: NumberOptions = {}): string {
  const n = toNumber(value);
  if (n == null) return EMPTY;
  return new Intl.NumberFormat(intlLocale(opts.locale ?? "en", opts.grouping), {
    maximumFractionDigits: opts.maximumFractionDigits ?? 2,
  }).format(n);
}

export type MoneyOptions = {
  locale?: AppLocale;
  /** Defaults from the currency (PKR → lakh_crore). */
  grouping?: NumberGrouping;
  /** Short form for KPIs and cards: "PKR 1.25 crore", "AED 1.2M". */
  compact?: boolean;
  /** What the amount is for: a rent period, or a price per square metre. */
  period?: PricePeriod | null;
};

export type PricePeriod = "month" | "year" | "sqm";

/** Same words as the public listing page (`publicListing.per`). */
const PERIOD_SUFFIX: Record<AppLocale, Record<PricePeriod, string>> = {
  en: { month: " / month", year: " / year", sqm: " / m²" },
  ar: { month: " / شهرياً", year: " / سنوياً", sqm: " / م²" },
  ur: { month: " / ماہ", year: " / سال", sqm: " / مربع میٹر" },
};

const LAKH_CRORE: Record<"en" | "ur", { lakh: string; crore: string }> = {
  en: { lakh: "lakh", crore: "crore" },
  ur: { lakh: "لاکھ", crore: "کروڑ" },
};

function compactLakhCrore(n: number, currency: string, locale: "en" | "ur"): string {
  const words = LAKH_CRORE[locale];
  const abs = Math.abs(n);
  const fmt = (v: number) =>
    new Intl.NumberFormat("en-IN-u-nu-latn", { maximumFractionDigits: 2 }).format(v);
  if (abs >= 10_000_000) return `${currency} ${fmt(n / 10_000_000)} ${words.crore}`;
  if (abs >= 100_000) return `${currency} ${fmt(n / 100_000)} ${words.lakh}`;
  return `${currency} ${fmt(n)}`;
}

export function formatMoney(
  amount: number | string | null | undefined,
  currency: string,
  opts: MoneyOptions = {},
): string {
  const n = toNumber(amount);
  if (n == null || !currency) return EMPTY;
  const code = currency.toUpperCase();
  const grouping = opts.grouping ?? groupingForCurrency(code);
  const locale = opts.locale ?? "en";

  let text: string;
  const lakhCrore = grouping === "lakh_crore";
  // Arabic has no everyday lakh/crore: a compact rupee amount reads in millions there.
  if (opts.compact && lakhCrore && locale !== "ar") {
    text = compactLakhCrore(n, code, locale);
  } else {
    const whole = Number.isInteger(n);
    // en-GB abbreviates millions as "m"; listings conventionally read "1.3M".
    const intl = opts.compact && locale === "en" ? "en-US-u-nu-latn" : intlLocale(locale, opts.compact ? "standard" : grouping);
    text = new Intl.NumberFormat(intl, {
      style: "currency",
      currency: code,
      currencyDisplay: "code",
      notation: opts.compact ? "compact" : "standard",
      minimumFractionDigits: opts.compact || whole ? 0 : 2,
      maximumFractionDigits: opts.compact ? (lakhCrore ? 2 : 1) : whole ? 0 : 2,
    })
      .format(n)
      .replace(/ /g, " ");
  }
  return opts.period ? `${text}${PERIOD_SUFFIX[locale][opts.period]}` : text;
}

/** Labels for backend `AreaUnit` values (apps/properties/models.py). */
const AREA_UNIT_LABELS: Record<AppLocale, Record<string, string>> = {
  en: { marla: "marla", kanal: "kanal", sqft: "sq ft", sqm: "m²", acre: "acre", guntha: "guntha", cent: "cent" },
  ar: { marla: "مرلة", kanal: "كنال", sqft: "قدم مربع", sqm: "م²", acre: "فدان", guntha: "غونثا", cent: "سنت" },
  ur: { marla: "مرلہ", kanal: "کنال", sqft: "مربع فٹ", sqm: "مربع میٹر", acre: "ایکڑ", guntha: "گنٹھہ", cent: "سینٹ" },
};

export function areaUnitLabel(unit: string, locale: AppLocale = "en"): string {
  return AREA_UNIT_LABELS[locale]?.[unit] ?? unit;
}

/** Display a size exactly as listed (`size_value` + `size_unit`); no conversion. */
export function formatArea(
  value: number | string | null | undefined,
  unit: string | null | undefined,
  opts: { locale?: AppLocale } = {},
): string {
  const n = toNumber(value);
  if (n == null || !unit) return EMPTY;
  const label = areaUnitLabel(unit, opts.locale);
  return `${formatNumber(n, { locale: opts.locale, maximumFractionDigits: 2 })} ${label}`;
}

export type DateTimeOptions = {
  locale?: AppLocale;
  /** IANA zone: session time zone → org market zone → browser. */
  timeZone?: string;
  /** Append the zone abbreviation (calendars, tooltips). */
  withZone?: boolean;
  dateOnly?: boolean;
  /** Lead with the day of the week ("Monday, 21 Dec 2026, 14:00"): a booked visit, where "which day" matters. */
  weekday?: boolean;
};

/**
 * A calendar day without a time ("2026-12-01") is the same day for everyone. `new Date` reads it as
 * UTC midnight, so showing it in a zone behind UTC (US, Canada) would move it to the day before.
 */
function zoneFor(value: string | Date | null | undefined, timeZone: string | undefined): string | undefined {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value) ? "UTC" : timeZone;
}

function toDate(value: string | Date | null | undefined): Date | null {
  if (value == null || value === "") return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function formatDateTime(value: string | Date | null | undefined, opts: DateTimeOptions = {}): string {
  const d = toDate(value);
  if (!d) return EMPTY;
  return new Intl.DateTimeFormat(intlLocale(opts.locale ?? "en"), {
    timeZone: zoneFor(value, opts.timeZone),
    ...(opts.weekday ? { weekday: "long" as const } : {}),
    year: "numeric",
    month: "short",
    day: "numeric",
    ...(opts.dateOnly ? {} : { hour: "2-digit", minute: "2-digit", hourCycle: "h23" as const }),
    ...(opts.withZone && !opts.dateOnly ? { timeZoneName: "short" as const } : {}),
  }).format(d);
}

export function formatDate(value: string | Date | null | undefined, opts: Omit<DateTimeOptions, "dateOnly" | "withZone"> = {}): string {
  return formatDateTime(value, { ...opts, dateOnly: true });
}

/** 24-hour time only ("14:30"), for lists already grouped by day. */
export function formatTime(value: string | Date | null | undefined, opts: Omit<DateTimeOptions, "dateOnly"> = {}): string {
  const d = toDate(value);
  if (!d) return EMPTY;
  return new Intl.DateTimeFormat(intlLocale(opts.locale ?? "en"), {
    timeZone: opts.timeZone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    ...(opts.withZone ? { timeZoneName: "short" as const } : {}),
  }).format(d);
}

/** "Friday, 5 Dec 2026" — day headings in agendas. */
export function formatDayLong(value: string | Date | null | undefined, opts: Omit<DateTimeOptions, "dateOnly" | "withZone"> = {}): string {
  const d = toDate(value);
  if (!d) return EMPTY;
  return new Intl.DateTimeFormat(intlLocale(opts.locale ?? "en"), {
    timeZone: zoneFor(value, opts.timeZone),
    weekday: "long",
    year: "numeric",
    month: "short",
    day: "numeric",
  }).format(d);
}

/**
 * A time zone as people say it ("Pakistan Standard Time", "Gulf Standard Time", "Eastern Time"), in the
 * interface language, instead of the IANA id ("Asia/Karachi") that means little to most people (UX‑AUD‑093).
 * UTC stays "UTC"; an id the browser does not know is shown as given.
 */
export function formatZoneName(zone: string | null | undefined, locale: AppLocale = "en"): string {
  if (!zone) return EMPTY;
  if (/^(Etc\/)?(UTC|GMT|Zulu|UCT)$/i.test(zone)) return "UTC";
  try {
    const part = new Intl.DateTimeFormat(intlLocale(locale), { timeZone: zone, timeZoneName: "longGeneric" })
      .formatToParts(new Date())
      .find((p) => p.type === "timeZoneName")?.value;
    return part && !/^GMT\s?[+-]/.test(part) ? part : zone;
  } catch {
    return zone;
  }
}

/** Calendar day key ("2026-12-01") of an instant in a time zone; for "is it today?" checks. */
export function dayKey(value: string | Date, timeZone?: string): string {
  const d = value instanceof Date ? value : new Date(value);
  // en-CA formats as YYYY-MM-DD.
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

const RELATIVE_STEPS: Array<[Intl.RelativeTimeFormatUnit, number]> = [
  ["second", 60],
  ["minute", 60],
  ["hour", 24],
  ["day", 7],
];

/**
 * "2 hours ago", "in 3 days" for < 7 days; absolute date beyond that
 * (design system §10). Pair with a tooltip showing `formatDateTime(..., {withZone})`.
 */
export function formatRelative(
  value: string | Date | null | undefined,
  opts: { locale?: AppLocale; timeZone?: string; now?: Date } = {},
): string {
  const d = toDate(value);
  if (!d) return EMPTY;
  const now = opts.now ?? new Date();
  let delta = (d.getTime() - now.getTime()) / 1000;
  const rtf = new Intl.RelativeTimeFormat(intlLocale(opts.locale ?? "en"), { numeric: "auto" });
  if (Math.abs(delta) < 45) return rtf.format(0, "second"); // "now"
  for (const [unit, size] of RELATIVE_STEPS) {
    if (Math.abs(delta) < size) return rtf.format(Math.round(delta), unit);
    delta /= size;
  }
  return formatDate(d, { locale: opts.locale, timeZone: opts.timeZone });
}

/** Display grouping for E.164 numbers of the supported markets ("+44 7700 900123"); others as stored. */
export function formatPhone(e164: string | null | undefined): string {
  if (!e164) return EMPTY;
  if (!/^\+[1-9]\d+$/.test(e164)) return e164;
  const { country, national } = splitE164(e164);
  if (!country) return e164;
  const c = PHONE_COUNTRIES[country];
  // Only numbers the grouping was made for (a landline of another length keeps its digits together).
  if (national.length !== c.groups.reduce((sum, n) => sum + n, 0)) return e164;
  return `+${c.dial} ${formatNational(country, national)}`;
}
