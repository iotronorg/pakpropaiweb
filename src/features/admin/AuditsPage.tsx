"use client";

/**
 * FE-ADMIN-020 property audits (SCR-ADM-046, `/admin/audit`, `admin.system`). Replaces the legacy page (English
 * only, one spinner, no error state) and keeps what it showed: the 100 newest AI property audits with place, size,
 * the phone that asked, estimated value in its currency, risk, investment grade, liquidity and whether a PDF was
 * made. Since backend session 50 (FBG-133) the PDF downloads with the app's sign-in: a made PDF is a link that
 * opens in a new tab.
 */
import { Download, FileText, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useMemo } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { DataTable } from "@/components/ui/DataTable";
import { EmptyState } from "@/components/ui/EmptyState";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { formatArea, formatDate, formatMoney, formatNumber, type AppLocale } from "@/lib/format";
import { useSession } from "@/lib/session/use-session";
import { Header } from "./AiPages";
import { AUDIT_LIMIT, auditPdfUrl, gradeTone, riskTone, useAudits, type PropertyAuditRow } from "./audit-api";

function PdfLink({ audit }: { audit: PropertyAuditRow }) {
  const t = useTranslations("admin.audits");
  return (
    <a
      href={auditPdfUrl(audit.id)}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-1 text-sm font-medium text-default underline hover:no-underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      <Download aria-hidden className="size-4" />
      {t("pdf.download")}
      <span className="sr-only">{t("pdf.downloadOf", { id: audit.id })}</span>
    </a>
  );
}

const titleCase = (s: string) => s.replace(/_/g, " ").replace(/^\p{L}/u, (c) => c.toUpperCase());

export function AuditsPage() {
  const t = useTranslations("admin.audits");
  const locale = useLocale() as AppLocale;
  const timeZone = useSession().data?.timeZone ?? undefined;
  const q = useAudits();

  const columns = useMemo<ColumnDef<PropertyAuditRow>[]>(
    () => [
      {
        id: "property",
        header: t("col.property"),
        enableSorting: false,
        meta: { label: t("col.property") },
        cell: ({ row: { original: a } }) => (
          <div className="min-w-0">
            <p className="font-medium text-default" dir="auto">{titleCase(a.property_type) /* listing-v1-ok: PropertyAudit field */}</p>
            <p className="max-w-56 truncate text-xs text-muted" dir="auto">
              {[a.location, titleCase(a.city)].filter(Boolean).join(", ")}
            </p>
            {a.area_size != null && <p className="text-xs text-muted">{formatArea(a.area_size, a.area_unit, { locale }) /* listing-v1-ok: PropertyAudit field */}</p>}
          </div>
        ),
      },
      {
        id: "phone",
        header: t("col.phone"),
        enableSorting: false,
        meta: { label: t("col.phone") },
        cell: ({ row }) => (row.original.phone ? <bdi className="font-mono text-xs">{row.original.phone}</bdi> : <span className="text-muted">—</span>),
      },
      {
        id: "value",
        header: t("col.value"),
        enableSorting: false,
        meta: { label: t("col.value"), align: "end" },
        cell: ({ row }) => <span className="whitespace-nowrap tabular-nums">{formatMoney(row.original.estimated_value, row.original.currency, { locale, compact: true })}</span>,
      },
      {
        id: "risk",
        header: t("col.risk"),
        enableSorting: false,
        meta: { label: t("col.risk") },
        cell: ({ row }) =>
          row.original.risk_score == null ? (
            <span className="text-muted">—</span>
          ) : (
            <StatusBadge tone={riskTone(row.original.risk_score)} label={t("outOf10", { n: formatNumber(row.original.risk_score, { locale }) })} />
          ),
      },
      {
        id: "grade",
        header: t("col.grade"),
        enableSorting: false,
        meta: { label: t("col.grade") },
        cell: ({ row }) => {
          const g = row.original.investment_grade;
          if (!g) return <span className="text-muted">—</span>;
          return <StatusBadge tone={gradeTone(g)} label={t.has(`grade.${g}`) ? t(`grade.${g}`) : g} />;
        },
      },
      {
        id: "liquidity",
        header: t("col.liquidity"),
        enableSorting: false,
        meta: { label: t("col.liquidity") },
        cell: ({ row }) => {
          const l = row.original.liquidity_score;
          if (l == null) return <span className="text-muted">—</span>;
          return (
            <span className="flex items-center gap-2">
              <span aria-hidden className="block h-1.5 w-14 rounded-full bg-subtle">
                <span className="block h-1.5 rounded-full bg-brand-solid" style={{ width: `${Math.min(100, Math.max(0, l * 10))}%` }} />
              </span>
              <span className="text-xs tabular-nums">{t("outOf10", { n: formatNumber(l, { locale }) })}</span>
            </span>
          );
        },
      },
      {
        id: "created",
        header: t("col.created"),
        enableSorting: false,
        meta: { label: t("col.created") },
        cell: ({ row }) => <span className="whitespace-nowrap text-sm text-muted">{formatDate(row.original.created_at, { locale, timeZone })}</span>,
      },
      {
        id: "pdf",
        header: t("col.pdf"),
        enableSorting: false,
        meta: { label: t("col.pdf") },
        cell: ({ row }) => (row.original.has_pdf ? <PdfLink audit={row.original} /> : <span className="text-sm text-muted">{t("pdf.none")}</span>),
      },
    ],
    [t, locale, timeZone],
  );

  const rows = q.data ?? [];
  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <Header title={t("title")} subtitle={t("subtitle")}>
        <Link
          href="/admin/audit/benchmarks"
          className="inline-flex items-center gap-1.5 rounded-control border border-default bg-surface px-3 py-2 text-sm font-medium text-default hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          <SlidersHorizontal aria-hidden className="size-4" />
          {t("benchmarks")}
        </Link>
      </Header>
      <DataTable
        caption={t("caption")}
        data={rows}
        columns={columns}
        getRowId={(a) => String(a.id)}
        focusableScroll
        loading={q.isPending}
        error={q.error}
        onRetry={() => void q.refetch()}
        empty={<EmptyState icon={<FileText />} title={t("empty.title")} description={t("empty.body")} />}
        renderCard={(a) => (
          <div className="space-y-1">
            <p className="font-medium text-default" dir="auto">
              {titleCase(a.property_type) /* listing-v1-ok: PropertyAudit field */} · {titleCase(a.city)}
            </p>
            <p className="text-sm tabular-nums">{formatMoney(a.estimated_value, a.currency, { locale, compact: true })}</p>
            <div className="flex flex-wrap gap-2">
              {a.risk_score != null && <StatusBadge tone={riskTone(a.risk_score)} label={t("riskOutOf10", { n: formatNumber(a.risk_score, { locale }) })} />}
              {a.investment_grade && <StatusBadge tone={gradeTone(a.investment_grade)} label={t.has(`grade.${a.investment_grade}`) ? t(`grade.${a.investment_grade}`) : a.investment_grade} />}
            </div>
            {a.has_pdf && <PdfLink audit={a} />}
            <p className="text-xs text-muted">{formatDate(a.created_at, { locale, timeZone })}</p>
          </div>
        )}
      />
      {rows.length >= AUDIT_LIMIT && <p className="text-xs text-muted">{t("limit", { n: AUDIT_LIMIT })}</p>}
    </div>
  );
}
