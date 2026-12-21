"use client";

/**
 * Field — label above, helper below, error replaces helper
 * (FRONTEND_DESIGN_SYSTEM §6 Input row). Provides id / aria-describedby /
 * invalid state to the control inside through context, so controls never
 * wire ARIA by hand:
 *
 *   <Field name="title" label="Title" error={errors.title?.message}>
 *     <Input {...register("title")} />
 *   </Field>
 *
 * `group` renders a fieldset + legend for radio groups and checkbox sets.
 * When `name` is given it becomes the control id, which FormErrorSummary links to.
 */
import { createContext, useContext, useId, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type FieldContextValue = {
  id?: string;
  describedBy?: string;
  invalid: boolean;
  required: boolean;
};

const FieldContext = createContext<FieldContextValue | null>(null);

export type FieldProps = {
  label: ReactNode;
  name?: string;
  id?: string;
  helper?: ReactNode;
  error?: ReactNode;
  required?: boolean;
  /** Visually hide the label (still announced). */
  hideLabel?: boolean;
  group?: boolean;
  className?: string;
  children: ReactNode;
};

export function Field({ label, name, id, helper, error, required = false, hideLabel = false, group = false, className, children }: FieldProps) {
  const auto = useId();
  const controlId = id ?? name ?? `f${auto.replace(/:/g, "")}`;
  const helpId = `${controlId}-help`;
  const errorId = `${controlId}-error`;
  const invalid = Boolean(error);
  const describedBy = invalid ? errorId : helper ? helpId : undefined;

  const labelText = (
    <>
      {label}
      {required && (
        <span aria-hidden className="ms-0.5 text-danger-fg">
          *
        </span>
      )}
    </>
  );
  const labelClass = cn("mb-1.5 block text-sm font-medium text-default", hideLabel && "sr-only");
  const message = invalid ? (
    <p id={errorId} className="mt-1.5 text-[13px] text-danger-fg">
      {error}
    </p>
  ) : helper ? (
    <p id={helpId} className="mt-1.5 text-[13px] text-muted">
      {helper}
    </p>
  ) : null;

  if (group) {
    return (
      // aria-required isn't allowed on a fieldset (axe aria-allowed-attr); the legend carries the marker.
      <fieldset className={cn("min-w-0", className)} aria-describedby={describedBy}>
        <legend className={labelClass}>{labelText}</legend>
        <FieldContext.Provider value={{ invalid, required }}>{children}</FieldContext.Provider>
        {message}
      </fieldset>
    );
  }

  return (
    <div className={cn("min-w-0", className)}>
      <label htmlFor={controlId} className={labelClass}>
        {labelText}
      </label>
      <FieldContext.Provider value={{ id: controlId, describedBy, invalid, required }}>{children}</FieldContext.Provider>
      {message}
    </div>
  );
}

/** Merge a control's own props with the surrounding Field's wiring. */
export function useFieldControl(own: { id?: string; describedBy?: string; invalid?: boolean; required?: boolean }) {
  const ctx = useContext(FieldContext);
  const invalid = own.invalid ?? ctx?.invalid ?? false;
  const describedBy = [ctx?.describedBy, own.describedBy].filter(Boolean).join(" ") || undefined;
  return {
    id: own.id ?? ctx?.id,
    invalid,
    required: own.required ?? ctx?.required ?? false,
    aria: {
      "aria-describedby": describedBy,
      "aria-invalid": invalid || undefined,
      "aria-required": (own.required ?? ctx?.required) || undefined,
    },
  };
}
