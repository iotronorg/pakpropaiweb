import { Suspense } from "react";
import { OrganizationsPage } from "@/features/admin";

/** SCR-ADM-006 Organizations (FE-ADMIN-003). */
export default function AdminOrganizations() {
  return (
    <Suspense>
      <OrganizationsPage />
    </Suspense>
  );
}
