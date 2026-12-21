import { Suspense } from "react";
import { ListingsAdminPage } from "@/features/admin";

/** SCR-ADM-010 Listings (FE-ADMIN-004). */
export default function AdminListings() {
  return (
    <Suspense>
      <ListingsAdminPage />
    </Suspense>
  );
}
