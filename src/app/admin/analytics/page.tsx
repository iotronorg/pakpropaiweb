import { Suspense } from "react";
import { AnalyticsPage } from "@/features/admin";

/** SCR-ADM-042 platform analytics (FE-ADMIN-017); replaces the legacy page at the same address. */
export default function AdminAnalyticsPage() {
  return (
    <Suspense>
      <AnalyticsPage />
    </Suspense>
  );
}
