"use client";

/**
 * Tabs — line (page level) or segmented (in-card). FRONTEND_DESIGN_SYSTEM §6.
 * Page-level tabs sync with `?tab=` via `useTabParam` (FRONTEND_ARCHITECTURE §4.3).
 */
import * as RT from "@radix-ui/react-tabs";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, type ComponentPropsWithoutRef, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { keepFocusInStrip } from "@/lib/scroll";

export const Tabs = RT.Root;
export const TabsContent = (props: ComponentPropsWithoutRef<typeof RT.Content>) => (
  <RT.Content {...props} className={cn("focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus", props.className)} />
);

export function TabsList({
  variant = "line",
  className,
  children,
  ...rest
}: ComponentPropsWithoutRef<typeof RT.List> & { variant?: "line" | "segmented" }) {
  return (
    <RT.List
      data-variant={variant}
      onFocus={keepFocusInStrip}
      className={cn(
        "group flex",
        variant === "line"
          ? // overflow-y-hidden: the triggers' 1 px underline overhang (-mb-px) made the strip scroll vertically, and
            // WebKit drew a scrollbar beside the last tab (UX-AUD-090). The overhang was already clipped.
            "gap-4 overflow-x-auto overflow-y-hidden border-b border-default"
          : "inline-flex gap-1 rounded-control bg-muted p-1",
        className,
      )}
      {...rest}
    >
      {children}
    </RT.List>
  );
}

export function TabsTrigger({
  className,
  children,
  count,
  ...rest
}: ComponentPropsWithoutRef<typeof RT.Trigger> & { count?: number; children: ReactNode }) {
  return (
    <RT.Trigger
      className={cn(
        "inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-sm font-medium text-muted transition-colors duration-150",
        "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:opacity-50",
        // line
        "group-data-[variant=line]:-mb-px group-data-[variant=line]:border-b-2 group-data-[variant=line]:border-transparent group-data-[variant=line]:py-2.5",
        "group-data-[variant=line]:hover:text-default group-data-[variant=line]:data-[state=active]:border-[var(--ds-brand-solid)] group-data-[variant=line]:data-[state=active]:text-default",
        // segmented
        "group-data-[variant=segmented]:rounded-[4px] group-data-[variant=segmented]:px-3 group-data-[variant=segmented]:py-1",
        "group-data-[variant=segmented]:data-[state=active]:bg-surface group-data-[variant=segmented]:data-[state=active]:text-default group-data-[variant=segmented]:data-[state=active]:shadow-e1",
        className,
      )}
      {...rest}
    >
      {children}
      {count != null && (
        <span className="rounded-full bg-muted px-1.5 text-xs tabular-nums text-muted">{count}</span>
      )}
    </RT.Trigger>
  );
}

/** `?tab=` state for page-level tabs; unknown values fall back to the first tab. */
export function useTabParam<T extends string>(tabs: readonly T[], param = "tab"): [T, (next: string) => void] {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const raw = search.get(param);
  const value = (tabs as readonly string[]).includes(raw ?? "") ? (raw as T) : tabs[0]!;
  const setValue = useCallback(
    (next: string) => {
      const params = new URLSearchParams(search.toString());
      if (next === tabs[0]) params.delete(param);
      else params.set(param, next);
      const qs = params.toString();
      router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
    },
    [router, pathname, search, tabs, param],
  );
  return [value, setValue];
}
