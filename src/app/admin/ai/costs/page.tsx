import { Suspense } from "react";
import { AiCostsPage } from "@/features/admin";

/** SCR-ADM-026 AI costs (FE-ADMIN-005); replaces `/admin/cost-governance`. */
export default function AdminAiCosts() {
  return (
    <Suspense>
      <AiCostsPage />
    </Suspense>
  );
}
