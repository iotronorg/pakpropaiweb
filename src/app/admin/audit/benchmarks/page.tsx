import { Suspense } from "react";
import { BenchmarksPage } from "@/features/admin";

/** SCR-ADM-045 Audit benchmarks (FE-ADMIN-020). Suspense: filters live in the URL (useSearchParams). */
export default function AdminBenchmarksPage() {
  return (
    <Suspense>
      <BenchmarksPage />
    </Suspense>
  );
}
