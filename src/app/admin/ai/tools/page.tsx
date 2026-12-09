import { Suspense } from "react";
import { AiToolsPage } from "@/features/admin";

/** SCR-ADM-024 AI tools (FE-ADMIN-014). */
export default function AdminAiTools() {
  return (
    <Suspense>
      <AiToolsPage />
    </Suspense>
  );
}
