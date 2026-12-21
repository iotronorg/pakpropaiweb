"use client";

/**
 * FE-SHELL-002: a legacy page whose job a /w screen now does. Members go to
 * that screen in their primary organization; anyone without one (e.g. a solo
 * agent — `/w/me` isn't built yet) keeps the legacy page.
 */
import { useRouter } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { useSession } from "@/lib/session/use-session";
import { primaryOrgId } from "@/lib/session/workspaces";

export function LegacyRedirect({ to, children }: { to: (orgId: string) => string; children: ReactNode }) {
  const router = useRouter();
  const { data: session, isPending, isError } = useSession();
  const orgId = isPending ? null : primaryOrgId(session ?? null);
  const target = orgId ? to(orgId) : null;
  useEffect(() => {
    if (target) router.replace(target);
  }, [router, target]);
  if (isError || (!isPending && !target)) return <>{children}</>;
  return (
    <div className="flex min-h-[40vh] items-center justify-center" role="status" aria-live="polite">
      <LoadingSpinner />
    </div>
  );
}
