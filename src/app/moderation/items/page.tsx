import { Suspense } from "react";
import { ItemsPage } from "@/features/moderation";

/** SCR-MOD-002 Items; SCR-MOD-004 Appeals with `?reason=appeal`. Filters live in the search params. */
export default function ModerationItems() {
  return (
    <Suspense>
      <ItemsPage />
    </Suspense>
  );
}
