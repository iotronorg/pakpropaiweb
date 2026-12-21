import { MfaEnrolRequiredPage } from "@/features/auth/MfaEnrolRequiredPage";

/** SCR-AUTH-006 enrolment required at sign-in (FE-AUTH-003). Public: the enrolment challenge is the credential. */
export default function LoginMfaSetupPage() {
  return <MfaEnrolRequiredPage />;
}
