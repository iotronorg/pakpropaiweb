import { Suspense } from "react";
import { VerificationQueuePage } from "@/features/admin";

/** SCR-ADM-012 Verification queue (FE-ADMIN-004). */
export default function AdminVerification() {
  return (
    <Suspense>
      <VerificationQueuePage />
    </Suspense>
  );
}
