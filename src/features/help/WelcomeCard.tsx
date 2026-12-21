"use client";

/**
 * UX-HELP-001: a short, role-aware welcome on Home with a link to the person's guide. Hidden for good
 * once dismissed (this browser, per person and workspace). Read with `useSyncExternalStore`: the server
 * snapshot is "dismissed", so the server HTML and hydration agree, and the card appears on the client.
 */
import { BookOpen, X } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useSyncExternalStore } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Surface";
import type { Capability } from "@/lib/permissions/matrix";
import { useCapabilities } from "@/lib/permissions/react";
import type { OrgRole } from "@/lib/session/types";
import { useSession } from "@/lib/session/use-session";
import { guideFor, type GuideSlug } from "./help-links";

const keyFor = (userId: string, orgId: string) => `realtron.welcome.dismissed.${userId}.${orgId}`;

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

function isDismissed(key: string): boolean {
  try {
    return window.localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

/** Private mode can refuse storage: then the card is hidden for this page view only. */
const hiddenThisView = new Set<string>();

/** Whether this person has hidden the welcome in this workspace (true on the server, like the card). */
export function useWelcomeDismissed(userId: string, orgId: string): boolean {
  const key = keyFor(userId, orgId);
  return useSyncExternalStore(
    subscribe,
    () => hiddenThisView.has(key) || isDismissed(key),
    () => true,
  );
}

type Action = { key: "setup" | "profile" | "hours" | "analytics"; href: string };

/** UX-J-002: the in-app step the welcome text names, for what this person may open. The guide stays a link. */
function actionsFor(guide: GuideSlug, orgId: string, caps: ReadonlySet<Capability>): Action[] {
  const all: (Action & { cap: Capability })[] =
    guide === "organization-admin-guide"
      ? [{ key: "setup", href: `/w/${orgId}/onboarding`, cap: "org.settings" }]
      : guide === "agent-guide"
        ? [
            { key: "profile", href: `/w/${orgId}/profile`, cap: "profile.manage_own" },
            { key: "hours", href: `/w/${orgId}/availability`, cap: "availability.manage_own" },
          ]
        : guide === "viewer-guide"
          ? [{ key: "analytics", href: `/w/${orgId}/analytics`, cap: "reports.view_org" }]
          : [];
  return all.filter((a) => caps.has(a.cap));
}

export function WelcomeCard({ userId, orgId, role }: { userId: string; orgId: string; role: OrgRole | null }) {
  const t = useTranslations("help.welcome");
  const caps = useCapabilities();
  const key = keyFor(userId, orgId);
  const dismissed = useWelcomeDismissed(userId, orgId);
  const individual = useSession().data?.memberships.find((m) => m.organization.id === orgId)?.organization.type === "individual";
  if (dismissed) return null;
  const guide = guideFor(role);
  const alone = individual && guide === "organization-admin-guide";
  const actions = actionsFor(guide, orgId, caps);
  const dismiss = () => {
    try {
      window.localStorage.setItem(key, "1");
    } catch {
      hiddenThisView.add(key);
    }
    listeners.forEach((l) => l());
  };
  return (
    <Card className="flex items-start gap-4 border-brand-border bg-brand-subtle p-4">
      <span aria-hidden className="hidden size-10 shrink-0 items-center justify-center rounded-control bg-surface text-brand-fg sm:flex">
        <BookOpen className="size-5" />
      </span>
      <section aria-labelledby="welcome-title" className="min-w-0 flex-1 space-y-1">
        <h2 id="welcome-title" className="font-semibold text-default">
          {t("title")}
        </h2>
        <p className="text-sm text-default">{alone ? t("bodyAlone") : t(`body.${guide}`)}</p>
        <div className="flex flex-wrap items-center gap-3 pt-2">
          {actions.map((a, i) => (
            <Link key={a.key} href={a.href} className={buttonClasses(i === 0 ? "primary" : "secondary", "sm")}>
              {t(`actions.${a.key}`)}
            </Link>
          ))}
          <Link
            href={`/docs/${guide}`}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-control text-sm font-semibold text-brand-fg underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            {t("guide")}
          </Link>
          <Button variant={actions.length ? "ghost" : "secondary"} size="sm" onClick={dismiss}>
            {t("dismiss")}
          </Button>
        </div>
      </section>
      <button
        type="button"
        onClick={dismiss}
        aria-label={t("hide")}
        className="flex size-8 shrink-0 items-center justify-center rounded-control text-muted hover:bg-surface hover:text-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      >
        <X aria-hidden className="size-4" />
      </button>
    </Card>
  );
}
