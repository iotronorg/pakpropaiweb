"use client";

/** Number formats shared by the analytics screens: counts, percents, durations and ratings in the reader's language. */
import { useLocale, useTranslations } from "next-intl";
import { formatNumber, type AppLocale } from "@/lib/format";

export function useFigures() {
  const t = useTranslations("analytics");
  const locale = useLocale() as AppLocale;
  const n = (v: number | null | undefined, digits = 0) => (v == null ? "—" : formatNumber(v, { locale, maximumFractionDigits: digits }));
  return {
    n,
    pct: (v: number | null | undefined) => (v == null ? "—" : t("unit.pct", { n: n(v, 1) })),
    /** Minutes as "45 min", "2.5 h" or "3 days". */
    minutes: (v: number | null | undefined) =>
      v == null ? "—" : v < 60 ? t("unit.minutes", { n: n(v) }) : v < 48 * 60 ? t("unit.hours", { n: n(v / 60, 1) }) : t("unit.days", { n: n(v / 1440, 1) }),
    hours: (v: number | null | undefined) => (v == null ? "—" : v < 1 ? t("unit.minutes", { n: n(v * 60) }) : t("unit.hours", { n: n(v, 1) })),
    rating: (v: number | null | undefined) => (v == null ? "—" : t("unit.rating", { n: n(v, 2) })),
  };
}
