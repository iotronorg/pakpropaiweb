"use client";

/** SCR-ORG-023 Send template (FE-WA-003): write first when WhatsApp's 24-hour window is closed. See template-api.ts. */
import { useTranslations } from "next-intl";
import { FileText, Plus, Trash2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogContent } from "@/components/ui/Dialog";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { Alert, IconButton } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { newIdempotencyKey } from "@/lib/api";
import { errorMessage, toApiError } from "@/lib/api/errors";
import { useSession } from "@/lib/session/use-session";
import {
  FALLBACK_LANGUAGES, MAX_VARIABLES, VARIABLE_MAX, fillBody, unsupported, useSendTemplate, useTemplateDetails, useTemplateNames, variableCount,
  type TemplateDetail,
} from "./template-api";

const PROBLEMS: Record<string, "notApproved" | "optedOut" | "rateLimited" | "noPhone" | "withheld"> = {
  "whatsapp.template_not_approved": "notApproved",
  "whatsapp.opted_out": "optedOut",
  "whatsapp.rate_limited": "rateLimited",
  "whatsapp.no_phone": "noPhone",
  "lead.contact_withheld": "withheld",
};

export function TemplateButton({ orgId, leadId }: { orgId: string; leadId: string }) {
  const t = useTranslations("inbox.template");
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button size="sm" variant="secondary" icon={<FileText aria-hidden className="size-4" />} onClick={() => setOpen(true)}>
        {t("open")}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        {open && (
          <DialogContent title={t("title")} description={t("body")} size="md">
            <TemplatePicker orgId={orgId} leadId={leadId} onDone={() => setOpen(false)} />
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}

function TemplatePicker({ orgId, leadId, onDone }: { orgId: string; leadId: string; onDone: () => void }) {
  const t = useTranslations("inbox.template");
  const account = useSession().data?.user.accountType;
  const names = useTemplateNames(orgId, true);
  const readable = account === "developer" || account === "admin";
  const details = useTemplateDetails(orgId, readable);
  if (names.isPending || (readable && details.isPending)) return <SkeletonRows rows={3} />;
  if (names.error) return <ErrorState error={names.error} onRetry={() => names.refetch()} />;
  if (names.data.length === 0) return <p className="text-sm text-muted">{t("none")}</p>;
  return <TemplateForm orgId={orgId} leadId={leadId} names={names.data} details={details.data ?? []} onDone={onDone} />;
}

type FormProps = { orgId: string; leadId: string; names: string[]; details: TemplateDetail[]; onDone: () => void };

function TemplateForm({ orgId, leadId, names, details, onDone }: FormProps) {
  const t = useTranslations("inbox.template");
  const toast = useToast();
  const send = useSendTemplate(orgId, leadId);
  const languagesOf = (n: string) => {
    const known = details.filter((d) => d.name === n).map((d) => d.language);
    return known.length ? known : [...FALLBACK_LANGUAGES];
  };
  const [name, setName] = useState(names[0]!);
  const [language, setLanguage] = useState(languagesOf(names[0]!)[0]!);
  const [values, setValues] = useState<string[]>([]);
  // One key per message: trying the same message again can't send it twice.
  const [key, setKey] = useState(newIdempotencyKey);

  const detail = details.find((d) => d.name === name && d.language === language);
  const count = detail ? variableCount(detail) : values.length;
  const shown = Array.from({ length: count }, (_, i) => values[i] ?? "");
  const blocked = !!detail && unsupported(detail);
  const ready = !blocked && shown.every((v) => v.trim());
  const code = send.error ? toApiError(send.error).code : "";

  function changed() {
    setKey(newIdempotencyKey());
    send.reset();
  }
  const setValue = (i: number, v: string) => {
    setValues(shown.map((x, j) => (j === i ? v : x)));
    changed();
  };

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!ready || send.isPending) return;
        send.mutate(
          { name, language, variables: shown.map((v) => v.trim()), key },
          {
            onSuccess: () => {
              toast({ tone: "success", title: t("queued"), description: t("queuedBody") });
              onDone();
            },
          },
        );
      }}
    >
      <Field label={t("template")}>
        <Select
          value={name}
          disabled={send.isPending}
          onValueChange={(n) => {
            setName(n);
            setLanguage(languagesOf(n)[0]!);
            setValues([]);
            changed();
          }}
          options={names.map((n) => ({ value: n, label: n.replace(/_/g, " ") }))}
        />
      </Field>
      <Field label={t("language")} helper={detail ? undefined : t("languageHelp")}>
        <Select
          value={language}
          disabled={send.isPending}
          onValueChange={(l) => {
            setLanguage(l);
            setValues([]);
            changed();
          }}
          options={languagesOf(name).map((l) => ({ value: l, label: l }))}
        />
      </Field>

      {blocked ? (
        <Alert tone="warning" title={t("unsupported")} />
      ) : (
        <>
          {shown.map((v, i) => (
            <div key={i} className="flex items-end gap-2">
              <Field label={t("value", { n: i + 1 })} className="min-w-0 flex-1">
                <Input dir="auto" maxLength={VARIABLE_MAX} value={v} readOnly={send.isPending} onChange={(e) => setValue(i, e.target.value)} />
              </Field>
              {!detail && i === shown.length - 1 && (
                <IconButton
                  type="button"
                  aria-label={t("removeValue", { n: i + 1 })}
                  disabled={send.isPending}
                  onClick={() => {
                    setValues(shown.slice(0, -1));
                    changed();
                  }}
                >
                  <Trash2 aria-hidden />
                </IconButton>
              )}
            </div>
          ))}
          {detail ? (
            <div>
              <p className="text-sm font-medium text-default">{t("preview")}</p>
              <p className="mt-1.5 whitespace-pre-line break-words rounded-control bg-subtle px-3 py-2 text-sm text-default" dir="auto">
                {fillBody(detail, shown)}
              </p>
            </div>
          ) : (
            <>
              {shown.length < MAX_VARIABLES && (
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={send.isPending}
                  icon={<Plus aria-hidden className="size-4" />}
                  onClick={() => {
                    setValues([...shown, ""]);
                    changed();
                  }}
                >
                  {t("addValue")}
                </Button>
              )}
              <Alert tone="info" title={t("noPreview")}>
                {t("noPreviewBody")}
              </Alert>
            </>
          )}
        </>
      )}
      <p className="text-xs text-muted">{t("consent")}</p>
      <div aria-live="polite">
        {send.error && (
          <Alert tone="danger" title={t("failed")}>
            {PROBLEMS[code] ? t(`problems.${PROBLEMS[code]}`) : errorMessage(send.error)}
          </Alert>
        )}
      </div>
      <div className="flex justify-end">
        <Button type="submit" loading={send.isPending} disabled={!ready}>
          {t("send")}
        </Button>
      </div>
    </form>
  );
}
