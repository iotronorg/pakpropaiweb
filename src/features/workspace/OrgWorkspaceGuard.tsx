"use client";

/**
 * WS-ORG guard (FRONTEND_ARCHITECTURE §4.2, ROLE_AND_PERMISSION_MATRIX §7).
 *
 * 1. Validates the route org (`/w/[orgId]`: UUID or "me").
 * 2. Loads the session; signed out → /login?next=…
 * 3. Requires a membership in that org (or personal mode for independent
 *    agents); otherwise renders AccessDenied — it never retries with another org.
 * 4. Sets the active organization for the API client (X-Organization-ID)
 *    before any child query fires, and clears it on unmount/switch.
 * 5. Provides capabilities, toasts, tooltips and live updates (RealtimeProvider) to the workspace.
 */
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useLayoutEffect, type ReactNode } from "react";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { ToastProvider } from "@/components/ui/Toast";
import { TooltipProvider } from "@/components/ui/Tooltip";
import { setActiveOrganization } from "@/lib/api/request-context";
import { orgColumnForRoute } from "@/lib/permissions/capabilities";
import { RealtimeProvider } from "@/lib/realtime/react";
import { CapabilityProvider } from "@/lib/permissions/react";
import { useSession } from "@/lib/session/use-session";
import { AccessDenied } from "./AccessDenied";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isValidWorkspaceOrgId(orgId: string): boolean {
  return orgId === "me" || UUID_RE.test(orgId);
}

// useLayoutEffect warns during SSR; this component renders on the client only
// after the session loads, but keep the guard for safety.
const useIsoLayoutEffect = typeof window === "undefined" ? useEffect : useLayoutEffect;

export function OrgWorkspaceGuard({ orgId, children }: { orgId: string; children: ReactNode }) {
  const t = useTranslations("workspace");
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const valid = isValidWorkspaceOrgId(orgId);
  const { data: session, isPending, isError, error, refetch } = useSession();

  const column = session && valid ? orgColumnForRoute(session, orgId) : null;
  const membership = session?.memberships.find((m) => m.organization.id === orgId);
  const allowed = column !== null;

  // Layout effects run before children's passive effects, where TanStack Query
  // starts fetching — so every child request carries the right org header.
  useIsoLayoutEffect(() => {
    if (!allowed) return;
    setActiveOrganization(orgId === "me" ? null : orgId);
    return () => setActiveOrganization(null);
  }, [allowed, orgId]);

  const signedOut = !isPending && !isError && session === null;
  useEffect(() => {
    if (!signedOut) return;
    const qs = search.toString();
    const next = qs ? `${pathname}?${qs}` : pathname;
    router.replace(`/login?next=${encodeURIComponent(next)}`);
  }, [signedOut, pathname, search, router]);

  if (!valid) return <AccessDenied session={session ?? null} reason="invalid" />;

  if (isPending || signedOut) {
    return (
      <div aria-busy="true" className="min-h-dvh bg-canvas p-6">
        <span className="sr-only">{t("loading")}</span>
        <Skeleton className="mb-6 h-8 w-64" />
        <Skeleton className="mb-3 h-4 w-full max-w-[720px]" />
        <Skeleton className="h-4 w-full max-w-[560px]" />
      </div>
    );
  }

  if (isError) {
    return (
      <main id="main-content" className="min-h-dvh bg-canvas">
        <ErrorState variant="page" error={error} onRetry={() => void refetch()} />
      </main>
    );
  }

  if (!allowed) {
    return <AccessDenied session={session} reason={membership?.organization.isSuspended ? "suspended" : "no_access"} />;
  }

  return (
    <CapabilityProvider session={session} orgId={orgId}>
      <TooltipProvider>
        <ToastProvider>
          {/* The backend's org room admits only the person's primary organization (FBG-092). */}
          <RealtimeProvider orgId={orgId} enabled={membership?.isPrimary === true}>
            {children}
          </RealtimeProvider>
        </ToastProvider>
      </TooltipProvider>
    </CapabilityProvider>
  );
}
