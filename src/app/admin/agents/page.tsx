import { Suspense } from "react";
import { AgentsPage } from "@/features/admin";

/** SCR-ADM-008 Agents (FE-ADMIN-003). */
export default function AdminAgents() {
  return (
    <Suspense>
      <AgentsPage />
    </Suspense>
  );
}
