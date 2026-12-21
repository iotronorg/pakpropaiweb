"use client";

/**
 * WS-ORG app shell — FRONTEND_DESIGN_SYSTEM §9, ROLE_AND_PERMISSION_MATRIX §5.1.
 *
 * - md: 64 px icon sidebar; lg+: 240 px sidebar, collapsible (per-user pref).
 * - < md: top bar + bottom bar (Home, Inbox, Leads, Calendar, More → sheet).
 * - Header: workspace switcher (every workspace, the admin console included), profile menu (sign out).
 *
 * Rendered inside OrgWorkspaceGuard, so a session and capabilities exist.
 */
import { BrandMark } from "@/components/BrandLogo";
import { useQueryClient } from "@tanstack/react-query";
import {
  CalendarClock,
  Check,
  ChevronsUpDown,
  IdCard,
  LifeBuoy,
  LogOut,
  UserRound,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useLocale, useTranslations } from "next-intl";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/DropdownMenu";
import { Sheet, SheetContent } from "@/components/ui/Sheet";
import { InvitesBanner } from "@/features/account/InvitesBanner";
import { PendingActionsBanner } from "@/features/pending-actions";
import { NotificationBell } from "@/features/notifications/NotificationBell";
import { helpHref } from "@/features/help/help-links";
import { RealtimeIndicator } from "@/features/workspace/RealtimeIndicator";
import { Tooltip } from "@/components/ui/Tooltip";
import { isRTL, type Locale } from "@/i18n/config";
import { useCapabilities } from "@/lib/permissions/react";
import { signOut, useSession } from "@/lib/session/use-session";
import { workspacesFor, type Workspace } from "@/lib/session/workspaces";
import type { Session } from "@/lib/session/types";
import { cn } from "@/lib/utils";
import { useShellStore } from "@/store/shell";
import {
  isActive,
  NAV_GROUPS,
  navHref,
  SHOW_PLANNED_NAV,
  visibleNav,
  type NavItem,
} from "./nav";

const focusRing =
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

function subscribeLg(cb: () => void) {
  const mq = window.matchMedia("(min-width: 1024px)");
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
function useIsLg(): boolean {
  return useSyncExternalStore(
    subscribeLg,
    () => window.matchMedia("(min-width: 1024px)").matches,
    () => false,
  );
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return (
    (
      (parts[0]?.[0] ?? "") +
      (parts.length > 1 ? parts[parts.length - 1]![0] : "")
    ).toUpperCase() || "?"
  );
}

function orgName(session: Session, orgId: string, fallback: string): string {
  return (
    session.memberships.find((m) => m.organization.id === orgId)?.organization
      .name || fallback
  );
}

// ── Nav rows ─────────────────────────────────────────────────────────────

function NavRow({
  item,
  orgId,
  pathname,
  showLabel,
  tooltipSide,
}: {
  item: NavItem;
  orgId: string;
  pathname: string;
  showLabel: boolean;
  tooltipSide: "left" | "right";
}) {
  const t = useTranslations("workspace");
  const label = t(`nav.${item.key}`);
  const Icon = item.icon;
  const active = item.ready && isActive(pathname, orgId, item);
  const base = cn(
    "relative flex h-9 items-center gap-3 rounded-control px-2.5 text-sm",
    showLabel ? "justify-start" : "justify-center",
  );

  if (!item.ready && item.legacyHref) {
    // Not built under /w yet: the legacy page does the job (FE-SHELL-002).
    const legacy = (
      <Link href={item.legacyHref} className={cn(base, focusRing, "text-default hover:bg-subtle")}>
        <Icon aria-hidden className="size-[18px] shrink-0" />
        <span className={cn(showLabel ? "flex-1 truncate" : "sr-only")}>
          {label}
          {!showLabel && ` · ${t("shell.oldVersion")}`}
        </span>
        {showLabel && (
          <span className="rounded-badge border border-default px-1.5 py-0.5 text-[11px] font-medium text-muted">
            {t("shell.oldVersion")}
          </span>
        )}
      </Link>
    );
    return showLabel ? legacy : <Tooltip content={`${label} · ${t("shell.oldVersion")}`} side={tooltipSide}>{legacy}</Tooltip>;
  }

  if (!item.ready) {
    // Development builds only: screen not built yet.
    return (
      <div
        className={cn(base, "cursor-not-allowed text-subtle")}
        aria-disabled="true"
        title={`${label} · ${t("shell.soon")}`}
      >
        <Icon aria-hidden className="size-[18px] shrink-0" />
        <span className={cn(showLabel ? "flex-1 truncate" : "sr-only")}>
          {label}
        </span>
        {showLabel && (
          <span className="rounded-badge bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted">
            {t("shell.soon")}
          </span>
        )}
      </div>
    );
  }

  const link = (
    <Link
      href={navHref(orgId, item)}
      aria-current={active ? "page" : undefined}
      className={cn(
        base,
        focusRing,
        active
          ? "bg-brand-subtle font-medium text-brand-fg"
          : "text-default hover:bg-subtle",
        active &&
          "before:absolute before:inset-y-1.5 before:start-0 before:w-0.5 before:rounded-full before:bg-brand-solid",
      )}
    >
      <Icon aria-hidden className="size-[18px] shrink-0" />
      <span className={cn(showLabel ? "truncate" : "sr-only")}>{label}</span>
    </Link>
  );
  return showLabel ? (
    link
  ) : (
    <Tooltip content={label} side={tooltipSide}>
      {link}
    </Tooltip>
  );
}

function NavList({
  items,
  orgId,
  pathname,
  showLabel,
  tooltipSide,
}: {
  items: NavItem[];
  orgId: string;
  pathname: string;
  showLabel: boolean;
  tooltipSide: "left" | "right";
}) {
  const t = useTranslations("workspace");
  return (
    <div className="flex flex-col gap-4">
      {NAV_GROUPS.map((group) => {
        const groupItems = items.filter((i) => i.group === group);
        if (groupItems.length === 0) return null;
        return (
          <div key={group} className="flex flex-col gap-0.5">
            {group !== "work" &&
              (showLabel ? (
                <p className="px-2.5 pb-1 text-[11px] font-semibold uppercase tracking-wide text-subtle">
                  {t(`navGroup.${group}`)}
                </p>
              ) : (
                <hr className="mx-2 mb-1 border-default" />
              ))}
            <ul className="flex flex-col gap-0.5">
              {groupItems.map((item) => (
                <li key={item.key}>
                  <NavRow
                    item={item}
                    orgId={orgId}
                    pathname={pathname}
                    showLabel={showLabel}
                    tooltipSide={tooltipSide}
                  />
                </li>
              ))}
            </ul>
          </div>
        );
      })}
    </div>
  );
}

// ── Header menus ─────────────────────────────────────────────────────────

function workspaceLabel(
  w: Workspace,
  t: ReturnType<typeof useTranslations>,
): string {
  return w.kind === "org" ? w.name || t("kind.org") : t(`kind.${w.kind}`);
}

function WorkspaceSwitcher({
  session,
  orgId,
  compact = false,
}: {
  session: Session;
  orgId: string;
  compact?: boolean;
}) {
  const t = useTranslations("workspace");
  const router = useRouter();
  const current = orgName(
    session,
    orgId,
    t("kind.org"),
  );
  const workspaces = workspacesFor(session);
  const currentPath = `/w/${orgId}`;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={t("shell.switchWorkspace")}
        className={cn(
          "flex min-w-0 items-center gap-2 rounded-control px-2 py-1.5 text-start hover:bg-subtle",
          focusRing,
        )}
      >
        <span
          aria-hidden
          className="flex size-7 shrink-0 items-center justify-center rounded-control bg-brand-solid text-[12px] font-semibold text-on-brand"
        >
          {initials(current)}
        </span>
        <span
          className={cn(
            "min-w-0 truncate text-sm font-medium text-default",
            compact && "max-w-[40vw]",
          )}
        >
          {current}
        </span>
        <ChevronsUpDown aria-hidden className="size-4 shrink-0 text-muted" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start" className="min-w-[240px]">
        <DropdownMenuLabel>{t("yourWorkspaces")}</DropdownMenuLabel>
        {workspaces.map((w) => {
          const selected = w.path === currentPath;
          return (
            <DropdownMenuItem
              key={w.path}
              onSelect={() => !selected && router.push(w.path)}
              icon={selected ? <Check /> : <span className="size-4" />}
            >
              <span className="truncate">{workspaceLabel(w, t)}</span>
            </DropdownMenuItem>
          );
        })}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function ProfileMenu({ session, orgId }: { session: Session; orgId: string }) {
  const t = useTranslations("workspace");
  const caps = useCapabilities();
  const router = useRouter();
  const queryClient = useQueryClient();
  const pathname = usePathname() ?? "";
  const role = session.memberships.find((m) => m.organization.id === orgId)?.role ?? null;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={t("shell.accountMenu")}
        className={cn("rounded-full", focusRing)}
      >
        <span
          aria-hidden
          className="flex size-8 items-center justify-center rounded-full bg-muted text-[12px] font-semibold text-default"
        >
          {initials(session.user.name || session.user.phone)}
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="min-w-[220px]">
        <div className="px-2 py-1.5">
          <p className="truncate text-sm font-medium text-default">
            {session.user.name || t("shell.account")}
          </p>
          <p className="truncate text-[13px] text-muted" dir="ltr">
            {session.user.email || session.user.phone}
          </p>
        </div>
        <DropdownMenuSeparator />
        {caps.has("profile.manage_own") && (
          <DropdownMenuItem icon={<IdCard />} onSelect={() => router.push(`/w/${orgId}/profile`)}>
            {t("shell.agentProfile")}
          </DropdownMenuItem>
        )}
        {/* UX-AUD-010: viewing hours were reachable only from inside Calendar and the agent profile. */}
        {caps.has("availability.manage_own") && (
          <DropdownMenuItem icon={<CalendarClock />} onSelect={() => router.push(`/w/${orgId}/availability`)}>
            {t("shell.viewingHours")}
          </DropdownMenuItem>
        )}
        <DropdownMenuItem icon={<UserRound />} onSelect={() => router.push("/account")}>
          {t("shell.accountSettings")}
        </DropdownMenuItem>
        {/* UX-HELP-001: the role's guide, at the section for this page, in a new tab so work isn't lost. */}
        <DropdownMenuItem icon={<LifeBuoy />} onSelect={() => window.open(helpHref(pathname, role), "_blank", "noopener,noreferrer")}>
          {t("shell.help")}
        </DropdownMenuItem>
        <DropdownMenuItem
          icon={<LogOut />}
          onSelect={async () => {
            await signOut(queryClient);
            router.replace("/login");
          }}
        >
          {t("signOut")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

// ── Shell ────────────────────────────────────────────────────────────────

export function AppShell({
  orgId,
  children,
}: {
  orgId: string;
  children: ReactNode;
}) {
  const t = useTranslations("workspace");
  const locale = useLocale() as Locale;
  const rtl = isRTL(locale);
  const pathname = usePathname() ?? "";
  const { data: session } = useSession();
  const caps = useCapabilities();
  const isLg = useIsLg();
  const userId = session?.user.id ?? "anon";
  const collapsedPref = useShellStore(
    (s) => s.collapsedByUser[userId] ?? false,
  );
  const setCollapsed = useShellStore((s) => s.setCollapsed);
  const [moreOpen, setMoreOpen] = useState(false);

  if (!session) return null; // the guard only renders the shell with a session

  const items = visibleNav(caps, { includePlanned: SHOW_PLANNED_NAV, accountType: session.user.accountType });
  const expanded = isLg && !collapsedPref;
  const tooltipSide = rtl ? "left" : "right";
  const bottomItems = items.filter((i) => i.bottomBar).slice(0, 4);
  const moreItems = items.filter((i) => !bottomItems.includes(i));
  // A bar with a single destination only costs space (e.g. production while most screens are planned).
  const showBottomBar =
    bottomItems.length + (moreItems.length > 0 ? 1 : 0) >= 2;

  return (
    <div className="flex min-h-dvh bg-canvas text-default">
      {/* Sidebar: md+ */}
      <div
        className={cn(
          "sticky top-0 hidden h-dvh shrink-0 flex-col border-e border-default bg-surface md:flex",
          expanded ? "w-60" : "w-16",
        )}
      >
        <div
          className={cn(
            "flex h-14 items-center border-b border-default px-3",
            expanded ? "justify-start" : "justify-center",
          )}
        >
          <BrandMark className="size-7 shrink-0" />
          {expanded && (
            <span className="ms-2 text-[15px] font-semibold">RealTron</span>
          )}
        </div>
        <nav
          aria-label={t("shell.primaryNav")}
          className="flex-1 overflow-y-auto px-2 py-3"
        >
          <NavList
            items={items}
            orgId={orgId}
            pathname={pathname}
            showLabel={expanded}
            tooltipSide={tooltipSide}
          />
        </nav>
        {isLg && (
          <div className="border-t border-default p-2">
            <button
              type="button"
              onClick={() => setCollapsed(userId, !collapsedPref)}
              aria-label={
                collapsedPref ? t("shell.expand") : t("shell.collapse")
              }
              aria-expanded={!collapsedPref}
              className={cn(
                "flex h-9 w-full items-center gap-3 rounded-control px-2.5 text-sm text-muted hover:bg-subtle",
                focusRing,
                expanded ? "justify-start" : "justify-center",
              )}
            >
              {collapsedPref ? (
                <PanelLeftOpen
                  aria-hidden
                  className="size-[18px] rtl:-scale-x-100"
                />
              ) : (
                <PanelLeftClose
                  aria-hidden
                  className="size-[18px] rtl:-scale-x-100"
                />
              )}
              {expanded && <span>{t("shell.collapse")}</span>}
            </button>
          </div>
        )}
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center gap-2 border-b border-default bg-surface px-3 md:px-4">
          <WorkspaceSwitcher session={session} orgId={orgId} compact />
          <div className="flex-1" />
          <RealtimeIndicator />
          <NotificationBell orgId={orgId} />
          <ProfileMenu session={session} orgId={orgId} />
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className={cn(
            "min-w-0 flex-1 focus:outline-none md:pb-0",
            showBottomBar && "pb-[calc(4rem+env(safe-area-inset-bottom))]",
          )}
        >
          <InvitesBanner />
          <PendingActionsBanner href={`/w/${orgId}/notifications`} />
          {children}
        </main>
      </div>

      {/* Bottom bar: < md */}
      {showBottomBar && (
        <nav
          aria-label={t("shell.mobileNav")}
          className="fixed inset-x-0 bottom-0 z-30 border-t border-default bg-surface pb-[env(safe-area-inset-bottom)] md:hidden"
        >
          <ul className="flex h-16 items-stretch">
            {bottomItems.map((item) => {
              const Icon = item.icon;
              const active = item.ready && isActive(pathname, orgId, item);
              const content = (
                <>
                  <Icon aria-hidden className="size-5" />
                  <span className="text-[11px] font-medium">
                    {t(`nav.${item.key}`)}
                  </span>
                </>
              );
              const cls =
                "flex h-full flex-col items-center justify-center gap-1";
              return (
                <li key={item.key} className="flex-1">
                  {item.ready || item.legacyHref ? (
                    <Link
                      href={item.ready ? navHref(orgId, item) : item.legacyHref!}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        cls,
                        focusRing,
                        active ? "text-brand-fg" : "text-muted",
                      )}
                    >
                      {content}
                    </Link>
                  ) : (
                    <div
                      className={cn(cls, "text-subtle")}
                      aria-disabled="true"
                    >
                      {content}
                    </div>
                  )}
                </li>
              );
            })}
            {moreItems.length > 0 && (
              <li className="flex-1">
                <button
                  type="button"
                  onClick={() => setMoreOpen(true)}
                  aria-haspopup="dialog"
                  className={cn(
                    "flex h-full w-full flex-col items-center justify-center gap-1 text-muted",
                    focusRing,
                  )}
                >
                  <Menu aria-hidden className="size-5" />
                  <span className="text-[11px] font-medium">
                    {t("shell.more")}
                  </span>
                </button>
              </li>
            )}
          </ul>
        </nav>
      )}
      <Sheet open={moreOpen} onOpenChange={setMoreOpen}>
        <SheetContent title={t("shell.more")}>
          <nav
            aria-label={t("shell.more")}
            onClick={(e) =>
              (e.target as HTMLElement).closest("a") && setMoreOpen(false)
            }
          >
            <NavList
              items={moreItems}
              orgId={orgId}
              pathname={pathname}
              showLabel
              tooltipSide={tooltipSide}
            />
          </nav>
        </SheetContent>
      </Sheet>
    </div>
  );
}
