"use client";

/**
 * Access denied / unavailable workspace (SCR-AUTH-008, SCR-AUTH-010).
 * Never says whether the organization exists; offers the user's own
 * workspaces and sign-out.
 */
import { useQueryClient } from "@tanstack/react-query";
import { ArrowRight, Building2, Lock, LogOut, ShieldCheck, User, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Surface";
import { signOut } from "@/lib/session/use-session";
import type { Session } from "@/lib/session/types";
import { workspacesFor, type Workspace } from "@/lib/session/workspaces";

const kindIcon: Record<Workspace["kind"], typeof Building2> = {
  org: Building2,
  moderation: ShieldCheck,
  admin: Users,
  client: User,
};

/**
 * `link`: a backend link (FE-PUB-001) that none of the person's workspaces can open.
 * `console`: the platform console for someone who isn't platform staff (FE-ADMIN-001).
 */
export type DeniedReason = "no_access" | "invalid" | "suspended" | "link" | "console" | "no_org";

const MESSAGES = {
  invalid: ["invalidOrgTitle", "invalidOrgBody"],
  suspended: ["suspendedTitle", "suspendedBody"],
  link: ["linkTitle", "linkBody"],
  console: ["consoleTitle", "consoleBody"],
  no_access: ["noAccessTitle", "noAccessBody"],
  no_org: ["noOrgTitle", "noOrgBody"],
} as const satisfies Record<DeniedReason, readonly [string, string]>;

export function AccessDenied({ session, reason = "no_access" }: { session: Session | null; reason?: DeniedReason }) {
  const t = useTranslations("workspace");
  const router = useRouter();
  const queryClient = useQueryClient();
  const [signingOut, setSigningOut] = useState(false);
  // A role-less admin is sent to the console and refused there: don't offer it again.
  const workspaces = session ? workspacesFor(session).filter((w) => reason !== "console" || w.kind !== "admin") : [];

  // UX-AUD-004: an agent always works in an organization; with none, say so rather than "no access".
  const shown = reason === "no_access" && workspaces.length === 0 && session?.user.accountType === "agent" ? "no_org" : reason;
  const [titleKey, bodyKey] = MESSAGES[shown];
  const title = t(titleKey);
  const body = t(bodyKey);

  async function handleSignOut() {
    setSigningOut(true);
    await signOut(queryClient);
    router.replace("/login");
  }

  return (
    <main id="main-content" className="flex min-h-dvh items-start justify-center bg-canvas px-4 py-16 sm:items-center">
      <div className="w-full max-w-[480px]">
        <Lock aria-hidden className="mb-4 size-6 text-muted" />
        <h1 className="text-2xl font-semibold text-default">{title}</h1>
        <p className="mt-2 text-sm text-muted">{body}</p>

        <h2 className="mt-8 mb-2 text-sm font-semibold text-default">{t("yourWorkspaces")}</h2>
        {workspaces.length === 0 ? (
          <p className="text-sm text-muted">{t("noWorkspaces")}</p>
        ) : (
          <Card>
            <ul className="divide-y divide-default">
              {workspaces.map((w) => {
                const Icon = kindIcon[w.kind];
                return (
                  <li key={w.path}>
                    <Link
                      href={w.path}
                      className="flex items-center gap-3 px-4 py-3 text-sm hover:bg-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
                    >
                      <Icon aria-hidden className="size-4 shrink-0 text-muted" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-default">{w.kind === "org" ? w.name || t("kind.org") : t(`kind.${w.kind}`)}</span>
                        {w.kind === "org" && <span className="block text-xs text-subtle">{t("kind.org")}</span>}
                      </span>
                      <ArrowRight aria-hidden className="size-4 text-subtle rtl:-scale-x-100" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Card>
        )}

        <div className="mt-6">
          <Button variant="secondary" icon={<LogOut aria-hidden className="size-4" />} loading={signingOut} onClick={handleSignOut}>
            {t("signOut")}
          </Button>
        </div>
      </div>
    </main>
  );
}
