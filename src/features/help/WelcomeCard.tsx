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
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Surface";
import type { OrgRole } from "@/lib/session/types";
import { guideFor } from "./help-links";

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

export function WelcomeCard({ userId, orgId, role }: { userId: string; orgId: string; role: OrgRole | null }) {
  const t = useTranslations("help.welcome");
  const key = keyFor(userId, orgId);
  const dismissed = useSyncExternalStore(
    subscribe,
    () => hiddenThisView.has(key) || isDismissed(key),
    () => true,
  );
  if (dismissed) return null;
  const guide = guideFor(role);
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
        <p className="text-sm text-default">{t(`body.${guide}`)}</p>
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Link
            href={`/docs/${guide}`}
            target="_blank"
            rel="noopener noreferrer"
            className="rounded-control text-sm font-semibold text-brand-fg underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            {t("guide")}
          </Link>
          <Button variant="secondary" size="sm" onClick={dismiss}>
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
