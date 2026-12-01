/**
 * EmptyState — icon, one sentence, one primary action; no illustrations.
 * FRONTEND_DESIGN_SYSTEM §6, §8 ("Say what this is and the next step").
 */
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function EmptyState({
  icon,
  title,
  description,
  action,
  className,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center px-6 py-12 text-center", className)}>
      {icon && (
        <div aria-hidden className="mb-3 text-subtle [&_svg]:size-6">
          {icon}
        </div>
      )}
      <p className="text-base font-semibold text-default">{title}</p>
      {description && <p className="mt-1 max-w-[48ch] text-sm text-muted">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
