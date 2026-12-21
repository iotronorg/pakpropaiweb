"use client";

import { Printer } from "lucide-react";
import { useTranslations } from "next-intl";

/** The browser's print dialog also offers "Save as PDF". */
export function PrintButton() {
  const t = useTranslations("docs");
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex h-9 items-center gap-2 rounded-control border border-default bg-surface px-3 text-sm font-medium text-default hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus print:hidden"
    >
      <Printer aria-hidden className="size-4" />
      {t("print")}
    </button>
  );
}
