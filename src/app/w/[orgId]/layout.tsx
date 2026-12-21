import type { ReactNode } from "react";
import { Suspense } from "react";
import { AppShell } from "@/components/layout/workspace/AppShell";
import { OrgWorkspaceGuard } from "@/features/workspace";

/** WS-ORG: organization workspace. The route is the tenant (FE-ARCH-2). */
export default async function OrgWorkspaceLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ orgId: string }>;
}) {
  const { orgId } = await params;
  return (
    <Suspense>
      <OrgWorkspaceGuard orgId={orgId}>
        <AppShell orgId={orgId}>{children}</AppShell>
      </OrgWorkspaceGuard>
    </Suspense>
  );
}
