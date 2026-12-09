import { Suspense } from "react";
import { LeadsAdminPage } from "@/features/admin";

/** SCR-ADM-018 Leads (platform) — support lookups (FE-ADMIN-020). Suspense: filters live in the URL. */
export default function AdminLeadsPage() {
  return (
    <Suspense>
      <LeadsAdminPage />
    </Suspense>
  );
}
