"use client";

/**
 * Sheet (Drawer) — FRONTEND_DESIGN_SYSTEM §6. Detail views over lists
 * (appointment, task, member). Opens on the end side (left in RTL), 480 or
 * 640 px; full width below `md`. Built on Radix Dialog for focus management.
 */
import * as RD from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import { ReturnFocus } from "./Dialog";

export const Sheet = RD.Root;
export const SheetTrigger = RD.Trigger;
export const SheetClose = RD.Close;

export function SheetContent({
  title,
  description,
  width = "md",
  children,
  footer,
  className,
}: {
  title: string;
  description?: ReactNode;
  /** md 480 px · lg 640 px */
  width?: "md" | "lg";
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
}) {
  const tu = useTranslations("ui");
  return (
    <RD.Portal>
      <RD.Overlay className="fixed inset-0 z-50 bg-[rgba(18,22,27,0.35)] data-[state=open]:animate-ds-fade-in" />
      <RD.Content
        className={cn(
          "fixed inset-y-0 end-0 z-50 flex w-full flex-col border-s border-default bg-surface text-default shadow-e2 focus:outline-none",
          "data-[state=open]:animate-ds-slide-in-end rtl:data-[state=open]:animate-ds-slide-in-start",
          width === "lg" ? "md:max-w-[640px]" : "md:max-w-[480px]",
          className,
        )}
      >
        <ReturnFocus />
        <div className="flex h-14 shrink-0 items-center gap-3 border-b border-default px-5">
          <RD.Title className="min-w-0 flex-1 truncate text-base font-semibold">{title}</RD.Title>
          <RD.Close
            aria-label={tu("close")}
            className="-me-2 inline-flex size-8 items-center justify-center rounded-control text-muted hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            <X aria-hidden className="size-4" />
          </RD.Close>
        </div>
        {description ? (
          <RD.Description className="px-5 pt-3 text-sm text-muted">{description}</RD.Description>
        ) : (
          <RD.Description className="sr-only">{title}</RD.Description>
        )}
        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 text-sm">{children}</div>
        {footer && <div className="flex shrink-0 justify-end gap-2 border-t border-default px-5 py-3">{footer}</div>}
      </RD.Content>
    </RD.Portal>
  );
}
