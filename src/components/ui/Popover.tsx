"use client";

/**
 * Popover — Radix popover for non-modal panels anchored to a trigger
 * (filters, pickers). FRONTEND_DESIGN_SYSTEM §6: keyboard navigable, Esc
 * closes and focus returns to the trigger. Use Tooltip for hints and
 * DropdownMenu for action lists.
 *
 *   <Popover><PopoverTrigger asChild><Button>Filters</Button></PopoverTrigger>
 *     <PopoverContent aria-label="Filters">…</PopoverContent></Popover>
 */
import * as RP from "@radix-ui/react-popover";
import type { ComponentPropsWithoutRef } from "react";
import { cn } from "@/lib/utils";

export const Popover = RP.Root;
export const PopoverTrigger = RP.Trigger;
export const PopoverAnchor = RP.Anchor;
export const PopoverClose = RP.Close;

export function PopoverContent({
  align = "start",
  sideOffset = 4,
  className,
  children,
  ...rest
}: ComponentPropsWithoutRef<typeof RP.Content>) {
  return (
    <RP.Portal>
      <RP.Content
        align={align}
        sideOffset={sideOffset}
        collisionPadding={8}
        className={cn(
          "z-50 w-72 max-w-[calc(100vw-16px)] rounded-card border border-default bg-surface p-3 text-sm text-default shadow-e2 outline-none",
          "data-[state=open]:animate-ds-fade-in",
          className,
        )}
        {...rest}
      >
        {children}
      </RP.Content>
    </RP.Portal>
  );
}
