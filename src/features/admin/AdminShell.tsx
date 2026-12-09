"use client";

/**
 * WS-ADM `/admin` console (FE-ADMIN-001) with its guards (FE-FOUND-022):
 *   signed out          → sign-in with `next` (path + query)
 *   not platform staff  → access denied (console)
 *   section not in role → the shell stays, the page says the section isn't part of the role
 * Navigation follows matrix §5.2, filtered by capability (`sections.ts`). Desktop first: sidebar
 * from `lg`, a menu sheet below. No organization header is sent from here (FRONTEND_API_INTEGRATION_MAP §1).
 */
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ArrowUpRight, LogOut, Menu, ShieldCheck, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorState } from "@/components/ui/ErrorState";
import { Sheet, SheetContent } from "@/components/ui/Sheet";
import { Skeleton } from "@/components/ui/Skeleton";
import { Alert, IconButton } from "@/components/ui/Surface";
import { ToastProvider } from "@/components/ui/Toast";
import { TooltipProvider } from "@/components/ui/Tooltip";
import { ConsoleNotificationBell } from "@/features/notifications";
import { AccessDenied } from "@/features/workspace";
import { capabilitiesFor, moderationScope, platformColumn } from "@/lib/permissions/capabilities";
import { CapabilityProvider } from "@/lib/permissions/react";
import { signOut, useSession } from "@/lib/session/use-session";
import type { Session } from "@/lib/session/types";
import { workspacesFor } from "@/lib/session/workspaces";
import { cn } from "@/lib/utils";
import { isCurrent, requiredCapability, visibleAdminNav, type AdminNavItem } from "./sections";

const focusRing = "focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-focus";

function navFor(session: Session) {
  const caps = capabilitiesFor(session);
  const globalModerator = moderationScope(session) === "*";
  return visibleAdminNav((need) => (need === "moderation" ? globalModerator : caps.has(need)));
}

function NavLinks({ session, pathname, onNavigate }: { session: Session; pathname: string; onNavigate?: () => void }) {
  const t = useTranslations("admin");
  const groups = navFor(session);
  return (
    <ul className="space-y-4">
      {groups.map(({ group, items }) => (
        <li key={group}>
          {group !== "overview" && (
            <p id={`admin-nav-${group}`} className="mb-1 px-2.5 text-xs font-medium text-subtle">
              {t(`nav.groups.${group}`)}
            </p>
          )}
          <ul aria-labelledby={group !== "overview" ? `admin-nav-${group}` : undefined} className="space-y-0.5">
            {items.map((item) => (
              <li key={item.key}>
                <NavLink item={item} current={isCurrent(pathname, item)} onNavigate={onNavigate} />
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}

function NavLink({ item, current, onNavigate }: { item: AdminNavItem; current: boolean; onNavigate?: () => void }) {
  const t = useTranslations("admin");
  const Icon = item.icon;
  return (
    <Link
      href={item.href}
      onClick={onNavigate}
      aria-current={current ? "page" : undefined}
      className={cn(
        "flex h-9 items-center gap-3 rounded-control px-2.5 text-sm",
        focusRing,
        current ? "bg-brand-subtle font-medium text-brand-fg" : "text-default hover:bg-subtle",
      )}
    >
      <Icon aria-hidden className="size-[18px] shrink-0" />
      <span className="min-w-0 flex-1 truncate">{t(`nav.items.${item.key}`)}</span>
      {/* Another workspace: an arrow, and the words for screen readers (a visible note truncated the name). */}
      {item.external && (
        <>
          <ArrowUpRight aria-hidden className="size-4 shrink-0 text-subtle rtl:-scale-x-100" />
          <span className="sr-only">{` · ${t("nav.otherWorkspace")}`}</span>
        </>
      )}
    </Link>
  );
}

export function AdminShell({ children }: { children: ReactNode }) {
  const t = useTranslations("admin");
  const router = useRouter();
  const pathname = usePathname() ?? "/admin";
  const search = useSearchParams();
  const queryClient = useQueryClient();
  const { data: session, isPending, isError, error, refetch } = useSession();
  const [menuOpen, setMenuOpen] = useState(false);
  const signedOut = !isPending && !isError && session === null;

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

  const role = platformColumn(session);
  if (!role) return <AccessDenied session={session} reason="console" />;

  const allowed = capabilitiesFor(session).has(requiredCapability(pathname));
  const other = workspacesFor(session).find((w) => w.kind !== "admin");
  const legacyAdmin = session.platformRole === null;
  const roleLabel = legacyAdmin ? t("role.legacy") : t(`role.${role}`);

  async function leave() {
    await signOut(queryClient);
    router.replace("/login");
  }

  return (
    <CapabilityProvider session={session}>
      <ToastProvider>
        <TooltipProvider>
          <div className="flex min-h-dvh bg-canvas text-default">
            <aside className="sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-e border-default bg-surface lg:flex">
              <div className="flex h-14 items-center gap-2 border-b border-default px-4">
                <ShieldCheck aria-hidden className="size-5 text-brand-fg" />
                <span className="font-semibold">{t("title")}</span>
              </div>
              <nav aria-label={t("nav.label")} className="flex-1 overflow-y-auto px-2 py-3">
                <NavLinks session={session} pathname={pathname} />
              </nav>
            </aside>

            <div className="flex min-w-0 flex-1 flex-col">
              <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-default bg-surface px-3 md:px-4">
                <IconButton aria-label={t("nav.open")} className="lg:hidden" onClick={() => setMenuOpen(true)}>
                  <Menu aria-hidden className="size-5" />
                </IconButton>
                <span className="font-semibold lg:hidden">{t("title")}</span>
                <span className="hidden truncate rounded-badge border border-default px-1.5 py-0.5 text-xs text-muted sm:inline">
                  {roleLabel}
                </span>
                <div className="flex-1" />
                <ConsoleNotificationBell />
                {other && (
                  <Link
                    href={other.path}
                    className={cn(
                      "inline-flex items-center gap-1 rounded-control px-2 py-1 text-sm text-muted hover:bg-subtle hover:text-default",
                      focusRing,
                    )}
                  >
                    <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
                    <span className="sr-only sm:not-sr-only">{t("back")}</span>
                  </Link>
                )}
                <Link
                  href="/account"
                  className={cn("inline-flex items-center gap-1 rounded-control px-2 py-1 text-sm text-muted hover:bg-subtle hover:text-default", focusRing)}
                >
                  <UserRound aria-hidden className="size-4" />
                  <span className="sr-only md:not-sr-only">{t("account")}</span>
                </Link>
                <Button variant="ghost" size="sm" icon={<LogOut aria-hidden className="size-4" />} onClick={() => void leave()}>
                  <span className="hidden sm:inline">{t("signOut")}</span>
                  <span className="sr-only sm:hidden">{t("signOut")}</span>
                </Button>
              </header>

              <main id="main-content" tabIndex={-1} className="min-w-0 flex-1 px-3 py-6 focus:outline-none md:px-6">
                {legacyAdmin && (
                  <Alert tone="warning" title={t("legacy.title")} className="mb-4">
                    {t("legacy.body")}
                  </Alert>
                )}
                {allowed ? children : <SectionDenied />}
              </main>
            </div>

            <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
              {/* Phones don't show the role in the header: the menu says it. */}
              <SheetContent title={t("title")} description={roleLabel}>
                <nav aria-label={t("nav.label")}>
                  <NavLinks session={session} pathname={pathname} onNavigate={() => setMenuOpen(false)} />
                </nav>
              </SheetContent>
            </Sheet>
          </div>
        </TooltipProvider>
      </ToastProvider>
    </CapabilityProvider>
  );
}

/** A console page outside the person's role: say so, keep the console around it. */
function SectionDenied() {
  const t = useTranslations("admin.denied");
  return (
    <div className="mx-auto max-w-lg py-10">
      <h1 className="text-xl font-semibold text-default">{t("title")}</h1>
      <p className="mt-2 text-sm text-muted">{t("body")}</p>
      <Link href="/admin" className="mt-4 inline-block text-sm font-medium text-brand-fg underline-offset-2 hover:underline">
        {t("overview")}
      </Link>
    </div>
  );
}
