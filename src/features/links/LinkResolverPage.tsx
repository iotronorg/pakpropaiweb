"use client";

/**
 * SCR-PUB-010 Link resolver page: spinner → redirect into `/w/{org}/…`, or "this link isn't
 * available to your account" without saying whether the object exists.
 */
import { useQuery } from "@tanstack/react-query";
import { Loader2 } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { ErrorState } from "@/components/ui/ErrorState";
import { AccessDenied } from "@/features/workspace";
import { useSession } from "@/lib/session/use-session";
import { resolveLink, type ResolvableKind } from "./resolve";

export function LinkResolverPage({ kind, id }: { kind: ResolvableKind; id: string }) {
  const t = useTranslations("links");
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const { data: session, isPending, isError: sessionFailed, error: sessionError, refetch: retrySession } = useSession();
  const signedOut = !isPending && !sessionFailed && session === null;

  const resolution = useQuery({
    queryKey: ["link", kind, id, session?.user.id ?? null],
    queryFn: ({ signal }) => resolveLink({ kind, id }, session!, signal),
    enabled: !!session,
    retry: false,
    gcTime: 0,
    staleTime: Infinity,
  });
  const href = resolution.data?.status === "found" ? resolution.data.href : null;

  useEffect(() => {
    if (signedOut) {
      const qs = search.toString();
      router.replace(`/login?next=${encodeURIComponent(qs ? `${pathname}?${qs}` : pathname)}`);
    } else if (href) {
      router.replace(href);
    }
  }, [signedOut, href, pathname, search, router]);

  if (sessionFailed || resolution.isError) {
    return (
      <main id="main-content" className="min-h-dvh bg-canvas">
        <ErrorState
          variant="page"
          error={sessionFailed ? sessionError : resolution.error}
          onRetry={() => void (sessionFailed ? retrySession() : resolution.refetch())}
        />
      </main>
    );
  }

  if (session && resolution.data?.status === "unavailable") {
    return <AccessDenied session={session} reason="link" />;
  }

  return (
    <main id="main-content" aria-busy="true" className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-canvas px-4">
      <Loader2 aria-hidden className="size-6 animate-spin text-muted motion-reduce:animate-none" />
      <p role="status" className="text-sm text-muted">
        {t("opening")}
      </p>
    </main>
  );
}
