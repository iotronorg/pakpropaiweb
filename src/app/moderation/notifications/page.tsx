import { Suspense } from "react";
import { ModerationNotificationsPage } from "@/features/moderation";

/** A moderator's notifications (UX-AUD-071). Suspense: the tab lives in the URL (useSearchParams). */
export default function Page() {
  return (
    <Suspense>
      <ModerationNotificationsPage />
    </Suspense>
  );
}
