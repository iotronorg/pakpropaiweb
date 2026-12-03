import type { Locale } from "@/i18n/config";
import { ar } from "./ar";
import { en } from "./en";
import type { LegalDoc, LegalDocs } from "./types";
import { ur } from "./ur";

export type { LegalDoc, LegalDocs, LegalSection } from "./types";

const DOCS: Record<Locale, LegalDocs> = { en, ur, ar };

export function legalDoc(locale: string, kind: keyof LegalDocs): LegalDoc {
  return (DOCS[locale as Locale] ?? en)[kind];
}
