/**
 * Session end (SCR-AUTH-011, FE-AUTH-004). When the refresh is refused on a page that had a signed-in user,
 * requests wait here while one message is shown; after the same person signs in again they continue, so
 * nothing typed is lost. Kept outside React: the Axios interceptors use it.
 */
let userId: string | null = null;
let waiting: { promise: Promise<void>; resolve: () => void } | null = null;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

/** The session loaded: from now on an ended session shows the message. */
export function sessionStarted(id: string): void {
  userId = id;
}
/** Signed out on purpose: no message, plain redirects again. */
export function sessionClosed(): void {
  userId = null;
}
export const activeUserId = () => userId;

export const isExpired = () => waiting !== null;
export function subscribeExpiry(l: () => void): () => void {
  listeners.add(l);
  return () => listeners.delete(l);
}

/** Show the message (once) and wait for a new sign-in. */
export function waitForSignIn(): Promise<void> {
  if (!waiting) {
    let resolve = () => {};
    const promise = new Promise<void>((r) => (resolve = r));
    waiting = { promise, resolve };
    notify();
  }
  return waiting.promise;
}
export function signedInAgain(): void {
  const w = waiting;
  waiting = null;
  notify();
  w?.resolve();
}
