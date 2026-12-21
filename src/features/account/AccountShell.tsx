"use client";

/**
 * WS-ACC (FRONTEND_ARCHITECTURE §4): `/account/*` for every signed-in account, with or without an
 * organization. Signed out → /login?next=…; no capability context (account pages act on the user only).
 * Header: brand, a way back to the user's workspace (when they have one), sign out; below it the account
 * sections (Profile, Security, Notifications, Privacy, Invitations).
 */
import { BrandMark } from "@/components/BrandLogo";
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { ToastProvider } from "@/components/ui/Toast";
import { TooltipProvider } from "@/components/ui/Tooltip";
import { signOut, useSession } from "@/lib/session/use-session";
import { loginDestination } from "@/lib/session/workspaces";
import { cn, roleHomePath } from "@/lib/utils";
import { keepFocusInStrip } from "@/lib/scroll";

const SECTIONS = [
  { href: "/account", key: "profile", exact: true },
  { href: "/account/security", key: "security", exact: false },
  { href: "/account/notifications", key: "notifications", exact: false },
  { href: "/account/privacy", key: "privacy", exact: false },
  { href: "/account/invites", key: "invites", exact: false },
] as const;

export function AccountShell({ children }: { children: ReactNode }) {
  const t = useTranslations("accountShell");
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();
  const { data: session, isPending, isError, error, refetch } = useSession();
  const signedOut = !isPending && !isError && session === null;

  useEffect(() => {
    if (signedOut) router.replace(`/login?next=${encodeURIComponent(pathname)}`);
  }, [signedOut, pathname, router]);

  if (isError) return <ErrorState error={error} onRetry={() => refetch()} variant="page" />;
  if (isPending || !session) {
    return (
      <div className="mx-auto max-w-3xl space-y-3 p-6" role="status" aria-label={t("loading")}>
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }

  const home = loginDestination(session, roleHomePath(session.user.accountType));
  return (
    <ToastProvider>
      <TooltipProvider>
        <div className="min-h-dvh bg-canvas">
          <header className="sticky top-0 z-30 flex h-14 items-center gap-3 border-b border-default bg-surface px-3 md:px-4">
            <span className="flex items-center gap-2 font-semibold text-default">
              <BrandMark className="size-7" />
              RealTron
            </span>
            <div className="flex-1" />
            {home !== "/login" && (
              <Link
                href={home}
                className="inline-flex items-center gap-1 rounded-control px-2 py-1 text-sm text-muted hover:bg-subtle hover:text-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              >
                <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
                {t("back")}
              </Link>
            )}
            <Button
              variant="ghost"
              size="sm"
              icon={<LogOut aria-hidden className="size-4" />}
              aria-label={t("signOut")}
              onClick={async () => {
                await signOut(queryClient);
                router.replace("/login");
              }}
            >
              {/* QA-FE-001: at 320 px the label pushed the page sideways; icon only below `sm` (name from aria-label) */}
              <span className="hidden sm:inline">{t("signOut")}</span>
            </Button>
          </header>
          <nav aria-label={t("nav.label")} className="border-b border-default bg-surface px-3 md:px-4">
            <ul className="mx-auto flex max-w-3xl gap-1 overflow-x-auto" onFocus={keepFocusInStrip}>
              {SECTIONS.map((s) => {
                const active = pathname === s.href || (!s.exact && pathname.startsWith(`${s.href}/`));
                return (
                  <li key={s.href}>
                    <Link
                      href={s.href}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "-mb-px inline-flex h-10 items-center whitespace-nowrap border-b-2 px-3 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-focus",
                        active ? "border-[var(--ds-brand-solid)] text-default" : "border-transparent text-muted hover:text-default",
                      )}
                    >
                      {t(`nav.${s.key}`)}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </nav>
          <main id="main-content" tabIndex={-1} className="focus:outline-none">
            {children}
          </main>
        </div>
      </TooltipProvider>
    </ToastProvider>
  );
}
