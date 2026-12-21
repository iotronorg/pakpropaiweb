/**
 * EmptyState — icon, one sentence, one primary action; no illustrations.
 * FRONTEND_DESIGN_SYSTEM §6, §8 ("Say what this is and the next step").
 */
import { createElement, type ReactNode } from "react";
import { cn } from "@/lib/utils";

export function EmptyState({
  icon,
  title,
  description,
  action,
  headingLevel,
  className,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  /** Render the title as a heading: 1 when the state replaces a whole page's content (FE-QA-003). */
  headingLevel?: 1 | 2 | 3;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col items-center px-6 py-12 text-center", className)}>
      {icon && (
        <div aria-hidden className="mb-3 text-subtle [&_svg]:size-6">
          {icon}
        </div>
      )}
      {headingLevel ? (
        createElement(`h${headingLevel}`, { className: "text-base font-semibold text-default" }, title)
      ) : (
        <p className="text-base font-semibold text-default">{title}</p>
      )}
      {description && <p className="mt-1 max-w-[48ch] text-sm text-muted">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
