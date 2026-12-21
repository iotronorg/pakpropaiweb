import { Suspense } from "react";
import { ScreeningsPage } from "@/features/admin";

/** SCR-ADM-030 AML screenings (FE-ADMIN-006). */
export default function AdminCompliance() {
  return (
    <Suspense>
      <ScreeningsPage />
    </Suspense>
  );
}
