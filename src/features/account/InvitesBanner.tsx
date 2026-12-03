"use client";

/**
 * FE-ACC-002 banner: shown in the workspace and legacy shells while the signed-in account has open
 * organization invites. "Later" hides it for this browser tab until a new invite arrives.
 */
import { Mail, X } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useMyInvites } from "./invites-api";

const DISMISS_KEY = "realtron_invites_dismissed";

function readDismissed(): string {
  try {
    return sessionStorage.getItem(DISMISS_KEY) ?? "";
  } catch {
    return "";
  }
}

export function InvitesBanner({ enabled = true }: { enabled?: boolean }) {
  const t = useTranslations("accountInvites.banner");
  const q = useMyInvites({ enabled });
  const [dismissed, setDismissed] = useState(readDismissed);
  const list = q.data ?? [];
  const ids = list.map((i) => i.id).sort((a, b) => a - b).join(",");
  if (!enabled || list.length === 0 || ids === dismissed) return null;
  const first = list[0]!;
  return (
    <div role="region" aria-label={t("label")} className="border-b border-info-border bg-info-subtle px-4 py-2.5 text-sm text-info-fg">
      <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-3 gap-y-2">
        <Mail aria-hidden className="size-4 shrink-0" />
        <p className="min-w-0 flex-1 text-default">
          {list.length === 1
            ? t.rich("one", { org: () => <bdi className="font-semibold">{first.organization_name}</bdi> })
            : t("many", { count: list.length })}
        </p>
        <Link
          href="/account/invites"
          className="rounded-control font-medium text-[var(--ds-brand-fg)] underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          {t("review")}
        </Link>
        <button
          type="button"
          aria-label={t("later")}
          onClick={() => {
            try {
              sessionStorage.setItem(DISMISS_KEY, ids);
            } catch {
              /* private mode: hide for this render only */
            }
            setDismissed(ids);
          }}
          className="-me-1 inline-flex size-7 items-center justify-center rounded-control text-muted hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          <X aria-hidden className="size-4" />
        </button>
      </div>
    </div>
  );
}
