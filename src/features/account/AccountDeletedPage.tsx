"use client";

/**
 * Shown after an account deletion request (FE-ACC-001) at /login/account-deleted. Public, because the session
 * is over; it also drops everything this tab still holds.
 */
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { Card } from "@/components/ui/Surface";
import { clearLocalSession } from "@/lib/session/use-session";

export function AccountDeletedPage() {
  const t = useTranslations("accountPrivacy.deleted");
  const queryClient = useQueryClient();

  useEffect(() => clearLocalSession(queryClient), [queryClient]);

  return (
    <main id="main-content" className="flex min-h-dvh items-center justify-center bg-canvas px-4 py-10">
      <Card className="w-full max-w-lg">
        <div className="space-y-4 p-5">
          <h1 className="text-2xl font-semibold text-default">{t("title")}</h1>
          <p className="text-sm text-default">{t("body")}</p>
          <Link href="/login" className="inline-block text-sm font-medium underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
            {t("signIn")}
          </Link>
        </div>
      </Card>
    </main>
  );
}
