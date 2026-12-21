import { Suspense } from "react";
import { DuplicatesPage } from "@/features/moderation";

/** SCR-MOD-005 Duplicate clusters (global moderators). Filters live in the search params. */
export default function Page() {
  return (
    <Suspense>
      <DuplicatesPage />
    </Suspense>
  );
}
