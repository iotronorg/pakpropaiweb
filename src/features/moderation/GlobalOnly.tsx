"use client";

/**
 * Duplicates and thread reports are for global moderators only (backend `IsGlobalModerator`; matrix
 * `moderation.duplicates` / `moderation.thread_reports` = N for market moderators). The shell has
 * already checked that the person moderates something.
 */
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { moderationScope } from "@/lib/permissions/capabilities";
import { useSession } from "@/lib/session/use-session";

export function GlobalOnly({ children }: { children: ReactNode }) {
  const t = useTranslations("moderation");
  const { data: session } = useSession();
  if (!session) return null;
  if (moderationScope(session) !== "*") {
    return (
      <div className="space-y-2">
        <h1 className="text-2xl font-semibold text-default">{t("global.title")}</h1>
        <p className="text-sm text-muted">{t("global.body")}</p>
      </div>
    );
  }
  return <>{children}</>;
}
