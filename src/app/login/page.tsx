import { Suspense } from "react";
import { LoginPage } from "@/features/auth/LoginPage";

/** SCR-AUTH-001 sign in (FE-AUTH-005). */
export default function Page() {
  return (
    <Suspense fallback={null}>
      <LoginPage />
    </Suspense>
  );
}
