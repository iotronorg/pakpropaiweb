/**
 * Stepper — progress through a multi-step flow (listing wizard, onboarding).
 * FRONTEND_DESIGN_SYSTEM §6: horizontal from `md`, vertical below (or force
 * one with `orientation`). States: complete, current, upcoming, error. The
 * current step has aria-current="step"; each state is spoken, not only coloured.
 */
import { AlertCircle, Check } from "lucide-react";
import { cn } from "@/lib/utils";

export type StepState = "complete" | "current" | "upcoming" | "error";
export type Step = { id: string; label: string; description?: string; state?: StepState };

const stateText: Record<StepState, string> = { complete: "completed", current: "current step", upcoming: "not started", error: "has errors" };

export function Stepper({
  steps,
  current,
  orientation = "responsive",
  label = "Progress",
  className,
}: {
  steps: Step[];
  /** Index of the current step; states before it default to complete, after to upcoming. */
  current: number;
  orientation?: "responsive" | "horizontal" | "vertical";
  label?: string;
  className?: string;
}) {
  const horizontal = orientation === "horizontal" ? "flex-row" : orientation === "vertical" ? "flex-col" : "flex-col md:flex-row";
  return (
    <nav aria-label={label} className={className}>
      <ol className={cn("flex gap-3", horizontal, orientation !== "vertical" && "md:items-center")}>
        {steps.map((step, i) => {
          const state: StepState = step.state ?? (i < current ? "complete" : i === current ? "current" : "upcoming");
          return (
            <li key={step.id} aria-current={state === "current" ? "step" : undefined} className="flex flex-1 items-start gap-3 md:items-center">
              <span
                aria-hidden
                className={cn(
                  "flex size-7 shrink-0 items-center justify-center rounded-full border text-xs font-semibold tabular-nums",
                  state === "complete" && "border-transparent bg-brand-solid text-on-brand",
                  state === "current" && "border-[var(--ds-brand-solid)] bg-surface text-brand-fg",
                  state === "upcoming" && "border-default bg-surface text-muted",
                  state === "error" && "border-transparent bg-danger-solid text-white",
                )}
              >
                {state === "complete" ? <Check className="size-4" /> : state === "error" ? <AlertCircle className="size-4" /> : i + 1}
              </span>
              <span className="min-w-0">
                <span className={cn("block text-sm", state === "current" ? "font-semibold text-default" : state === "error" ? "font-medium text-danger-fg" : "text-muted")}>
                  {step.label}
                  <span className="sr-only">{`, step ${i + 1} of ${steps.length}, ${stateText[state]}`}</span>
                </span>
                {step.description && <span className="block text-xs text-subtle">{step.description}</span>}
              </span>
              {i < steps.length - 1 && orientation !== "vertical" && (
                <span aria-hidden className="hidden h-px flex-1 bg-[var(--ds-border-default)] md:block" />
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
