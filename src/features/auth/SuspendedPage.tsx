"use client";

/**
 * SCR-AUTH-010 `/suspended` (FE-FOUND-022): the backend refused a signed-in session because the account
 * was deactivated (`user_inactive`, simplejwt). Public — the session can't be used any more. The page
 * ends it (`auth/logout/` works for deactivated accounts, FBG-085) and drops what this tab still holds.
 * Signing in with a deactivated account is answered on the login page itself (403), whose message
 * also covers agents still waiting for approval. The backend gives no reason, so none is shown.
 */
import { useQueryClient } from "@tanstack/react-query";
import { MessageCircle } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { buttonClasses } from "@/components/ui/Button";
import { signOut } from "@/lib/session/use-session";
import { AuthShell } from "./parts";

/** Support's WhatsApp is the platform number (the same as the public pages); hidden when unset. */
const WHATSAPP = (process.env.NEXT_PUBLIC_WA_DEMO_NUMBER ?? "").replace(/\D/g, "");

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
      <p className="text-sm text-default">{WHATSAPP ? t("contact") : t("contactNoNumber")}</p>
      {WHATSAPP && (
        <a href={`https://wa.me/${WHATSAPP}`} target="_blank" rel="noopener noreferrer" className={buttonClasses("secondary", "md", "w-full")}>
          <MessageCircle aria-hidden className="size-4" />
          {t("whatsapp")}
        </a>
      )}
    </AuthShell>
  );
}
