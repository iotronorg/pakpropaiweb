import type { ReactNode } from "react";
import { Suspense } from "react";
import { ModerationShell } from "@/features/moderation";

/** WS-MOD: listing moderation for global and market moderators (FE-MOD-001, guard FE-FOUND-022). */
export default function ModerationLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense>
      <ModerationShell>{children}</ModerationShell>
    </Suspense>
  );
}
