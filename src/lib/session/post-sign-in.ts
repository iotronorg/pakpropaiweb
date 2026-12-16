"use client";

/**
 * Where a user goes once signed in (FE-AUTH-001, shared by /login and /login/mfa since FE-AUTH-002):
 * refresh the session bootstrap, then the `next` link, their workspace, their legacy dashboard, or — for an
 * account with none of those but open invites — the invitations (FE-ACC-002). "no-access" when nothing fits
 * (a WhatsApp-only client).
 *
 * FE-ACC-001: when the account has a saved language (`locale`) that differs from this browser's locale
 * cookie, the cookie is set and the destination opened with a full page load, so the messages and text
 * direction switch (a client navigation would keep the old ones).
 */
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { fetchMyInvites } from "@/features/account/invites-api";
import type { User } from "@/types";
import { roleHomePath } from "@/lib/utils";
import { fetchSession, SESSION_QUERY_KEY } from "./use-session";
import { loginDestination } from "./workspaces";
import { announce } from "./cross-tab";
import { LOCALE_COOKIE, locales, type Locale } from "@/i18n/config";
import { readCookie } from "@/lib/api/interceptors";

/** The account's saved language when the browser shows another one, else null. */
export function localeToApply(saved: string | null | undefined, cookie: string | null): Locale | null {
  if (!saved || !(locales as readonly string[]).includes(saved)) return null;
  return saved === (cookie ?? "en") ? null : (saved as Locale);
}

export function usePostSignIn() {
  const router = useRouter();
  const queryClient = useQueryClient();

  return async function afterSignIn(user: User, next: string | null): Promise<"redirected" | "no-access"> {
    let session = null;
    try {
      queryClient.removeQueries({ queryKey: SESSION_QUERY_KEY });
      session = await queryClient.fetchQuery({ queryKey: SESSION_QUERY_KEY, queryFn: () => fetchSession() });
      if (session) announce({ type: "signed-in", userId: session.user.id }); // QA-FE-004
    } catch {
      // Session lookup failed: the legacy dashboard still works.
    }
    const destination = loginDestination(session, roleHomePath(user.role), next);
    const lang = localeToApply(session?.locale, readCookie(LOCALE_COOKIE));
    if (lang && destination !== "/login") {
      document.cookie = `${LOCALE_COOKIE}=${lang};path=/;max-age=${60 * 60 * 24 * 365};SameSite=Lax`;
      window.location.assign(destination);
      return "redirected";
    }
    if (destination === "/login") {
      const invites = await fetchMyInvites().catch(() => []);
      if (invites.length === 0) return "no-access";
      router.replace("/account/invites");
      return "redirected";
    }
    router.replace(destination);
    return "redirected";
  };
}
