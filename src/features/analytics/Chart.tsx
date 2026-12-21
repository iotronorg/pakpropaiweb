"use client";

/**
 * FE-ANL-006 shared parts of the analytics screens: a column chart that can be read as a table (every chart
 * has a "Show as table" switch; in chart mode screen readers get the same table, visually hidden), and the
 * breakdown table with proportional bars used for counts by status or source.
 * Columns follow the reading direction (RTL: newest on the left).
 */
import { BarChart3, Table2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Surface";
import { formatNumber, type AppLocale } from "@/lib/format";
import { cn } from "@/lib/utils";

export type ChartPoint = { key: string; label: string; value: number };

function PointsTable({ caption, valueLabel, periodLabel, points, className }: { caption: string; valueLabel: string; periodLabel: string; points: ChartPoint[]; className?: string }) {
  const locale = useLocale() as AppLocale;
  return (
    <table className={cn("w-full text-sm", className)}>
      <caption className="sr-only">{caption}</caption>
      <thead>
        <tr className="border-b border-default text-xs text-muted">
          <th scope="col" className="px-3 py-2 text-start font-medium">{periodLabel}</th>
          <th scope="col" className="px-3 py-2 text-end font-medium">{valueLabel}</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-default">
        {points.map((p) => (
          <tr key={p.key}>
            <th scope="row" className="whitespace-nowrap px-3 py-1.5 text-start font-normal text-default">{p.label}</th>
            <td className="px-3 py-1.5 text-end tabular-nums">{formatNumber(p.value, { locale })}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** A card with a column chart over time, a chart/table switch, and optional header controls. */
export function TrendChart({
  title,
  description,
  valueLabel,
  periodLabel,
  points,
  empty,
  actions,
  level = 2,
  children,
}: {
  title: string;
  /** Heading level of the title (3 inside a titled section). */
  level?: 2 | 3;
  description?: string;
  valueLabel: string;
  periodLabel: string;
  points: ChartPoint[];
  /** Shown instead of the chart when every value is 0. */
  empty: string;
  actions?: ReactNode;
  /** Below the chart (e.g. totals). */
  children?: ReactNode;
}) {
  const t = useTranslations("analytics.chart");
  const locale = useLocale() as AppLocale;
  const [asTable, setAsTable] = useState(false);
  const max = Math.max(1, ...points.map((p) => p.value));
  const blank = points.every((p) => p.value === 0);
  const Heading = level === 3 ? "h3" : "h2";
  const toggle = blank ? null : (
    <Button
      variant="ghost"
      size="sm"
      icon={asTable ? <BarChart3 aria-hidden className="size-4" /> : <Table2 aria-hidden className="size-4" />}
      aria-pressed={asTable}
      onClick={() => setAsTable((v) => !v)}
    >
      {t("asTable")}
    </Button>
  );
  return (
    <Card className="min-w-0">
      {/* Like CardHeader, but the controls wrap under the title on narrow screens. */}
      <div className="flex flex-wrap items-start gap-3 border-b border-default px-4 py-3">
        <div className="min-w-0 flex-1 basis-48">
          <Heading className="text-base font-semibold text-default">{title}</Heading>
          {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
        </div>
        <div className="flex flex-wrap items-center gap-2">{actions}{toggle}</div>
      </div>
      <div className="p-4">
        {blank ? (
          <p className="py-6 text-center text-sm text-muted">{empty}</p>
        ) : asTable ? (
          <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={title}>
            <PointsTable caption={title} valueLabel={valueLabel} periodLabel={periodLabel} points={points} />
          </div>
        ) : (
          <figure>
            <div aria-hidden className="flex h-44 items-end gap-1.5 border-b border-default">
              {points.map((p) => (
                <div key={p.key} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" title={`${p.label}: ${formatNumber(p.value, { locale })}`}>
                  {points.length <= 16 && <span className="text-[11px] tabular-nums text-muted">{formatNumber(p.value, { locale })}</span>}
                  <span className="block w-full max-w-10 rounded-t-sm bg-brand-solid" style={{ height: `${p.value === 0 ? 0 : Math.max(2, (p.value / max) * 85)}%` }} />
                </div>
              ))}
            </div>
            {/* Whole labels, never cut (UX-AUD-083): at most 3 on a phone (a week label is long) and 8 wider, each free to run past its
                own narrow column; the first starts at the edge so it stays inside the card. */}
            <div aria-hidden className="mt-1.5 flex h-4 gap-1.5">
              {points.map((p, i) => {
                const wide = i % Math.max(1, Math.ceil(points.length / 8)) === 0;
                const narrow = i % Math.max(1, Math.ceil(points.length / 3)) === 0;
                return (
                  <span key={p.key} className="relative min-w-0 flex-1">
                    {(wide || narrow) && (
                      <span
                        className={cn(
                          "absolute top-0 whitespace-nowrap text-[11px] text-subtle",
                          i === 0 ? "start-0" : "start-1/2 -translate-x-1/2 rtl:translate-x-1/2",
                          !narrow && "hidden sm:block",
                          !wide && "sm:hidden",
                        )}
                      >
                        {p.label}
                      </span>
                    )}
                  </span>
                );
              })}
            </div>
            <figcaption className="sr-only">
              <PointsTable caption={title} valueLabel={valueLabel} periodLabel={periodLabel} points={points} />
            </figcaption>
          </figure>
        )}
        {children}
      </div>
    </Card>
  );
}

/** Counts with a bar each and their share of the total. */
export function Breakdown({ caption, rows, empty }: { caption: string; rows: Array<{ key: string; label: string; count: number }>; empty: string }) {
  const t = useTranslations("analytics.chart");
  const locale = useLocale() as AppLocale;
  if (rows.length === 0) return <p className="px-1 py-2 text-sm text-muted">{empty}</p>;
  const max = Math.max(...rows.map((r) => r.count));
  const total = rows.reduce((s, r) => s + r.count, 0);
  return (
    <table className="w-full text-sm">
      <caption className="pb-2 text-start text-xs font-medium text-muted">{caption}</caption>
      <tbody className="divide-y divide-default">
        {rows.map((r) => (
          <tr key={r.key}>
            <th scope="row" className="py-1.5 pe-3 text-start font-normal text-default">{r.label}</th>
            <td className="py-1.5 text-end tabular-nums">{formatNumber(r.count, { locale })}</td>
            <td className="w-14 py-1.5 text-end text-xs tabular-nums text-muted">{t("share", { n: formatNumber((r.count / total) * 100, { locale, maximumFractionDigits: 0 }) })}</td>
            <td className="w-2/5 py-1.5 ps-3" aria-hidden>
              <span className="block h-2 rounded-full bg-subtle">
                <span className="block h-2 rounded-full bg-brand-solid" style={{ width: `${Math.max(2, (r.count / max) * 100)}%` }} />
              </span>
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
