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
 * agent profile (not part of the bootstrap); the probe is best-effort and never
 * a crash: a refusal means "no profile". When the server can't answer (QA-FE-008),
 * an agent account counts as having one, or a one-second fault would take an
 * agent's pages away until the session is read again.
 */
import { useQuery, type QueryClient } from "@tanstack/react-query";
import type { AxiosInstance } from "axios";
import { api, logout } from "@/lib/api";
import { toApiError } from "@/lib/api/errors";
import { setActiveOrganization } from "@/lib/api/request-context";
import { setTelemetryUser } from "@/lib/telemetry/user";
import { composeSession } from "./adapter";
import { announce } from "./cross-tab";
import { sessionClosed, sessionStarted } from "./expiry";
import type { Session } from "./types";

export const SESSION_QUERY_KEY = ["session"] as const;
export const SESSION_STALE_TIME = 5 * 60_000;

type Json = Record<string, unknown>;

export async function fetchSession(client: Pick<AxiosInstance, "get"> = api): Promise<Session | null> {
  let me: Json;
  try {
    me = (await client.get("/auth/me/")).data as Json;
  } catch (error) {
    if (toApiError(error).kind === "unauthenticated") {
      setTelemetryUser(null);
      return null;
    }
    throw error;
  }
  const hasAgentProfile =
    me.role === "agent" || me.role === "developer"
      ? await client.get("/agents/me/").then(
          () => true,
          (error) => me.role === "agent" && ["network", "server", "throttled"].includes(toApiError(error).kind),
        )
      : false;
  const session = composeSession({ me, hasAgentProfile });
  setTelemetryUser(session.user.id);
  sessionStarted(session.user.id);
  return session;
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
 * the user in this tab — query cache, active org, telemetry user.
 * The caller navigates (to /login) afterwards.
 */
export async function signOut(queryClient: QueryClient): Promise<void> {
  sessionClosed();
  try {
    await logout();
  } catch {
    /* proceed: cookies may already be gone */
  }
  clearLocalSession(queryClient);
  announce({ type: "signed-out" }); // QA-FE-004: the other tabs drop this person's data too
}

/** The browser side of signing out, without a server call (e.g. the account no longer exists). */
export function clearLocalSession(queryClient: QueryClient): void {
  sessionClosed();
  queryClient.clear();
  setActiveOrganization(null);
  setTelemetryUser(null);
}
