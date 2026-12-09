import { Suspense } from "react";
import { SystemLogPage } from "@/features/admin";

/** SCR-ADM-040 System log — the older admin log (FE-ADMIN-020). Suspense: filters live in the URL. */
export default function AdminAuditLogPage() {
  return (
    <Suspense>
      <SystemLogPage />
    </Suspense>
  );
}
