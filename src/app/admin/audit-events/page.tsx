import { Suspense } from "react";
import { AuditEventsPage } from "@/features/admin";

/** SCR-ADM-039 Unified audit trail and the chain check (FE-ADMIN-007). `/admin/audit` is the property audits page. */
export default function AdminAuditEvents() {
  return (
    <Suspense>
      <AuditEventsPage />
    </Suspense>
  );
}
