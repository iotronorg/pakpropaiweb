import { Suspense } from "react";
import { PrivacyPage } from "@/features/admin";

/** SCR-ADM-032 Privacy operations (FE-ADMIN-006). */
export default function AdminPrivacy() {
  return (
    <Suspense>
      <PrivacyPage />
    </Suspense>
  );
}
