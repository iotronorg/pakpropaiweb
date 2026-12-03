"use client";

/**
 * Select — Radix Select for short option lists (FRONTEND_DESIGN_SYSTEM §6).
 * Long or searchable lists (locations, agents, leads) use a Combobox (later task).
 */
import * as RS from "@radix-ui/react-select";
import { Check, ChevronDown } from "lucide-react";
import { forwardRef } from "react";
import { cn } from "@/lib/utils";
import { useFieldControl } from "./Field";
import { useTranslations } from "next-intl";

export type SelectOption = { value: string; label: string; disabled?: boolean };

export type SelectProps = {
  options: SelectOption[];
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  disabled?: boolean;
  invalid?: boolean;
  name?: string;
  id?: string;
  size?: "md" | "lg";
  className?: string;
  "aria-label"?: string;
  "aria-describedby"?: string;
};

export const Select = forwardRef<HTMLButtonElement, SelectProps>(function Select(
  { options, value, defaultValue, onValueChange, placeholder, disabled, invalid, name, id, size = "md", className, "aria-describedby": describedBy, ...aria },
  ref,
) {
  const tu = useTranslations("ui");
  const field = useFieldControl({ id, describedBy, invalid });
  return (
    <RS.Root value={value} defaultValue={defaultValue} onValueChange={onValueChange} disabled={disabled} name={name}>
      <RS.Trigger
        ref={ref}
        id={field.id}
        {...field.aria}
        {...aria}
        className={cn(
          "inline-flex w-full items-center justify-between gap-2 rounded-control border bg-surface px-3 text-start text-sm text-default",
          "hover:border-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
          "disabled:cursor-not-allowed disabled:bg-muted disabled:opacity-70 data-[placeholder]:text-subtle",
          field.invalid ? "border-[var(--ds-danger-solid)]" : "border-default",
          size === "lg" ? "h-11" : "h-9",
          className,
        )}
      >
        <RS.Value placeholder={placeholder ?? tu("select")} />
        <RS.Icon>
          <ChevronDown aria-hidden className="size-4 text-muted" />
        </RS.Icon>
      </RS.Trigger>
      <RS.Portal>
        <RS.Content
          position="popper"
          sideOffset={4}
          className="z-50 max-h-[min(320px,var(--radix-select-content-available-height))] min-w-[var(--radix-select-trigger-width)] overflow-hidden rounded-card border border-default bg-surface shadow-e2 data-[state=open]:animate-ds-fade-in"
        >
          <RS.Viewport className="p-1">
            {options.map((o) => (
              <RS.Item
                key={o.value}
                value={o.value}
                disabled={o.disabled}
                className="relative flex cursor-default select-none items-center rounded-control py-1.5 pe-8 ps-2 text-sm text-default outline-none data-[highlighted]:bg-subtle data-[disabled]:opacity-50"
              >
                <RS.ItemText>{o.label}</RS.ItemText>
                <RS.ItemIndicator className="absolute end-2 inline-flex">
                  <Check aria-hidden className="size-4 text-brand-fg" />
                </RS.ItemIndicator>
              </RS.Item>
            ))}
          </RS.Viewport>
        </RS.Content>
      </RS.Portal>
    </RS.Root>
  );
});
