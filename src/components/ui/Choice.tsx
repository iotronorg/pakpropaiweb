"use client";

/**
 * Checkbox, RadioGroup, Switch — FRONTEND_DESIGN_SYSTEM §6. Native inputs
 * (keyboard and form behaviour for free); 44 px touch target below md via
 * padding on the label row.
 */
import { forwardRef, useEffect, useId, useImperativeHandle, useRef, useState, type InputHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useFieldControl } from "./Field";

const row = "flex min-h-11 items-start gap-2.5 py-2.5 md:min-h-0 md:py-1.5 cursor-pointer has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60";
const box =
  "mt-0.5 size-4 shrink-0 cursor-pointer accent-brand-solid disabled:cursor-not-allowed " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

/** Label text and description. The control is named by `labelId` only, so the description isn't read as part of the name. */
function ChoiceText({ label, description, labelId, descriptionId }: { label: ReactNode; description?: ReactNode; labelId: string; descriptionId: string }) {
  return (
    <span className="min-w-0 text-sm leading-5 text-default">
      <span id={labelId}>{label}</span>
      {description && (
        <span id={descriptionId} className="block text-[13px] text-muted">
          {description}
        </span>
      )}
    </span>
  );
}

export type CheckboxProps = Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
  label: ReactNode;
  description?: ReactNode;
  indeterminate?: boolean;
  invalid?: boolean;
};

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  { label, description, indeterminate = false, invalid, className, id, required, "aria-describedby": describedBy, ...rest },
  ref,
) {
  const inner = useRef<HTMLInputElement>(null);
  useImperativeHandle(ref, () => inner.current as HTMLInputElement);
  useEffect(() => {
    if (inner.current) inner.current.indeterminate = indeterminate;
  }, [indeterminate]);
  const auto = useId();
  const base = (id ?? `cb${auto}`).replace(/:/g, "");
  const field = useFieldControl({ id, describedBy: description ? `${base}-desc` : describedBy, invalid, required });
  return (
    <label className={cn(row, className)}>
      <input ref={inner} type="checkbox" id={field.id} aria-labelledby={`${base}-label`} {...field.aria} {...rest} className={box} />
      <ChoiceText label={label} description={description} labelId={`${base}-label`} descriptionId={`${base}-desc`} />
    </label>
  );
});

export type RadioOption = { value: string; label: ReactNode; description?: ReactNode; disabled?: boolean };

export type RadioGroupProps = {
  name: string;
  options: RadioOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  onBlur?: () => void;
  orientation?: "vertical" | "horizontal";
  disabled?: boolean;
  className?: string;
};

/** Put inside `<Field group label=…>`: the fieldset legend names the group and its error/helper text is linked by aria-describedby. */
export function RadioGroup({ name, options, value, defaultValue, onValueChange, onBlur, orientation = "vertical", disabled, className }: RadioGroupProps) {
  const auto = useId();
  return (
    <div className={cn("flex", orientation === "vertical" ? "flex-col" : "flex-wrap gap-x-6", className)}>
      {options.map((opt) => {
        const base = `${name}-${opt.value}-${auto.replace(/:/g, "")}`;
        return (
          <label key={opt.value} className={row}>
            <input
              type="radio"
              name={name}
              value={opt.value}
              disabled={disabled || opt.disabled}
              aria-labelledby={`${base}-label`}
              aria-describedby={opt.description ? `${base}-desc` : undefined}
              {...(value !== undefined ? { checked: value === opt.value } : { defaultChecked: defaultValue === opt.value })}
              onChange={(e) => e.target.checked && onValueChange?.(opt.value)}
              onBlur={onBlur}
              className={box}
            />
            <ChoiceText label={opt.label} description={opt.description} labelId={`${base}-label`} descriptionId={`${base}-desc`} />
          </label>
        );
      })}
    </div>
  );
}

export type SwitchProps = {
  label: ReactNode;
  description?: ReactNode;
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean) => void;
  disabled?: boolean;
  id?: string;
  /** Submits "on" under this name when checked (native forms). */
  name?: string;
  className?: string;
};

/** Immediate on/off setting. Thumb uses margin-inline-start, so it mirrors in RTL. */
export function Switch({ label, description, checked, defaultChecked = false, onCheckedChange, disabled, id, name, className }: SwitchProps) {
  const [internal, setInternal] = useState(defaultChecked);
  const on = checked ?? internal;
  const auto = useId();
  const switchId = id ?? `sw${auto.replace(/:/g, "")}`;
  const descriptionId = `${switchId}-desc`;
  return (
    <div className={cn("flex min-h-11 items-start gap-3 py-2.5 md:min-h-0 md:py-1.5", className)}>
      <button
        type="button"
        role="switch"
        id={switchId}
        aria-checked={on}
        aria-labelledby={`${switchId}-label`}
        aria-describedby={description ? descriptionId : undefined}
        disabled={disabled}
        data-state={on ? "checked" : "unchecked"}
        onClick={() => {
          if (checked === undefined) setInternal(!on);
          onCheckedChange?.(!on);
        }}
        className={cn(
          "mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-150",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:opacity-60",
          on ? "bg-brand-solid" : "bg-[var(--ds-border-strong)]",
        )}
      >
        <span
          aria-hidden
          className={cn("block size-4 rounded-full bg-surface shadow-e1 transition-[margin] duration-150", on ? "ms-[18px]" : "ms-0.5")}
        />
      </button>
      <label htmlFor={switchId} className={cn("cursor-pointer", disabled && "cursor-not-allowed opacity-60")}>
        <ChoiceText label={label} description={description} labelId={`${switchId}-label`} descriptionId={descriptionId} />
      </label>
      {name && on && <input type="hidden" name={name} value="on" />}
    </div>
  );
}
