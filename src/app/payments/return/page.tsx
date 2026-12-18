import { Suspense } from "react";
import { PaymentReturnPage } from "@/features/payments/PaymentReturnPage";

/** Where the payment provider sends a buyer back. Suspense: the result lives in the URL (useSearchParams). */
export default function Page() {
  return (
    <Suspense>
      <PaymentReturnPage />
    </Suspense>
  );
}
