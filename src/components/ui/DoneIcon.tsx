"use client";

/**
 * The Button's icon slot: the spinner while loading, then the save check (UX-AUD-009) while `justDone`
 * (timed by the caller, for a form rebuilt after its save) or for {@link DONE_MS} each time `done` turns
 * true, else the button's own icon. One component for all three, so it stays mounted through the save and
 * sees `done` change. A client component of its own so `Button.tsx` (and `buttonClasses`, which server
 * pages use) stays free of state.
 */
import type { ReactNode } from "react";
import { Check, Loader2 } from "lucide-react";
import { DONE_MS, useJustDone } from "@/lib/motion";

export { DONE_MS };

export function DoneIcon({ loading, done, justDone, icon }: { loading: boolean; done: boolean; justDone?: boolean; icon?: ReactNode }) {
  const own = useJustDone(done);
  if (loading) return <Loader2 aria-hidden className="size-4 animate-spin" />;
  return (justDone ?? own) ? <Check aria-hidden data-done="" className="size-4 animate-ds-check-in" /> : <>{icon}</>;
}
