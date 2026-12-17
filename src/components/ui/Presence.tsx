"use client";

/**
 * PresentRows — renders a list's rows with their presence (UX-AUD-009): a few rows added fade in with a
 * brief highlight, a few removed fade out where they were; a new page or filter renders as is.
 * The child puts `presenceClass(presence)` on its row element and hides an `exit` row from assistive
 * technology (`aria-hidden`). See `@/lib/motion`.
 */
import { Fragment, type ReactNode } from "react";
import { useListPresence, type Presence } from "@/lib/motion";

export function PresentRows<T>({
  items,
  getKey,
  children,
}: {
  items: readonly T[];
  getKey: (item: T) => string;
  children: (item: T, presence: Presence) => ReactNode;
}) {
  const present = useListPresence(items, getKey);
  return (
    <>
      {present.map((p) => (
        <Fragment key={p.key}>{children(p.item, p.presence)}</Fragment>
      ))}
    </>
  );
}
