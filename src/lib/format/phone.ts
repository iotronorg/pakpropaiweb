/**
 * Phone helpers for PhoneInput (FRONTEND_DESIGN_SYSTEM §6: country select,
 * E.164 output, formatted display).
 *
 * Dial codes for supported markets mirror pakpropai apps/markets/phone.py.
 * National-number lengths and display grouping are frontend conventions (the
 * backend stores a free CharField, max 20) — kept deliberately simple; the
 * server remains the authority on validity.
 */
import type { MarketCode } from "@/lib/market/fallback";

export type PhoneCountry = {
  code: MarketCode;
  dial: string;
  /** Allowed national-number lengths (digits, without trunk prefix). */
  nationalLength: readonly [min: number, max: number];
  /** Domestic trunk prefix users often type ("0300…"). */
  trunk?: string;
  /** Display grouping of the national number. */
  groups: readonly number[];
  example: string;
};

export const PHONE_COUNTRIES: Record<MarketCode, PhoneCountry> = {
  PK: { code: "PK", dial: "92", nationalLength: [9, 10], trunk: "0", groups: [3, 7], example: "300 1234567" },
  AE: { code: "AE", dial: "971", nationalLength: [8, 9], trunk: "0", groups: [2, 7], example: "50 1234567" },
  GB: { code: "GB", dial: "44", nationalLength: [9, 10], trunk: "0", groups: [4, 6], example: "7400 123456" },
  US: { code: "US", dial: "1", nationalLength: [10, 10], groups: [3, 3, 4], example: "201 555 0123" },
  CA: { code: "CA", dial: "1", nationalLength: [10, 10], groups: [3, 3, 4], example: "416 555 0123" },
};

const E164 = /^\+[1-9]\d{7,14}$/;

const digitsOnly = (s: string) => s.replace(/\D/g, "");

/** True when the input was typed in international form (+… or 00…). */
export function isInternationalInput(raw: string): boolean {
  const t = raw.trim();
  return t.startsWith("+") || digitsOnly(t).startsWith("00");
}

/**
 * Convert what the user typed to E.164. National input is combined with the
 * selected country's dial code (trunk "0" removed); international input
 * ("+92…", "0092…") is kept as typed. Returns "" for empty input.
 */
export function toE164(country: MarketCode, raw: string): string {
  const t = raw.trim();
  if (!t) return "";
  const digits = digitsOnly(t);
  if (!digits) return "";
  if (t.startsWith("+")) return `+${digits}`;
  if (digits.startsWith("00")) return `+${digits.slice(2)}`;
  const c = PHONE_COUNTRIES[country];
  let national = digits;
  if (c.trunk && national.startsWith(c.trunk)) national = national.slice(c.trunk.length);
  // Typed with the country code but without "+" (e.g. "923001234567").
  if (national.length > c.nationalLength[1] && national.startsWith(c.dial)) national = national.slice(c.dial.length);
  return `+${c.dial}${national}`;
}

/**
 * Split an E.164 number into a supported country and national digits.
 * "+1" is shared by US and CA: the preferred country wins when it matches.
 * Unknown dial codes return `country: null` with the full digits.
 */
export function splitE164(e164: string, preferred?: MarketCode): { country: MarketCode | null; national: string } {
  const digits = digitsOnly(e164);
  const candidates = Object.values(PHONE_COUNTRIES)
    .filter((c) => digits.startsWith(c.dial))
    .sort((a, b) => b.dial.length - a.dial.length || (a.code === preferred ? -1 : b.code === preferred ? 1 : 0));
  const match = candidates[0];
  if (!match) return { country: null, national: digits };
  return { country: match.code, national: digits.slice(match.dial.length) };
}

/** Group national digits for display ("3001234567" → "300 1234567"). */
export function formatNational(country: MarketCode, national: string): string {
  const digits = digitsOnly(national);
  const c = PHONE_COUNTRIES[country];
  if (digits.length < c.nationalLength[0] || digits.length > c.nationalLength[1]) return digits;
  const parts: string[] = [];
  let i = 0;
  c.groups.forEach((g, idx) => {
    const take = idx === c.groups.length - 1 ? digits.length - i : g;
    if (take > 0) parts.push(digits.slice(i, i + take));
    i += take;
  });
  return parts.join(" ");
}

/**
 * Client-side plausibility check: E.164 shape, and for supported countries the
 * national length. Unknown countries pass on shape alone.
 */
export function isPlausiblePhone(e164: string, preferred?: MarketCode): boolean {
  if (!E164.test(e164)) return false;
  const { country, national } = splitE164(e164, preferred);
  if (!country) return true;
  const [min, max] = PHONE_COUNTRIES[country].nationalLength;
  return national.length >= min && national.length <= max;
}
