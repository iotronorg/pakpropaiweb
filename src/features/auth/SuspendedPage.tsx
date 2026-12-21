"use client";

/**
 * SCR-AUTH-010 `/suspended` (FE-FOUND-022): the backend refused a signed-in session because the account
 * was deactivated (`user_inactive`, simplejwt). Public — the session can't be used any more. The page
 * ends it (`auth/logout/` works for deactivated accounts, FBG-085) and drops what this tab still holds.
 * Signing in with a deactivated account is answered on the login page itself (403), whose message
 * also covers agents still waiting for approval. The backend gives no reason, so none is shown.
 */
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { signOut } from "@/lib/session/use-session";
import { SUPPORT_WHATSAPP } from "@/lib/support";
import { AuthShell, SupportLink } from "./parts";

export function SuspendedPage() {
  const t = useTranslations("suspended");
  const queryClient = useQueryClient();

  useEffect(() => {
    void signOut(queryClient);
  }, [queryClient]);

  return (
    <AuthShell
      title={t("title")}
      subtitle={t("body")}
      footer={
        <Link href="/login" className="font-medium text-default underline underline-offset-2">
          {t("signIn")}
        </Link>
      }
    >
      <p className="text-sm text-default">{SUPPORT_WHATSAPP ? t("contact") : t("contactNoNumber")}</p>
      <SupportLink>{t("whatsapp")}</SupportLink>
    </AuthShell>
  );
}
