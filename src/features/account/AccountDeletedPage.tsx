"use client";

/**
 * Shown after an account deletion request (FE-ACC-001) at /login/account-deleted. Public, because the session
 * is over; it also drops everything this tab still holds. `?wait=1`: the backend couldn't clear its cookies.
 */
import { useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { Alert, Card } from "@/components/ui/Surface";
import { clearLocalSession } from "@/lib/session/use-session";

export function AccountDeletedPage() {
  const t = useTranslations("accountPrivacy.deleted");
  const queryClient = useQueryClient();
  const wait = useSearchParams().get("wait") === "1";

  useEffect(() => clearLocalSession(queryClient), [queryClient]);

  return (
    <main className="flex min-h-dvh items-center justify-center bg-canvas px-4 py-10">
      <Card className="w-full max-w-lg">
        <div className="space-y-4 p-5">
          <h1 className="text-2xl font-semibold text-default">{t("title")}</h1>
          <p className="text-sm text-default">{t("body")}</p>
          {wait && <Alert tone="info" title={t("waitTitle")}>{t("wait")}</Alert>}
          <Link href="/login" className="inline-block text-sm font-medium underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
            {t("signIn")}
          </Link>
        </div>
      </Card>
    </main>
  );
}
