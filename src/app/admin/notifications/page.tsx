import { Suspense } from "react";
import { NotificationsAdminPage } from "@/features/admin";

/** SCR-ADM-047 Notifications (FE-ADMIN-019). Suspense: the tab lives in the URL (useSearchParams). */
export default function AdminNotificationsPage() {
  return (
    <Suspense>
      <NotificationsAdminPage />
    </Suspense>
  );
}
