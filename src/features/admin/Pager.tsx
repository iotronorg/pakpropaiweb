"use client";

import { useLocale, useTranslations } from "next-intl";
import { Button } from "@/components/ui/Button";
import { formatNumber, type AppLocale } from "@/lib/format";

/** Previous / Next for the console lists. Hidden when everything fits on one page. */
export function Pager({ page, pages, onPage }: { page: number; pages: number; onPage: (page: number) => void }) {
  const t = useTranslations("admin.pager");
  const locale = useLocale() as AppLocale;
  if (pages <= 1 && page <= 1) return null;
  return (
    <nav aria-label={t("label")} className="flex items-center justify-between gap-3">
      <p className="text-sm text-muted">{t("summary", { page: formatNumber(page, { locale }), pages: formatNumber(pages, { locale }) })}</p>
      <div className="flex gap-2">
        <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          {t("previous")}
        </Button>
        <Button variant="secondary" size="sm" disabled={page >= pages} onClick={() => onPage(page + 1)}>
          {t("next")}
        </Button>
      </div>
    </nav>
  );
}
