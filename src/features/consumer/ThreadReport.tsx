"use client";

/** Reporting a thread and saying why a message wasn't sent, for both sides of an enquiry thread. */
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogContent } from "@/components/ui/Dialog";
import { Field } from "@/components/ui/Field";
import { Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Alert } from "@/components/ui/Surface";
import { ownMessage, toApiError } from "@/lib/api/errors";
import { MAX_REPORT, REPORT_CATEGORIES, useReport } from "./thread-api";

type T = ReturnType<typeof useTranslations<"consumer">>;

export function ThreadReportDialog({ threadId, body, open, onOpenChange, onDone }: { threadId: string; /** Who isn't told, in the caller's words. */ body: string; open: boolean; onOpenChange: (o: boolean) => void; onDone: () => void }) {
  const t = useTranslations("consumer");
  const report = useReport(threadId);
  const [category, setCategory] = useState("");
  const [text, setText] = useState("");
  const [tried, setTried] = useState(false);
  const reset = () => {
    setCategory("");
    setText("");
    setTried(false);
    report.reset();
  };
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) reset();
        onOpenChange(o);
      }}
    >
      <DialogContent
        title={t("thread.report.title")}
        description={body}
        footer={
          <>
            <Button variant="secondary" onClick={() => onOpenChange(false)}>
              {t("thread.keep")}
            </Button>
            <Button
              variant="danger"
              loading={report.isPending}
              onClick={() => {
                setTried(true);
                if (!category) return;
                report.mutate(
                  { category: category as (typeof REPORT_CATEGORIES)[number], text: text.trim() },
                  {
                    onSuccess: () => {
                      reset();
                      onOpenChange(false);
                      onDone();
                    },
                  },
                );
              }}
            >
              {t("thread.report.send")}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Field label={t("thread.report.category")} required error={tried && !category ? t("thread.report.categoryRequired") : undefined}>
            <Select
              value={category}
              onValueChange={setCategory}
              placeholder={t("thread.report.choose")}
              options={REPORT_CATEGORIES.map((c) => ({ value: c, label: t(`thread.report.categories.${c}`) }))}
            />
          </Field>
          <Field name="report-text" label={t("thread.report.details")} helper={t("thread.count", { n: text.length, max: MAX_REPORT })}>
            <Textarea value={text} maxLength={MAX_REPORT} onChange={(e) => setText(e.target.value)} />
          </Field>
          {report.isError && <Alert tone="danger" title={reportError(t, report.error)} />}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function reportError(t: T, error: unknown): string {
  return toApiError(error).kind === "throttled" ? t("thread.report.limit") : ownMessage(error) ?? t("thread.sendError.other");
}

/** Why a thread message wasn't sent, by the backend's `enquiry.*` code. */
export function threadSendError(t: T, error: unknown): string {
  const code = toApiError(error).code.replace(/^enquiry\./, "");
  return code && t.has(`thread.sendError.${code}`) ? t(`thread.sendError.${code}` as "thread.sendError.closed") : ownMessage(error) ?? t("thread.sendError.other");
}
