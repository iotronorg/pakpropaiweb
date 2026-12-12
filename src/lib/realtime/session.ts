/**
 * Before a socket tries again (KI-FE-096). The backend reads the `access_token` cookie only on the upgrade
 * (apps/whatsapp/middleware.py) and it lasts 15 minutes, while sockets don't go through the API client that
 * refreshes it. So a socket that drops on an idle page would retry with an expired cookie until some other
 * request happened to refresh it.
 *
 * One signed-in request through the shared client settles it: a 401 refreshes the cookie (single-flight);
 * a refused refresh waits for the person to sign in again (FE-ADR-041), so the socket reconnects the moment
 * they do. Offline or a server error: resolves anyway, and the socket is tried as before. Never rejects.
 */
import { getMe } from "@/lib/api";

export async function ensureSignedIn(): Promise<void> {
  try {
    await getMe();
  } catch {
    /* not a session problem the client can fix: try the socket anyway */
  }
}
