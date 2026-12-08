import { Suspense } from "react";
import { AiKillSwitchesPage } from "@/features/admin";

/** SCR-ADM-027 AI kill switches (FE-ADMIN-005). */
export default function AdminAiKillSwitches() {
  return (
    <Suspense>
      <AiKillSwitchesPage />
    </Suspense>
  );
}
