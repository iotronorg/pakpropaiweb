"use client";

/**
 * Interim content for /w/[orgId] until the app shell (FE-SHELL-001) and home
 * dashboard (FE-ORG-001) land. Not linked from anywhere yet; post-login routing
 * keeps using the legacy dashboards until then. States plainly what this is and
 * sends people to the screens that work today.
 */
import Link from "next/link";
import { useTranslations } from "next-intl";
import { orgColumnForRoute } from "@/lib/permissions/capabilities";
import { useSession } from "@/lib/session/use-session";
import { Alert } from "@/components/ui/Surface";
import { roleHomePath } from "@/lib/utils";

export function WorkspacePreview({ orgId }: { orgId: string }) {
  const t = useTranslations("workspace");
  const { data: session } = useSession();
  if (!session) return null; // the guard only renders this with a session

  const column = orgColumnForRoute(session, orgId);
  const org = session.memberships.find((m) => m.organization.id === orgId)?.organization;
  const legacyHome = roleHomePath(session.user.accountType);

  return (
    <main id="main-content" className="min-h-dvh bg-canvas">
      <div className="mx-auto max-w-[1440px] px-4 py-6 md:px-6">
        <h1 className="text-2xl font-semibold text-default">{t("preview.title", { org: org?.name || t(`kind.${orgId === "me" ? "personal" : "org"}`) })}</h1>
        {column && <p className="mt-1 text-sm text-muted">{t("preview.role", { role: t(`orgRole.${column}`) })}</p>}

        <div className="mt-6 flex max-w-[720px] flex-col gap-3">
          <Alert
            tone="info"
            title={t("preview.notice")}
            action={
              legacyHome !== "/login" ? (
                <Link
                  href={legacyHome}
                  className="inline-flex h-8 items-center rounded-control bg-brand-solid px-3 text-[13px] font-medium text-on-brand hover:bg-brand-solid-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                >
                  {t("preview.openDashboard")}
                </Link>
              ) : undefined
            }
          >
            {t("preview.noticeBody")}
          </Alert>
          {session.source === "adapter" && <Alert tone="warning" title={t("adapterWarning")} />}
        </div>
      </div>
    </main>
  );
}
