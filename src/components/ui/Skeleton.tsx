/**
 * Skeleton — FRONTEND_DESIGN_SYSTEM §6. Size it to the final layout to avoid shift.
 * Hidden from assistive technology; wrap a loading region with `aria-busy`.
 */
import { cn } from "@/lib/utils";

export function Skeleton({ className }: { className?: string }) {
  return <div aria-hidden className={cn("animate-pulse rounded-control bg-muted motion-reduce:animate-none", className)} />;
}

/** Placeholder rows for a table or list while the first page loads. */
export function SkeletonRows({ rows = 5, className }: { rows?: number; className?: string }) {
  return (
    <div aria-hidden className={cn("divide-y divide-default", className)}>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-4 px-4 py-3">
          <Skeleton className="h-4 w-1/3" />
          <Skeleton className="h-4 w-1/5" />
          <Skeleton className="ms-auto h-4 w-16" />
        </div>
      ))}
    </div>
  );
}
