import { Suspense } from "react";
import { AiEvalsPage } from "@/features/admin";

/** SCR-ADM-025 AI evals (FE-ADMIN-015). */
export default function AdminAiEvals() {
  return (
    <Suspense>
      <AiEvalsPage />
    </Suspense>
  );
}
