"use client";

/**
 * Shared Previous/Next pager for paged lists (UX-APP-001): the same pattern the workspace lists use
 * (labelled `nav`, a localized "1–20 of 57" summary, secondary buttons), with the `leadList.pager`
 * wording. Renders nothing for a single page.
 */
import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { formatNumber, type AppLocale } from "@/lib/format";

interface PaginationProps {
  page: number;
  pageSize: number;
  total: number;
  onPage: (page: number) => void;
}

export function Pagination({ page, pageSize, total, onPage }: PaginationProps) {
  const t = useTranslations("leadList.pager");
  const locale = useLocale() as AppLocale;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  if (totalPages <= 1) return null;
  const n = (v: number) => formatNumber(v, { locale });
  return (
    <nav aria-label={t("label")} className="mt-4 flex items-center justify-between gap-3 border-t border-default pt-3">
      <p className="text-sm text-muted">
        {t("summary", {
          from: n(Math.min((page - 1) * pageSize + 1, total)),
          to: n(Math.min(page * pageSize, total)),
          total: n(total),
        })}
      </p>
      <div className="flex gap-2">
        <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          {t("previous")}
        </Button>
        <Button variant="secondary" size="sm" disabled={page >= totalPages} onClick={() => onPage(page + 1)}>
          {t("next")}
        </Button>
      </div>
    </nav>
  );
}
