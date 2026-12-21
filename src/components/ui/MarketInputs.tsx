"use client";

/**
 * PhoneInput, MoneyInput, AreaInput — FRONTEND_DESIGN_SYSTEM §6.
 *
 * - PhoneInput: country select (default = market), E.164 value out, national
 *   number formatted on blur; pasting "+92…" switches the country.
 * - MoneyInput: currency adornment; value in major units (number | null);
 *   grouped on blur (lakh/crore for PKR); PK shows the amount in words.
 * - AreaInput: value + unit select. Units default to the backend AreaUnit
 *   choices; the market's default unit comes from the caller (market config
 *   API FBG-004 has no per-market unit list yet).
 *
 * All three are controlled and work with React Hook Form via <Controller>.
 */
import { forwardRef, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { areaUnitLabel, formatMoney, formatNumber, type AppLocale } from "@/lib/format";
import {
  PHONE_COUNTRIES,
  formatNational,
  isInternationalInput,
  splitE164,
  toE164,
} from "@/lib/format/phone";
import { DEFAULT_MARKET, groupingForCurrency, type MarketCode } from "@/lib/market/fallback";
import { cn } from "@/lib/utils";
import { useFieldControl } from "./Field";
import { controlBox, invalidBorder } from "./Input";
import { useLocale, useTranslations } from "next-intl";

type CommonProps = {
  id?: string;
  name?: string;
  disabled?: boolean;
  invalid?: boolean;
  required?: boolean;
  size?: "md" | "lg";
  className?: string;
  onBlur?: () => void;
  "aria-describedby"?: string;
};

const innerInput = "h-full min-w-0 flex-1 bg-transparent px-3 outline-none placeholder:text-subtle disabled:cursor-not-allowed tabular-nums";
const inlineSelect =
  "h-full shrink-0 cursor-pointer bg-transparent text-sm text-default outline-none focus-visible:outline-2 focus-visible:outline-focus disabled:cursor-not-allowed";

// ── Phone ────────────────────────────────────────────────────────────────

export type PhoneInputProps = CommonProps & {
  /** E.164 ("+923001234567") or "" when empty. */
  value: string;
  onChange: (e164: string) => void;
  defaultCountry?: MarketCode;
  countries?: MarketCode[];
  countryLabel?: string;
  placeholder?: string;
};

function initialPhoneState(value: string, fallback: MarketCode) {
  if (!value) return { country: fallback, text: "" };
  const { country, national } = splitE164(value, fallback);
  return country ? { country, text: formatNational(country, national) } : { country: fallback, text: value };
}

export const PhoneInput = forwardRef<HTMLInputElement, PhoneInputProps>(function PhoneInput(
  {
    value,
    onChange,
    defaultCountry = DEFAULT_MARKET,
    countries = Object.keys(PHONE_COUNTRIES) as MarketCode[],
    countryLabel,
    placeholder,
    id,
    name,
    disabled,
    invalid,
    required,
    size = "md",
    className,
    onBlur,
    "aria-describedby": describedBy,
  },
  ref,
) {
  const tu = useTranslations("ui");
  const field = useFieldControl({ id, describedBy, invalid, required });
  const [state, setState] = useState(() => initialPhoneState(value, defaultCountry));
  const [seen, setSeen] = useState(value);
  // Adopt external value changes (form reset, server data) without an effect.
  if (value !== seen) {
    setSeen(value);
    if (value !== toE164(state.country, state.text)) setState(initialPhoneState(value, state.country));
  }

  function emit(next: { country: MarketCode; text: string }) {
    setState(next);
    const e164 = toE164(next.country, next.text);
    setSeen(e164);
    onChange(e164);
  }

  return (
    <div className={cn(controlBox, field.invalid ? invalidBorder : "border-default", size === "lg" ? "h-11" : "h-9", className)}>
      <select
        aria-label={countryLabel ?? tu("countryCode")}
        value={state.country}
        disabled={disabled}
        onChange={(e) => emit({ country: e.target.value as MarketCode, text: state.text })}
        className={cn(inlineSelect, "ps-3 pe-1")}
      >
        {countries.map((c) => (
          <option key={c} value={c}>
            {c} +{PHONE_COUNTRIES[c].dial}
          </option>
        ))}
      </select>
      <span aria-hidden className="h-5 w-px bg-[var(--ds-border-default)]" />
      <input
        ref={ref}
        id={field.id}
        name={name}
        type="tel"
        inputMode="tel"
        autoComplete="tel"
        dir="ltr"
        disabled={disabled}
        placeholder={placeholder ?? PHONE_COUNTRIES[state.country].example}
        value={state.text}
        {...field.aria}
        onChange={(e) => {
          const raw = e.target.value;
          if (isInternationalInput(raw)) {
            const e164 = toE164(state.country, raw);
            const { country, national } = splitE164(e164, state.country);
            if (country && countries.includes(country)) return emit({ country, text: national });
          }
          emit({ country: state.country, text: raw });
        }}
        onBlur={() => {
          const { country, national } = splitE164(toE164(state.country, state.text), state.country);
          if (country === state.country) setState({ country, text: formatNational(country, national) });
          onBlur?.();
        }}
        className={cn(innerInput, "text-start")}
      />
    </div>
  );
});

// ── Numbers (money, area) ──────────────────────────────────────────────

/** Parse a typed number: digits, grouping commas/spaces, one decimal point. */
export function parseDecimal(raw: string, maxFractionDigits: number): { ok: true; value: number | null } | { ok: false } {
  const cleaned = raw.replace(/[,\s]/g, "");
  if (cleaned === "") return { ok: true, value: null };
  const pattern = maxFractionDigits > 0 ? new RegExp(`^\\d*(\\.\\d{0,${maxFractionDigits}})?$`) : /^\d*$/;
  if (!pattern.test(cleaned)) return { ok: false };
  if (cleaned === ".") return { ok: true, value: null };
  const n = Number(cleaned);
  return Number.isFinite(n) ? { ok: true, value: n } : { ok: false };
}

/** How many characters other than grouping separators come before `at` in `text`. */
function digitsBefore(text: string, at: number): number {
  return text.slice(0, at).replace(/[,\s]/g, "").length;
}

/** The position in `raw` (no separators) after `n` such characters. */
function atDigit(raw: string, n: number): number {
  return Math.min(n, raw.length);
}

type NumberBoxProps = CommonProps & {
  value: number | null;
  onChange: (value: number | null) => void;
  maxFractionDigits: number;
  grouping: "standard" | "lakh_crore";
  start?: ReactNode;
  end?: ReactNode;
  placeholder?: string;
};

const NumberBox = forwardRef<HTMLInputElement, NumberBoxProps>(function NumberBox(
  { value, onChange, maxFractionDigits, grouping, start, end, placeholder, id, name, disabled, invalid, required, size = "md", className, onBlur, "aria-describedby": describedBy },
  ref,
) {
  const field = useFieldControl({ id, describedBy, invalid, required });
  // While focused the raw text is shown; otherwise the grouped value.
  const [draft, setDraft] = useState<string | null>(null);
  const shown = draft ?? (value == null ? "" : formatNumber(value, { grouping, maximumFractionDigits: maxFractionDigits }));
  // Swapping the grouped text for the raw one on focus resets the selection: a field tabbed into (all selected)
  // then appended what was typed ("50,00,000" + "5500000"). Keep the selection, counted in digits (UX-J9).
  const box = useRef<HTMLInputElement | null>(null);
  const keep = useRef<[number, number] | null>(null);
  useLayoutEffect(() => {
    const el = box.current;
    const sel = keep.current;
    keep.current = null;
    if (!el || !sel || draft == null || document.activeElement !== el) return;
    el.setSelectionRange(atDigit(draft, sel[0]), atDigit(draft, sel[1]));
  }, [draft]);
  return (
    <div className={cn(controlBox, field.invalid ? invalidBorder : "border-default", size === "lg" ? "h-11" : "h-9", className)}>
      {start}
      <input
        ref={(el) => {
          box.current = el;
          if (typeof ref === "function") ref(el);
          else if (ref) ref.current = el;
        }}
        id={field.id}
        name={name}
        type="text"
        inputMode={maxFractionDigits > 0 ? "decimal" : "numeric"}
        autoComplete="off"
        dir="ltr"
        disabled={disabled}
        placeholder={placeholder}
        value={shown}
        {...field.aria}
        onFocus={(e) => {
          const t = e.currentTarget;
          keep.current = [digitsBefore(t.value, t.selectionStart ?? t.value.length), digitsBefore(t.value, t.selectionEnd ?? t.value.length)];
          setDraft(value == null ? "" : String(value));
        }}
        onChange={(e) => {
          const parsed = parseDecimal(e.target.value, maxFractionDigits);
          if (!parsed.ok) return; // ignore characters that can't be part of a number
          setDraft(e.target.value);
          onChange(parsed.value);
        }}
        onBlur={() => {
          setDraft(null);
          onBlur?.();
        }}
        className={cn(innerInput, "text-start")}
      />
      {end}
    </div>
  );
});

export type MoneyInputProps = CommonProps & {
  /** Major units (e.g. rupees, dirhams). */
  value: number | null;
  onChange: (value: number | null) => void;
  currency: string;
  /** Default 0 for PKR (prices are whole rupees), 2 otherwise. */
  maxFractionDigits?: number;
  /** Show "1.25 crore" beside the field for lakh/crore currencies. Default true. */
  showWords?: boolean;
  placeholder?: string;
};

export const MoneyInput = forwardRef<HTMLInputElement, MoneyInputProps>(function MoneyInput(
  { currency, maxFractionDigits, showWords = true, value, ...rest },
  ref,
) {
  const grouping = groupingForCurrency(currency);
  const locale = useLocale() as AppLocale;
  const words = showWords && grouping === "lakh_crore" && value != null && value >= 100_000 ? formatMoney(value, currency, { locale, compact: true }) : null;
  return (
    <NumberBox
      ref={ref}
      {...rest}
      value={value}
      grouping={grouping}
      maxFractionDigits={maxFractionDigits ?? (grouping === "lakh_crore" ? 0 : 2)}
      start={<span className="shrink-0 ps-3 text-[13px] font-medium text-muted">{currency}</span>}
      end={
        words ? (
          <span className="shrink-0 pe-3 text-[13px] text-muted" aria-live="polite">
            {words.replace(currency, "").trim()}
          </span>
        ) : undefined
      }
    />
  );
});

export const AREA_UNITS = ["marla", "kanal", "sqft", "sqm", "acre", "guntha", "cent"] as const;

export type AreaValue = { value: number | null; unit: string };

export type AreaInputProps = CommonProps & {
  value: AreaValue;
  onChange: (value: AreaValue) => void;
  units?: readonly string[];
  unitLabel?: string;
  placeholder?: string;
};

export const AreaInput = forwardRef<HTMLInputElement, AreaInputProps>(function AreaInput(
  { value, onChange, units = AREA_UNITS, unitLabel, disabled, ...rest },
  ref,
) {
  const tu = useTranslations("ui");
  const locale = useLocale() as AppLocale;
  return (
    <NumberBox
      ref={ref}
      {...rest}
      disabled={disabled}
      value={value.value}
      onChange={(n) => onChange({ ...value, value: n })}
      grouping="standard"
      maxFractionDigits={2}
      end={
        <>
          <span aria-hidden className="h-5 w-px bg-[var(--ds-border-default)]" />
          <select
            aria-label={unitLabel ?? tu("unit")}
            value={value.unit}
            disabled={disabled}
            onChange={(e) => onChange({ ...value, unit: e.target.value })}
            className={cn(inlineSelect, "ps-2 pe-3")}
          >
            {units.map((u) => (
              <option key={u} value={u}>
                {areaUnitLabel(u, locale)}
              </option>
            ))}
          </select>
        </>
      }
    />
  );
});
