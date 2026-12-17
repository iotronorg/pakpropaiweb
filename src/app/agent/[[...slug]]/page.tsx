"use client";

/**
 * Retired legacy agent dashboard (UX-AUD-004). Every `/agent/*` address opens the same screen in the
 * person's primary organization; an agent with no organization gets the page that explains it.
 */
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { LoadingSpinner } from "@/components/ui/LoadingSpinner";
import { legacyAgentTarget } from "@/lib/session/legacy-agent";
import { useSession } from "@/lib/session/use-session";
import { primaryOrgId } from "@/lib/session/workspaces";

export default function LegacyAgentRedirect() {
  const router = useRouter();
  const params = useParams<{ slug?: string[] }>();
  const search = useSearchParams();
  const { data: session, isPending, isError } = useSession();

  useEffect(() => {
    if (isPending) return;
    if (isError || !session) return void router.replace("/login?next=/w");
    const orgId = primaryOrgId(session);
    const qs = search.toString();
    router.replace(orgId ? legacyAgentTarget(params.slug ?? [], orgId, qs ? `?${qs}` : "") : "/403");
  }, [isPending, isError, session, params.slug, search, router]);

  return (
    <div className="flex min-h-dvh items-center justify-center" role="status" aria-live="polite">
      <LoadingSpinner />
    </div>
  );
}
