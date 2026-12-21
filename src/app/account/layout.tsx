import type { ReactNode } from "react";
import { Suspense } from "react";
import { AccountShell } from "@/features/account";

/** WS-ACC: the signed-in user's own pages, for every account type (FRONTEND_ARCHITECTURE §4). */
export default function AccountLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense>
      <AccountShell>{children}</AccountShell>
    </Suspense>
  );
}
