import { Suspense } from "react";
import { MarketTrendsPage } from "@/features/admin";

/** SCR-ADM-044 Market trends (FE-ADMIN-020). Suspense: filters live in the URL (useSearchParams). */
export default function AdminMarketTrendsPage() {
  return (
    <Suspense>
      <MarketTrendsPage />
    </Suspense>
  );
}
