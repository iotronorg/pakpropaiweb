import { Suspense } from "react";
import { ForgotPasswordPage } from "@/features/auth/ForgotPasswordPage";

/** SCR-AUTH-003 forgot password (FE-AUTH-005). */
export default function Page() {
  return (
    <Suspense fallback={null}>
      <ForgotPasswordPage />
    </Suspense>
  );
}
