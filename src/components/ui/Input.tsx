"use client";

/**
 * Input / Textarea — FRONTEND_DESIGN_SYSTEM §6. Sizes md 36 / lg 44.
 * States: hover, focus (2 px ring on the box), invalid (danger border),
 * disabled, read-only. Optional start/end adornments (currency, unit, icon).
 * Inside a <Field> the id and ARIA wiring come from context.
 */
import { forwardRef, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes } from "react";
import { cn } from "@/lib/utils";
import { useFieldControl } from "./Field";

export const controlBox =
  "flex w-full items-center rounded-control border bg-surface text-sm text-default transition-colors duration-150 " +
  "hover:border-strong focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus " +
  "has-[:disabled]:cursor-not-allowed has-[:disabled]:bg-muted has-[:disabled]:opacity-70 has-[input:read-only]:bg-subtle";

export const invalidBorder = "border-[var(--ds-danger-solid)] hover:border-[var(--ds-danger-solid)]";

export type InputProps = Omit<InputHTMLAttributes<HTMLInputElement>, "size"> & {
  size?: "md" | "lg";
  invalid?: boolean;
  startAdornment?: ReactNode;
  endAdornment?: ReactNode;
  /** Classes for the inner <input>; `className` styles the box. */
  inputClassName?: string;
};

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { size = "md", invalid, startAdornment, endAdornment, className, inputClassName, id, required, "aria-describedby": describedBy, ...rest },
  ref,
) {
  const field = useFieldControl({ id, describedBy, invalid, required });
  return (
    <div className={cn(controlBox, field.invalid ? invalidBorder : "border-default", size === "lg" ? "h-11" : "h-9", className)}>
      {startAdornment && <span className="flex shrink-0 items-center ps-3 text-muted">{startAdornment}</span>}
      <input
        ref={ref}
        id={field.id}
        {...field.aria}
        {...rest}
        className={cn(
          "h-full min-w-0 flex-1 bg-transparent px-3 outline-none placeholder:text-subtle disabled:cursor-not-allowed",
          inputClassName,
        )}
      />
      {endAdornment && <span className="flex shrink-0 items-center pe-3 text-muted">{endAdornment}</span>}
    </div>
  );
});

export type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & { invalid?: boolean };

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(function Textarea(
  { invalid, className, id, required, rows = 4, "aria-describedby": describedBy, ...rest },
  ref,
) {
  const field = useFieldControl({ id, describedBy, invalid, required });
  return (
    <textarea
      ref={ref}
      id={field.id}
      rows={rows}
      {...field.aria}
      {...rest}
      className={cn(
        "block w-full resize-y rounded-control border bg-surface px-3 py-2 text-sm text-default placeholder:text-subtle",
        "transition-colors duration-150 hover:border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
        "disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-70 read-only:bg-subtle",
        field.invalid ? invalidBorder : "border-default",
        className,
      )}
    />
  );
});
