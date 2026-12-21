/**
 * Languages an agent speaks (`Agent.languages`, FBG-157). The agent's own profile saves ISO 639 codes; older
 * profiles, and managers on Routing before this, hold English names. Lead routing reads both.
 */
import type { AppLocale } from "./index";

/** English names the backend turns into codes (apps/agents/serializers.LANGUAGE_CODES). */
const CODE_OF: Record<string, string> = {
  english: "en", urdu: "ur", "roman urdu": "ur", arabic: "ar", punjabi: "pa", pashto: "ps", sindhi: "sd", balochi: "bal", saraiki: "skr",
  hindi: "hi", persian: "fa", farsi: "fa", french: "fr", spanish: "es", chinese: "zh", mandarin: "zh", russian: "ru", tagalog: "tl",
  malayalam: "ml", bengali: "bn", turkish: "tr", german: "de", italian: "it", portuguese: "pt",
};

/** The languages offered to pick from. */
export const LANGUAGE_CODES: readonly string[] = [...new Set(Object.values(CODE_OF))];

/** Known names become codes, repeats are dropped, anything else stays as it was typed. */
export function toLanguageCodes(values: readonly string[]): string[] {
  const out: string[] = [];
  for (const raw of values) {
    const text = raw.replace(/\s+/g, " ").trim();
    const low = text.toLowerCase();
    const v = CODE_OF[low] ?? (/^[a-z]{2,3}$/.test(low) ? low : text);
    if (v && !out.includes(v)) out.push(v);
  }
  return out;
}

/** A code in the reader's language ("ur" → "Urdu"); other text as it is. */
export function languageName(value: string, locale: AppLocale): string {
  const [code] = toLanguageCodes([value]);
  if (!code || !/^[a-z]{2,3}$/.test(code)) return value;
  try {
    return new Intl.DisplayNames([locale], { type: "language" }).of(code) ?? code;
  } catch {
    return code;
  }
}
