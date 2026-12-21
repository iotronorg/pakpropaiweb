import { Suspense } from "react";
import { AiTracesPage } from "@/features/admin";

/** SCR-ADM-021 AI traces (FE-ADMIN-005). */
export default function AdminAiTraces() {
  return (
    <Suspense>
      <AiTracesPage />
    </Suspense>
  );
}
