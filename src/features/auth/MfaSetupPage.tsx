"use client";

/**
 * SCR-ACC-004 set up an authenticator, signed in (FE-AUTH-003) at /account/security/mfa/setup. After the
 * first code the backend revokes every other session and sets new cookies, so the session and status are
 * refreshed before returning to Security.
 */
import { useQueryClient } from "@tanstack/react-query";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useState, type ReactNode } from "react";
import { Alert } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { SESSION_QUERY_KEY, useSession } from "@/lib/session/use-session";
import { EnrolFlow } from "./EnrolFlow";
import { MFA_STATUS_KEY } from "./mfa-api";

export function AccountSubPage({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  const t = useTranslations("mfaSetup");
  return (
    <div className="mx-auto max-w-2xl space-y-4 p-4 md:p-6">
      <Link
        href="/account/security"
        className="inline-flex items-center gap-1 rounded-control text-sm text-muted hover:text-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      >
        <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
        {t("backToSecurity")}
      </Link>
      <header>
        <h1 className="text-2xl font-semibold text-default">{title}</h1>
        <p className="mt-1 text-sm text-muted">{subtitle}</p>
      </header>
      {children}
    </div>
  );
}

export function MfaSetupPage() {
  const t = useTranslations("mfaSetup");
  const router = useRouter();
  const qc = useQueryClient();
  const toast = useToast();
  const { data: session } = useSession();
  // Asked once: confirming turns two-step on, so a session refetch (e.g. coming back from a password manager)
  // would otherwise replace the recovery codes, shown only once, with "Already on" (UX-J12).
  const [alreadyOn, setAlreadyOn] = useState<boolean | null>(session ? !!session.mfaEnabled : null);
  if (!session) return null; // AccountShell renders pages only with a session
  if (alreadyOn === null) setAlreadyOn(!!session.mfaEnabled);
  return (
    <AccountSubPage title={t("title")} subtitle={t("subtitle")}>
      {(alreadyOn ?? session.mfaEnabled) ? (
        <Alert tone="info" title={t("alreadyOnTitle")}>
          {t("alreadyOnBody")}
        </Alert>
      ) : (
        <EnrolFlow
          account={session.user.email || session.user.phone}
          doneLabel={t("done")}
          onDone={() => {
            // Not awaited: Security reads `auth/mfa/` (refetched there); a slow session refetch mustn't hold the user here.
            void qc.invalidateQueries({ queryKey: SESSION_QUERY_KEY });
            void qc.invalidateQueries({ queryKey: MFA_STATUS_KEY });
            toast({ title: t("doneToast"), tone: "success" });
            router.push("/account/security");
          }}
        />
      )}
    </AccountSubPage>
  );
}
