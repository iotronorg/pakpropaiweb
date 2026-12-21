import { Suspense } from "react";
import { AiOverviewPage } from "@/features/admin";

/** SCR-ADM-020 AI overview (FE-ADMIN-005). */
export default function AdminAi() {
  return (
    <Suspense>
      <AiOverviewPage />
    </Suspense>
  );
}
