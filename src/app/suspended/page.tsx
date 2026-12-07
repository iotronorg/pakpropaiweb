import type { Metadata } from "next";
import { SuspendedPage } from "@/features/auth/SuspendedPage";

export const metadata: Metadata = { robots: { index: false } };

/** SCR-AUTH-010: the account was deactivated while signed in (FE-FOUND-022). Public. */
export default function Suspended() {
  return <SuspendedPage />;
}
