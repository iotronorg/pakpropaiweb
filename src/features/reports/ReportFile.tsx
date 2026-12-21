"use client";

/**
 * The file of one generated report: the PDF from its stored address, or a CSV export downloaded through the API
 * (built when asked, so it can be downloaded again). Shared by the console and the workspace.
 */
import { Download } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { ownMessage, toApiError } from "@/lib/api/errors";
import type { ReportHistoryItem } from "@/lib/api/generated/model/reportHistoryItem";
import { downloadCsv, isCsv, safeFileUrl } from "./api";

export function useReportTypeName() {
  const t = useTranslations("admin.reports.type");
  return (k: string) => (t.has(`${k}.name`) ? t(`${k}.name`) : k.replace(/_/g, " "));
}

export function ReportFile({ r }: { r: ReportHistoryItem }) {
  const t = useTranslations("admin.reports");
  const tu = useTranslations("ui");
  const typeName = useReportTypeName();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (r.status !== "ready") return <span className="text-sm text-subtle">—</span>;
  if (isCsv(r.report_type)) {
    return (
      <span className="inline-flex flex-col items-start gap-1">
        <Button
          type="button"
          size="sm"
          variant="secondary"
          loading={busy}
          onClick={async () => {
            setBusy(true);
            setError(null);
            try {
              await downloadCsv(r);
            } catch (err) {
              const e = toApiError(err);
              setError(e.status === 404 ? t("csvGone") : (ownMessage(err) ?? tu(`error.message.${e.kind}`)));
            } finally {
              setBusy(false);
            }
          }}
        >
          <Download aria-hidden className="size-4" />
          {t("download")}
          <span className="sr-only">{t("downloadOf", { type: typeName(r.report_type) })}</span>
        </Button>
        {error && (
          <span role="alert" className="text-xs text-danger">
            {error}
          </span>
        )}
      </span>
    );
  }
  const url = safeFileUrl(r.file_url);
  if (!url) return <span className="text-sm text-subtle">—</span>;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm text-default underline">
      <Download aria-hidden className="size-4" />
      {t("download")}
      <span className="sr-only">{t("downloadOf", { type: typeName(r.report_type) })}</span>
    </a>
  );
}
