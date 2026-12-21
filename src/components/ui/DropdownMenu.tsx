"use client";

/**
 * DropdownMenu — Radix menu with keyboard navigation and typeahead.
 * FRONTEND_DESIGN_SYSTEM §6. Items with `destructive` use danger text; the
 * destructive action itself still goes through ConfirmDialog.
 */
import * as RM from "@radix-ui/react-dropdown-menu";
import type { ComponentPropsWithoutRef, ReactNode } from "react";
import { cn } from "@/lib/utils";

export const DropdownMenu = RM.Root;
export const DropdownMenuTrigger = RM.Trigger;
export const DropdownMenuGroup = RM.Group;

export function DropdownMenuContent({
  children,
  align = "end",
  className,
  ...rest
}: ComponentPropsWithoutRef<typeof RM.Content>) {
  return (
    <RM.Portal>
      <RM.Content
        align={align}
        sideOffset={4}
        className={cn(
          "z-50 min-w-[180px] overflow-hidden rounded-card border border-default bg-surface p-1 text-sm text-default shadow-e2",
          "data-[state=open]:animate-ds-fade-in",
          className,
        )}
        {...rest}
      >
        {children}
      </RM.Content>
    </RM.Portal>
  );
}

export function DropdownMenuItem({
  icon,
  destructive = false,
  className,
  children,
  ...rest
}: ComponentPropsWithoutRef<typeof RM.Item> & { icon?: ReactNode; destructive?: boolean }) {
  return (
    <RM.Item
      className={cn(
        "flex cursor-default select-none items-center gap-2 rounded-control px-2 py-1.5 outline-none",
        "data-[highlighted]:bg-subtle data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
        "[&_svg]:size-4 [&_svg]:shrink-0",
        destructive ? "text-danger-fg" : "text-default",
        className,
      )}
      {...rest}
    >
      {icon && <span aria-hidden className={destructive ? "text-danger-fg" : "text-muted"}>{icon}</span>}
      {children}
    </RM.Item>
  );
}

export function DropdownMenuLabel({ children }: { children: ReactNode }) {
  return <RM.Label className="px-2 py-1.5 text-xs font-medium text-subtle">{children}</RM.Label>;
}

export function DropdownMenuSeparator() {
  return <RM.Separator className="my-1 h-px bg-[var(--ds-border-default)]" />;
}
