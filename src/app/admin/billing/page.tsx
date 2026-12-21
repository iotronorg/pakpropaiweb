import { Suspense } from "react";
import { BillingPage } from "@/features/admin";

/** SCR-ADM-041 Billing & revenue (FE-ADMIN-018). Suspense: filters live in the URL (useSearchParams). */
export default function AdminBillingPage() {
  return (
    <Suspense>
      <BillingPage />
    </Suspense>
  );
}
