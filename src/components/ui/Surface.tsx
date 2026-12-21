/**
 * IconButton, Card, Alert — FRONTEND_DESIGN_SYSTEM §6.
 */
import { AlertTriangle, CheckCircle2, Info, XCircle } from "lucide-react";
import { forwardRef, type ButtonHTMLAttributes, type HTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/utils";

/* ── IconButton ─────────────────────────────────────────────────────────── */

export type IconButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  /** Required: icon-only buttons need an accessible name (pair with a Tooltip). */
  "aria-label": string;
  variant?: "ghost" | "outline";
  size?: "sm" | "md" | "lg";
};

const iconSizes = { sm: "size-8", md: "size-9", lg: "size-11" } as const;

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { variant = "ghost", size = "md", className, type = "button", children, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-control text-muted transition-colors duration-150",
        "hover:bg-subtle hover:text-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
        "disabled:cursor-not-allowed disabled:opacity-50 [&_svg]:size-4",
        variant === "outline" && "border border-default bg-surface",
        iconSizes[size],
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
});

/* ── Card ───────────────────────────────────────────────────────────────── */

export function Card({
  interactive = false,
  className,
  ...rest
}: HTMLAttributes<HTMLDivElement> & { interactive?: boolean }) {
  return (
    <div
      className={cn(
        "rounded-card border border-default bg-surface",
        interactive && "transition-colors duration-150 hover:border-strong hover:bg-subtle",
        className,
      )}
      {...rest}
    />
  );
}

export function CardHeader({ title, description, actions, level = 3 }: { title: string; description?: string; actions?: ReactNode; level?: 2 | 3 }) {
  const Heading = level === 2 ? "h2" : "h3";
  return (
    <div className="flex items-start gap-3 border-b border-default px-4 py-3">
      <div className="min-w-0 flex-1">
        <Heading className="text-base font-semibold text-default">{title}</Heading>
        {description && <p className="mt-0.5 text-sm text-muted">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
    </div>
  );
}

/* ── Alert (inline, page-level conditions) ──────────────────────────────── */

export type AlertTone = "info" | "success" | "warning" | "danger";

const alertTone: Record<AlertTone, { box: string; icon: typeof Info }> = {
  info: { box: "bg-info-subtle border-info-border text-info-fg", icon: Info },
  success: { box: "bg-success-subtle border-success-border text-success-fg", icon: CheckCircle2 },
  warning: { box: "bg-warning-subtle border-warning-border text-warning-fg", icon: AlertTriangle },
  danger: { box: "bg-danger-subtle border-danger-border text-danger-fg", icon: XCircle },
};

export function Alert({
  tone = "info",
  title,
  children,
  action,
  className,
}: {
  tone?: AlertTone;
  title: string;
  children?: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  const t = alertTone[tone];
  const Icon = t.icon;
  return (
    <div
      role={tone === "danger" || tone === "warning" ? "alert" : "status"}
      className={cn("flex items-start gap-3 rounded-card border px-4 py-3 text-sm", t.box, className)}
    >
      <Icon aria-hidden className="mt-0.5 size-4 shrink-0" />
      {/* Action sits beside the text from sm up; below it on narrow screens. */}
      <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-start sm:gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-medium">{title}</p>
          {children && <div className="mt-0.5 text-default">{children}</div>}
        </div>
        {action && <div className="shrink-0">{action}</div>}
      </div>
    </div>
  );
}
