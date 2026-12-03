"use client";

/** Pieces shared by the settings screens (FE-ORG-002/003). */
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, type ReactNode } from "react";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { normalizeHex } from "@/lib/color";

/** Back to the Settings hub, page title and subtitle. */
export function SettingsHeader({ orgId, icon, title, subtitle }: { orgId: string; icon: ReactNode; title: string; subtitle: string }) {
  const t = useTranslations("settingsHub");
  return (
    <header>
      <Link
        href={`/w/${orgId}/settings`}
        className="mb-2 inline-flex items-center gap-1 text-sm text-muted hover:text-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      >
        <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
        {t("back")}
      </Link>
      <h1 className="flex items-center gap-2 text-2xl font-semibold text-default">
        <span aria-hidden className="text-muted [&>svg]:size-6">
          {icon}
        </span>
        {title}
      </h1>
      <p className="mt-1 text-sm text-muted">{subtitle}</p>
    </header>
  );
}

/**
 * Hex colour: the browser's colour picker beside a text box (the box is the labelled control; the picker
 * has its own name). The text may be typed freely; `#abc` is expanded on blur.
 */
export function ColorField({
  label,
  helper,
  error,
  value,
  onChange,
  pickerLabel,
}: {
  label: ReactNode;
  helper?: ReactNode;
  error?: ReactNode;
  value: string;
  onChange: (v: string) => void;
  pickerLabel: string;
}) {
  const hex = normalizeHex(value);
  return (
    <Field label={label} helper={helper} error={error} className="max-w-xs">
      <div className="flex items-center gap-2">
        <Input
          dir="ltr"
          autoComplete="off"
          spellCheck={false}
          maxLength={7}
          className="font-mono uppercase"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          onBlur={() => hex && hex !== value && onChange(hex)}
        />
        <input
          type="color"
          aria-label={pickerLabel}
          // eslint-disable-next-line design-system/no-raw-styles -- the native colour picker needs a hex value
          value={(hex ?? "#000000").toLowerCase()}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          className="h-9 w-12 shrink-0 cursor-pointer rounded-control border border-default bg-surface p-0.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        />
      </div>
    </Field>
  );
}

/** Ask before leaving the page with unsaved changes. */
export function useUnsavedWarning(dirty: boolean) {
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);
}

/** `t.rich` tag for LTR examples (phone numbers, hex colours) inside RTL sentences. */
export const ltr = (chunks: ReactNode) => (
  <bdi dir="ltr" className="whitespace-nowrap">
    {chunks}
  </bdi>
);

/** Page wrapper used by every settings screen. */
export function SettingsLayout({ children }: { children: ReactNode }) {
  return <div className="mx-auto max-w-4xl space-y-4 p-4 md:p-6">{children}</div>;
}
