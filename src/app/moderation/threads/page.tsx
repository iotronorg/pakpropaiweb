import { Suspense } from "react";
import { ThreadsPage } from "@/features/moderation";

/** SCR-MOD-006 Thread reports (global moderators). Filters live in the search params. */
export default function Page() {
  return (
    <Suspense>
      <ThreadsPage />
    </Suspense>
  );
}
