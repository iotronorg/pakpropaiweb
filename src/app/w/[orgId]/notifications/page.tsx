import { Suspense } from "react";
import { NotificationsPage } from "@/features/notifications";

/** SCR-ORG-004 Notifications (FE-CRM-007). Suspense: the tab lives in the URL (useSearchParams). */
export default function OrgNotifications() {
  return (
    <Suspense>
      <NotificationsPage />
    </Suspense>
  );
}
