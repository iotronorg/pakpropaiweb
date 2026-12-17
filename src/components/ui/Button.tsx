/**
 * Button — FRONTEND_DESIGN_SYSTEM §6.
 * Variants: primary, secondary (outline), ghost, danger, link · sizes sm 32 / md 36 / lg 44.
 * Loading replaces the leading icon with a spinner and keeps the width; the
 * button is disabled and announces busy state. `done` (e.g. a save mutation's `isSuccess`) shows a
 * check in the icon's place for a moment each time it turns true (UX-AUD-009); the toast or
 * status text stays what announces the result.
 */
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { DoneIcon } from "./DoneIcon";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "link";
export type ButtonSize = "sm" | "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-control font-medium " +
  "transition-colors duration-150 ease-out select-none " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus " +
  "disabled:cursor-not-allowed disabled:opacity-60";

const variants: Record<ButtonVariant, string> = {
  primary: "bg-brand-solid text-on-brand hover:bg-brand-solid-hover",
  secondary: "border border-default bg-surface text-default hover:bg-subtle hover:border-strong",
  ghost: "bg-transparent text-default hover:bg-subtle",
  danger: "bg-danger-solid text-on-brand hover:bg-danger-fg",
  link: "h-auto px-0 bg-transparent text-sm text-brand-fg underline-offset-4 hover:underline",
};

const sizes: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-[13px]",
  md: "h-9 px-4 text-sm",
  lg: "h-11 px-5 text-base",
};

/** Button look for a link (`<Link className={buttonClasses("secondary")}>`): navigation stays a link. */
export function buttonClasses(variant: ButtonVariant = "primary", size: ButtonSize = "md", className?: string): string {
  return cn(base, variants[variant], variant !== "link" && sizes[size], className);
}

export type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  /** Shows a check for a moment when it turns true (a save that worked). */
  done?: boolean;
  /** Shows the check while true: `useJustDone(save.isSuccess)` from a parent, for a form rebuilt after its save. */
  justDone?: boolean;
  /** Leading icon (16–20 px lucide icon). */
  icon?: ReactNode;
};

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", loading = false, done = false, justDone, icon, className, children, disabled, type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(base, variants[variant], variant !== "link" && sizes[size], className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      <DoneIcon loading={loading} done={done} justDone={justDone} icon={icon} />
      {children}
    </button>
  );
});
