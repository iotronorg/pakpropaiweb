"use client";

/**
 * Tooltip — never holds essential information (FRONTEND_DESIGN_SYSTEM §6).
 * Mount one `TooltipProvider` near the app root (or per test).
 *
 *   <Tooltip content="Archive listing"><IconButton aria-label="Archive">…</IconButton></Tooltip>
 */
import * as RT from "@radix-ui/react-tooltip";
import type { ReactNode } from "react";

export const TooltipProvider = RT.Provider;

export function Tooltip({
  content,
  side = "top",
  children,
}: {
  content: ReactNode;
  side?: "top" | "bottom" | "left" | "right";
  children: ReactNode;
}) {
  return (
    <RT.Root delayDuration={300}>
      <RT.Trigger asChild>{children}</RT.Trigger>
      <RT.Portal>
        <RT.Content
          side={side}
          sideOffset={6}
          className="z-50 max-w-[260px] rounded-control bg-inverse px-2 py-1 text-xs text-inverse shadow-e2 data-[state=delayed-open]:animate-ds-fade-in"
        >
          {content}
          <RT.Arrow className="fill-[var(--ds-bg-inverse)]" />
        </RT.Content>
      </RT.Portal>
    </RT.Root>
  );
}
