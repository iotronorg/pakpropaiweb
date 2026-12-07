import type { ReactNode } from "react";
import { Suspense } from "react";
import { AdminShell } from "@/features/admin";

/** WS-ADM: the platform console, sections by platform role (FE-ADMIN-001, guard FE-FOUND-022). */
export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense>
      <AdminShell>{children}</AdminShell>
    </Suspense>
  );
}
