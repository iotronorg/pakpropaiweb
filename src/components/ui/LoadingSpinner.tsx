"use client";

/**
 * Page-level loading ring (UX-APP-001): design-system colours, CSS spin that stops under reduced motion,
 * and a translated "Loading…" for screen readers. For content placeholders use `Skeleton`.
 */
import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";

const SIZE = { sm: "size-4", md: "size-8", lg: "size-12" } as const;

export function LoadingSpinner({ size = "md" }: { size?: keyof typeof SIZE }) {
  const t = useTranslations("common");
  return (
    <div className="flex items-center justify-center">
      <span
        aria-hidden
        data-size={size}
        className={cn(SIZE[size], "animate-spin rounded-full border-2 border-default border-t-brand-solid motion-reduce:animate-none")}
      />
      <span className="sr-only">{t("loading")}</span>
    </div>
  );
}
