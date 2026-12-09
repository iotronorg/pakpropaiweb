import { Suspense } from "react";
import { ReportsPage } from "@/features/admin";

/** SCR-ADM-043 reports (FE-ADMIN-017); replaces the legacy page at the same address. */
export default function AdminReportsPage() {
  return (
    <Suspense>
      <ReportsPage />
    </Suspense>
  );
}
