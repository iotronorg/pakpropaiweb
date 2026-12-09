import { Suspense } from "react";
import { AiModelsPage } from "@/features/admin";

/** SCR-ADM-023 AI models and prices (FE-ADMIN-014). */
export default function AdminAiModels() {
  return (
    <Suspense>
      <AiModelsPage />
    </Suspense>
  );
}
