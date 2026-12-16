/**
 * Sign-in and sign-out reach every open tab (QA-FE-004).
 *
 * The auth cookies are shared by all tabs, but each tab keeps its own screens and query cache. Without this,
 * signing out in one tab left the others showing the previous person's leads and messages until they happened
 * to make a request; and signing in as someone else left them showing the old person's pages while sending the
 * new person's cookies.
 *
 *   signed out (on purpose)   other signed-in tabs drop their data and go to sign-in (or reload a public page)
 *   signed in as someone else other tabs reload, as the session-expired dialog already does
 *   signed in as the same one a tab waiting in the session-expired dialog continues at once
 *
 * BroadcastChannel only reaches same-origin tabs of this browser profile; where it is missing, tabs behave as
 * before (the dialog still catches the change at the next request or focus).
 */
import { worksSignedOut } from "./signed-out-pages";
import { activeUserId, isExpired, sessionClosed, signedInAgain } from "./expiry";

export const SESSION_CHANNEL = "realtron-session";

export type SessionMessage = { type: "signed-out" } | { type: "signed-in"; userId: string };
type Envelope = SessionMessage & { from: string };

/** This tab, so it ignores its own messages (a channel reaches every other channel object, its own tab's too). */
const TAB_ID = Math.random().toString(36).slice(2);

/** Full page loads; an object so tests can replace it. */
export const navigate = {
  to: (path: string) => window.location.assign(path),
  reload: () => window.location.reload(),
};

function channel(): BroadcastChannel | null {
  if (typeof window === "undefined" || typeof BroadcastChannel === "undefined") return null;
  try {
    return new BroadcastChannel(SESSION_CHANNEL);
  } catch {
    return null;
  }
}

/** Tell the other tabs. Never throws. */
export function announce(message: SessionMessage): void {
  const c = channel();
  if (!c) return;
  try {
    c.postMessage({ ...message, from: TAB_ID } satisfies Envelope);
  } catch {
    /* closed or not cloneable: the other tabs fall back to the dialog */
  } finally {
    c.close();
  }
}

function isMessage(v: unknown): v is SessionMessage {
  if (!v || typeof v !== "object") return false;
  const m = v as { type?: unknown; userId?: unknown };
  return m.type === "signed-out" || (m.type === "signed-in" && typeof m.userId === "string" && m.userId !== "");
}

/** What this tab does with another tab's message. Exported for tests. */
export function handleSessionMessage(message: unknown, clearLocal: () => void): void {
  if (!isMessage(message) || (message as Partial<Envelope>).from === TAB_ID) return;
  const mine = activeUserId();
  if (!mine) return; // this tab never loaded a session: nothing on screen to drop
  if (message.type === "signed-out") {
    sessionClosed();
    clearLocal();
    const { pathname, search } = window.location;
    if (worksSignedOut(pathname, search)) navigate.reload();
    else navigate.to(`/login?next=${encodeURIComponent(pathname + search)}`);
    return;
  }
  if (message.userId !== mine) {
    clearLocal();
    navigate.to("/");
  } else if (isExpired()) {
    signedInAgain();
  }
}

/** Listen for the other tabs; returns the unsubscribe. */
export function listenToOtherTabs(clearLocal: () => void): () => void {
  const c = channel();
  if (!c) return () => {};
  c.onmessage = (e: MessageEvent) => handleSessionMessage(e.data, clearLocal);
  return () => c.close();
}
