import { Suspense } from "react";
import { SecurityEventsPage } from "@/features/admin";

/** SCR-ADM-038 API security events and the chain check (FE-ADMIN-007). */
export default function AdminSecurityEvents() {
  return (
    <Suspense>
      <SecurityEventsPage />
    </Suspense>
  );
}
