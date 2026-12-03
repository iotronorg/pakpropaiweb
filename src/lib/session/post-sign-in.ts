"use client";

/**
 * Where a user goes once signed in (FE-AUTH-001, shared by /login and /login/mfa since FE-AUTH-002):
 * refresh the session bootstrap, then the `next` link, their workspace, their legacy dashboard, or — for an
 * account with none of those but open invites — the invitations (FE-ACC-002). "no-access" when nothing fits
 * (a WhatsApp-only client).
 */
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { fetchMyInvites } from "@/features/account/invites-api";
import { useAuthStore } from "@/store/auth";
import type { User } from "@/types";
import { roleHomePath } from "@/lib/utils";
import { fetchSession, SESSION_QUERY_KEY } from "./use-session";
import { loginDestination } from "./workspaces";

export function usePostSignIn() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const { setAuth } = useAuthStore();

  return async function afterSignIn(user: User, next: string | null): Promise<"redirected" | "no-access"> {
    // Client accounts have no legacy dashboard (so no legacy store), but they can be organization members
    // (FBG-001): the session decides where they go.
    if (user.role !== "client") setAuth(user);
    let session = null;
    try {
      queryClient.removeQueries({ queryKey: SESSION_QUERY_KEY });
      session = await queryClient.fetchQuery({ queryKey: SESSION_QUERY_KEY, queryFn: () => fetchSession() });
    } catch {
      // Session lookup failed: the legacy dashboard still works.
    }
    const destination = loginDestination(session, roleHomePath(user.role), next);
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
