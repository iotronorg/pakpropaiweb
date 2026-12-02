"use client";

/**
 * Session bootstrap (FRONTEND_ARCHITECTURE §5.1, §6.1, §7.4).
 *
 *   const { data: session, isLoading } = useSession();
 *
 * Cached under ['session'] for 5 minutes. Refetch (invalidate) after login,
 * invite acceptance, org switch and profile save. Resolves to `null` when the
 * user is signed out.
 *
 * One `GET auth/me/` call carries the session bootstrap (FBG-001). Agent and
 * developer accounts also probe `agents/me/` to learn whether they have an
 * agent profile (not part of the bootstrap); the probe is best-effort: a
 * failure means "no profile", never a crash.
 */
import { useQuery, type QueryClient } from "@tanstack/react-query";
import type { AxiosInstance } from "axios";
import { api, logout } from "@/lib/api";
import { toApiError } from "@/lib/api/errors";
import { setActiveOrganization } from "@/lib/api/request-context";
import { useAuthStore } from "@/store/auth";
import { composeSession } from "./adapter";
import type { Session } from "./types";

export const SESSION_QUERY_KEY = ["session"] as const;
export const SESSION_STALE_TIME = 5 * 60_000;

type Json = Record<string, unknown>;

export async function fetchSession(client: Pick<AxiosInstance, "get"> = api): Promise<Session | null> {
  let me: Json;
  try {
    me = (await client.get("/auth/me/")).data as Json;
  } catch (error) {
    if (toApiError(error).kind === "unauthenticated") return null;
    throw error;
  }
  const hasAgentProfile =
    me.role === "agent" || me.role === "developer"
      ? await client.get("/agents/me/").then(
          () => true,
          () => false,
        )
      : false;
  return composeSession({ me, hasAgentProfile });
}

export function useSession() {
  return useQuery({
    queryKey: SESSION_QUERY_KEY,
    queryFn: () => fetchSession(),
    staleTime: SESSION_STALE_TIME,
    retry: (count, error) => toApiError(error).kind !== "unauthenticated" && count < 1,
  });
}

/**
 * Sign out: server logout (clears httpOnly cookies), then drop every trace of
 * the user in this tab — query cache, active org, legacy persisted store.
 * The caller navigates (to /login) afterwards.
 */
export async function signOut(queryClient: QueryClient): Promise<void> {
  try {
    await logout();
  } catch {
    /* proceed: cookies may already be gone */
  }
  queryClient.clear();
  setActiveOrganization(null);
  useAuthStore.getState().clearAuth();
}
