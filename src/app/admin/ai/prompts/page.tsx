import { Suspense } from "react";
import { AiPromptsPage } from "@/features/admin";

/** SCR-ADM-022 AI prompts (FE-ADMIN-014). */
export default function AdminAiPrompts() {
  return (
    <Suspense>
      <AiPromptsPage />
    </Suspense>
  );
}
