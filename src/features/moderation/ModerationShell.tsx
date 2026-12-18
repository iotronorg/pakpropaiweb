"use client";

/**
 * WS-MOD `/moderation` (FE-MOD-001) with its guard (FE-FOUND-022): signed out → sign-in with `next`;
 * signed in without a moderation scope → access denied; otherwise the header (scope, way back to the
 * person's other workspace, sign out) and the sections. No organization header is sent from here.
 */
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, LogOut, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { ToastProvider } from "@/components/ui/Toast";
import { TooltipProvider } from "@/components/ui/Tooltip";
import { ModerationNotificationBell } from "@/features/notifications";
import { AccessDenied } from "@/features/workspace";
import { moderationScope } from "@/lib/permissions/capabilities";
import { CapabilityProvider } from "@/lib/permissions/react";
import { signOut, useSession } from "@/lib/session/use-session";
import { workspacesFor } from "@/lib/session/workspaces";
import { cn } from "@/lib/utils";
import { keepFocusInStrip, revealInStrip } from "@/lib/scroll";

export function ModerationShell({ children }: { children: ReactNode }) {
  const t = useTranslations("moderation");
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const queryClient = useQueryClient();
  const { data: session, isPending, isError, error, refetch } = useSession();
  const activeTab = useRef<HTMLAnchorElement>(null);
  const signedOut = !isPending && !isError && session === null;

  // Phones scroll the section tabs sideways: keep the current one in view. Only the tab strip scrolls —
  // `scrollIntoView` would also move Chrome's Tab starting point past the skip link and header (FE-QA-003).
  useEffect(() => {
    if (activeTab.current) revealInStrip(activeTab.current);
  }, [pathname, search, session]);

  useEffect(() => {
    if (!signedOut) return;
    const qs = search.toString();
    router.replace(`/login?next=${encodeURIComponent(qs ? `${pathname}?${qs}` : pathname)}`);
  }, [signedOut, pathname, search, router]);

  if (isError) {
    return (
      <main id="main-content" className="min-h-dvh bg-canvas">
        <ErrorState error={error} onRetry={() => void refetch()} variant="page" />
      </main>
    );
  }
  if (isPending || !session) {
    return (
      <div aria-busy="true" className="mx-auto max-w-5xl space-y-3 p-6">
        <span className="sr-only">{t("loading")}</span>
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  const scope = moderationScope(session);
  if (scope !== "*" && scope.length === 0) return <AccessDenied session={session} reason="no_access" />;

  const other = workspacesFor(session).find((w) => w.kind !== "moderation");
  const appeals = pathname === "/moderation/items" && search.get("reason") === "appeal";
  const sections = [
    { href: "/moderation", key: "overview", active: pathname === "/moderation" },
    { href: "/moderation/items", key: "items", active: pathname.startsWith("/moderation/items") && !appeals },
    { href: "/moderation/items?reason=appeal", key: "appeals", active: appeals },
    // FE-MOD-002: global moderators only (backend `IsGlobalModerator`).
    ...(scope === "*"
      ? [
          { href: "/moderation/duplicates", key: "duplicates", active: pathname.startsWith("/moderation/duplicates") },
          { href: "/moderation/threads", key: "threads", active: pathname.startsWith("/moderation/threads") },
        ]
      : []),
  ];

  return (
    <CapabilityProvider session={session}>
      <ToastProvider>
        <TooltipProvider>
          <div className="min-h-dvh bg-canvas">
            <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-default bg-surface px-3 md:px-4">
              <span className="flex items-center gap-2 font-semibold text-default">
                <ShieldCheck aria-hidden className="size-5 text-brand-fg" />
                {t("title")}
              </span>
              <span className="hidden truncate rounded-badge border border-default px-1.5 py-0.5 text-xs text-muted sm:inline">
                {scope === "*" ? t("scope.all") : t("scope.markets", { markets: scope.join(", ") })}
              </span>
              <div className="flex-1" />
              <ModerationNotificationBell />
              {other && (
                <Link
                  href={other.path}
                  className="inline-flex items-center gap-1 rounded-control px-2 py-1 text-sm text-muted hover:bg-subtle hover:text-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                >
                  <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
                  {/* Visible from sm; on phones the icon stays and the name is for screen readers. */}
                  <span className="sr-only sm:not-sr-only">{t("back")}</span>
                </Link>
              )}
              <Button
                variant="ghost"
                size="sm"
                icon={<LogOut aria-hidden className="size-4" />}
                onClick={async () => {
                  await signOut(queryClient);
                  router.replace("/login");
                }}
              >
                <span className="hidden sm:inline">{t("signOut")}</span>
                <span className="sr-only sm:hidden">{t("signOut")}</span>
              </Button>
            </header>
            <nav aria-label={t("nav.label")} className="border-b border-default bg-surface px-3 md:px-4">
              <ul className="mx-auto flex max-w-5xl gap-1 overflow-x-auto" onFocus={keepFocusInStrip}>
                {sections.map((s) => (
                  <li key={s.key}>
                    <Link
                      href={s.href}
                      ref={s.active ? activeTab : undefined}
                      aria-current={s.active ? "page" : undefined}
                      className={cn(
                        "-mb-px inline-flex h-10 items-center whitespace-nowrap border-b-2 px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-focus",
                        s.active ? "border-[var(--ds-brand-solid)] text-default" : "border-transparent text-muted hover:text-default",
                      )}
                    >
                      {t(`nav.${s.key}`)}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
            <main id="main-content" tabIndex={-1} className="mx-auto max-w-5xl px-3 py-6 focus:outline-none md:px-4">
              {children}
            </main>
          </div>
        </TooltipProvider>
      </ToastProvider>
    </CapabilityProvider>
  );
}
