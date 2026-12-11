"use client";

/**
 * Languages an agent speaks: pick one from the list to add it; each can be removed. Values are ISO 639 codes;
 * a name the list doesn't know (typed before there were codes) shows as it is and can only be removed.
 */
import { X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useRef } from "react";
import type { AppLocale } from "@/lib/format";
import { LANGUAGE_CODES, languageName } from "@/lib/format/language";
import { Field } from "./Field";
import { Select } from "./Select";

export function LanguageList({
  label,
  help,
  values,
  onChange,
  max,
  error,
  disabled = false,
}: {
  label: string;
  help?: string;
  values: string[];
  onChange: (v: string[]) => void;
  max: number;
  error?: string;
  disabled?: boolean;
}) {
  const t = useTranslations("ui.languages");
  const locale = useLocale() as AppLocale;
  const picker = useRef<HTMLButtonElement>(null);
  const full = values.length >= max;
  const options = LANGUAGE_CODES.filter((c) => !values.includes(c))
    .map((c) => ({ value: c, label: languageName(c, locale) }))
    .sort((a, b) => a.label.localeCompare(b.label, locale));
  return (
    <div className="space-y-2">
      <Field label={label} helper={full ? t("full", { max }) : help} error={error} className="max-w-xs">
        {/* Controlled and always empty: picking adds to the list below. */}
        <Select ref={picker} value="" placeholder={t("add")} disabled={disabled || full} options={options} onValueChange={(v) => v && onChange([...values, v])} />
      </Field>
      {values.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label={label}>
          {values.map((v) => {
            const name = languageName(v, locale);
            return (
              <li key={v} className="inline-flex max-w-full items-center rounded-control border border-default bg-surface ps-2 text-sm text-default">
                <bdi className="truncate">{name}</bdi>
                <button
                  type="button"
                  disabled={disabled}
                  aria-label={t("remove", { name })}
                  onClick={() => {
                    onChange(values.filter((x) => x !== v));
                    // After the render: at the maximum the picker is disabled until this one is gone.
                    setTimeout(() => picker.current?.focus(), 0);
                  }}
                  className="inline-flex size-8 shrink-0 items-center justify-center text-muted hover:text-default focus-visible:outline-2 focus-visible:outline-focus"
                >
                  <X aria-hidden className="size-4" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
