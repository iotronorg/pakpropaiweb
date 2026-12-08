"use client";

/** SCR-ORG-023 Send template (FE-WA-003): write first when WhatsApp's 24-hour window is closed. See template-api.ts. */
import { useLocale, useTranslations } from "next-intl";
import { FileText } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogContent } from "@/components/ui/Dialog";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { Alert } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { newIdempotencyKey } from "@/lib/api";
import { ownMessage, toApiError } from "@/lib/api/errors";
import { VARIABLE_MAX, fillBody, unsupported, useSendTemplate, useTemplates, type AgentTemplate } from "./template-api";

const PROBLEMS: Record<string, "notApproved" | "optedOut" | "rateLimited" | "noPhone" | "withheld" | "changed"> = {
  "whatsapp.template_not_approved": "notApproved",
  "whatsapp.opted_out": "optedOut",
  "whatsapp.rate_limited": "rateLimited",
  "whatsapp.no_phone": "noPhone",
  "lead.contact_withheld": "withheld",
  // The list we showed no longer matches Meta (a language or a blank changed): reload it.
  "whatsapp.template_language": "changed",
  "whatsapp.template_values": "changed",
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
  const templates = useTemplates(orgId, true);
  if (templates.isPending) return <SkeletonRows rows={3} />;
  if (templates.error) return <ErrorState error={templates.error} onRetry={() => templates.refetch()} />;
  if (templates.data.length === 0) return <p className="text-sm text-muted">{t("none")}</p>;
  return <TemplateForm orgId={orgId} leadId={leadId} templates={templates.data} onChanged={() => void templates.refetch()} onDone={onDone} />;
}

type FormProps = { orgId: string; leadId: string; templates: AgentTemplate[]; onChanged: () => void; onDone: () => void };

function TemplateForm({ orgId, leadId, templates, onChanged, onDone }: FormProps) {
  const t = useTranslations("inbox.template");
  const tu = useTranslations("ui");
  const toast = useToast();
  const send = useSendTemplate(orgId, leadId);
  const names = [...new Set(templates.map((x) => x.name))];
  const languagesOf = (n: string) => templates.filter((x) => x.name === n).map((x) => x.language);
  const [name, setName] = useState(names[0]!);
  const [language, setLanguage] = useState(languagesOf(names[0]!)[0]!);
  const [values, setValues] = useState<string[]>([]);
  // One key per message: trying the same message again can't send it twice.
  const [key, setKey] = useState(newIdempotencyKey);

  const detail = templates.find((x) => x.name === name && x.language === language) ?? templates.find((x) => x.name === name)!;
  const shown = Array.from({ length: detail.value_count }, (_, i) => values[i] ?? "");
  const blocked = unsupported(detail);
  const ready = !blocked && shown.every((v) => v.trim());
  const code = send.error ? toApiError(send.error).code : "";
  const languages = languagesOf(name);
  const locale = useLocale();
  /** Meta's code (en_US, ur) as a name in the page language, with the code. */
  const languageName = (code: string) => {
    try {
      const shown = new Intl.DisplayNames([locale], { type: "language" }).of(code.replace("_", "-"));
      return shown && shown !== code ? `${shown} (${code})` : code;
    } catch {
      return code;
    }
  };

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
          { name, language: detail.language, variables: shown.map((v) => v.trim()), key },
          {
            onSuccess: () => {
              toast({ tone: "success", title: t("queued"), description: t("queuedBody") });
              onDone();
            },
            onError: (err) => {
              if (PROBLEMS[toApiError(err).code] === "changed") onChanged();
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
      {languages.length > 1 && (
        <Field label={t("language")}>
          <Select
            value={detail.language}
            disabled={send.isPending}
            onValueChange={(l) => {
              setLanguage(l);
              setValues([]);
              changed();
            }}
            options={languages.map((l) => ({ value: l, label: languageName(l) }))}
          />
        </Field>
      )}

      {blocked ? (
        <Alert tone="warning" title={t("unsupported")} />
      ) : (
        <>
          {shown.map((v, i) => (
            <Field key={i} label={t("value", { n: i + 1 })}>
              <Input dir="auto" maxLength={VARIABLE_MAX} value={v} readOnly={send.isPending} onChange={(e) => setValue(i, e.target.value)} />
            </Field>
          ))}
          <div>
            <p className="text-sm font-medium text-default">
              {t("preview")}
              {languages.length === 1 && <span className="font-normal text-muted"> · {languageName(detail.language)}</span>}
            </p>
            <p className="mt-1.5 whitespace-pre-line break-words rounded-control bg-subtle px-3 py-2 text-sm text-default" dir="auto">
              {fillBody(detail, shown)}
            </p>
          </div>
        </>
      )}
      <p className="text-xs text-muted">{t("consent")}</p>
      <div aria-live="polite">
        {send.error && (
          <Alert tone="danger" title={t("failed")}>
            {PROBLEMS[code] ? t(`problems.${PROBLEMS[code]}`) : (ownMessage(send.error) ?? tu(`error.message.${toApiError(send.error).kind}`))}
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
