import { Suspense } from "react";
import { UsersPage } from "@/features/admin";

/** SCR-ADM-002 Users (FE-ADMIN-002). */
export default function AdminUsers() {
  return (
    <Suspense>
      <UsersPage />
    </Suspense>
  );
}
