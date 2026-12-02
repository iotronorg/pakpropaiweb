"use client";

/** `/w`: enter the primary organization's workspace (links from legacy pages, FE-SHELL-002). */
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { useSession } from "@/lib/session/use-session";
import { loginDestination } from "@/lib/session/workspaces";
import { roleHomePath } from "@/lib/utils";

export default function WorkspaceEntry() {
  const router = useRouter();
  const { data: session, isPending, isError } = useSession();
  useEffect(() => {
    if (isPending) return;
    if (isError || !session) return router.replace("/login?next=/w");
    router.replace(loginDestination(session, roleHomePath(session.user.accountType)));
  }, [isPending, isError, session, router]);
  return (
    <div className="flex min-h-dvh items-center justify-center" role="status" aria-live="polite">
      <LoadingSpinner />
    </div>
  );
}
