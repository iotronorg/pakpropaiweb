import { Suspense } from "react";
import { AccountDeletedPage } from "@/features/account/AccountDeletedPage";

/** After deleting an account (FE-ACC-001). Public: there is no session any more. */
export default function LoginAccountDeletedPage() {
  return (
    <Suspense>
      <AccountDeletedPage />
    </Suspense>
  );
}
