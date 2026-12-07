"use client";

import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { formatNumber, type AppLocale } from "@/lib/format";
import { MODERATION_PAGE_SIZE } from "./api";

/** Previous / Next for the page-number lists (20 per page). Hidden when everything fits on one page. */
export function Pager({ page, total, hasMore, onPage }: { page: number; total: number; hasMore: boolean; onPage: (page: number) => void }) {
  const t = useTranslations("moderation");
  const locale = useLocale() as AppLocale;
  if (total <= MODERATION_PAGE_SIZE && page <= 1) return null;
  const pages = Math.max(1, Math.ceil(total / MODERATION_PAGE_SIZE));
  return (
    <nav aria-label={t("items.pager.label")} className="flex items-center justify-between gap-3">
      <p className="text-sm text-muted">
        {t("items.pager.summary", { page: formatNumber(page, { locale }), pages: formatNumber(pages, { locale }) })}
      </p>
      <div className="flex gap-2">
        <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          {t("items.pager.previous")}
        </Button>
        <Button variant="secondary" size="sm" disabled={!hasMore} onClick={() => onPage(page + 1)}>
          {t("items.pager.next")}
        </Button>
      </div>
    </nav>
  );
}

/** `?page=` as a positive integer. */
export function readPage(search: URLSearchParams): number {
  return Math.max(1, Number.parseInt(search.get("page") ?? "1", 10) || 1);
}
