import { Suspense } from "react";
import { ObservabilityPage } from "@/features/admin";

/** SCR-ADM-037 observability (FE-ADMIN-016); replaces the legacy page at the same address. */
export default function AdminObservability() {
  return (
    <Suspense>
      <ObservabilityPage />
    </Suspense>
  );
}
