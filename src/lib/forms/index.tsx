"use client";

/**
 * Form wiring — FRONTEND_DESIGN_SYSTEM §8 "Form validation":
 * validate on blur, re-validate on change after the first error, server
 * errors mapped from `error_info.fields`, summary at top for > 3 errors with
 * links to fields.
 */
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, type FieldErrors, type FieldValues, type Path, type UseFormProps, type UseFormReturn } from "react-hook-form";
import type { z } from "zod";
import { Alert } from "@/components/ui/Surface";
import { applyFieldErrors } from "@/lib/api/errors";
import { useTranslations } from "next-intl";

/** `useForm` with the Zod resolver and the standard validation timing. */
export function useZodForm<TSchema extends z.ZodType<FieldValues, FieldValues>>(
  schema: TSchema,
  options: Omit<UseFormProps<z.input<TSchema>, unknown, z.output<TSchema>>, "resolver"> = {},
) {
  return useForm<z.input<TSchema>, unknown, z.output<TSchema>>({
    resolver: zodResolver(schema),
    mode: "onTouched",
    reValidateMode: "onChange",
    ...options,
  });
}

export const SERVER_ERROR_KEY = "root.server" as const;

/**
 * Apply an API failure to a form: field errors go to their fields (and the
 * first one gets focus); anything else becomes a form-level error read by
 * <FormErrorSummary>, in the words of `say` (`useErrorMessage()`). Returns the form-level messages.
 */
export function applyServerErrors<T extends FieldValues>(
  form: Pick<UseFormReturn<T>, "setError" | "setFocus">,
  error: unknown,
  knownFields: readonly Path<T>[],
  say: (error: unknown) => string,
): string[] {
  const set: Path<T>[] = [];
  const unmatched = applyFieldErrors<Path<T>>(
    error,
    (name, value) => {
      set.push(name);
      form.setError(name, value);
    },
    knownFields,
    say,
  );
  if (unmatched.length) form.setError(SERVER_ERROR_KEY, { type: "server", message: unmatched.join(" ") });
  if (set.length) form.setFocus(set[0]);
  return unmatched;
}

type ErrorEntry = { name: string; message: string };

function collectErrors(errors: FieldErrors, prefix = ""): ErrorEntry[] {
  const out: ErrorEntry[] = [];
  for (const [key, err] of Object.entries(errors)) {
    if (!err || key === "root") continue;
    const name = prefix ? `${prefix}.${key}` : key;
    if (typeof err.message === "string" && err.message) out.push({ name, message: err.message });
    else if (typeof err === "object") out.push(...collectErrors(err as FieldErrors, name));
  }
  return out;
}

/**
 * Top-of-form summary: always shows a server (non-field) error; lists field
 * errors with links when there are more than `threshold` (default 3).
 * Links target the Field id, which defaults to the field name.
 */
export function FormErrorSummary({
  errors,
  labels = {},
  threshold = 3,
  title,
  idFor = (name: string) => name,
}: {
  errors: FieldErrors;
  labels?: Record<string, string>;
  threshold?: number;
  title?: string;
  idFor?: (name: string) => string;
}) {
  const tu = useTranslations("ui");
  const server = (errors.root as Record<string, { message?: string }> | undefined)?.server?.message;
  const fieldErrors = collectErrors(errors);
  const showList = fieldErrors.length > threshold;
  if (!server && !showList) return null;
  return (
    <Alert tone="danger" title={showList ? `${title ?? tu("fixErrors")} (${fieldErrors.length})` : (server ?? "")}>
      {showList && server && <p className="mb-1">{server}</p>}
      {showList && (
        <ul className="list-disc space-y-0.5 ps-5">
          {fieldErrors.map((e) => (
            <li key={e.name}>
              <a
                href={`#${idFor(e.name)}`}
                className="underline underline-offset-2"
                onClick={(ev) => {
                  const el = document.getElementById(idFor(e.name));
                  if (el) {
                    ev.preventDefault();
                    el.focus();
                  }
                }}
              >
                {labels[e.name] ?? e.name}
              </a>
              : {e.message}
            </li>
          ))}
        </ul>
      )}
    </Alert>
  );
}
