/**
 * RealtimeManager (FE-FOUND-017, FRONTEND_ARCHITECTURE §7.7).
 *
 * One socket per tab for the active organization: `ws/agent/org/{orgId}/`. The browser sends the
 * httpOnly `access_token` cookie on the upgrade (backend JWTAuthMiddleware), so no token is put in the
 * URL. In production that needs the API and the app on the same registrable domain (FBG-028).
 *
 * - Reconnects with exponential backoff, 1 s → 30 s, with jitter; at once when the browser comes back online.
 * - Sends `{"type":"ping"}` every 25 s; a socket that hears nothing for two beats is treated as dead.
 * - Any organization the person is an active member of is admitted (FBG-092, backend s48). A refusal is
 *   accepted and then closed with 4003, so the browser fires `onopen` first: a socket counts as connected
 *   only when the server says something (`connected` arrives right after accept; a ping is sent on open as
 *   a fallback). Close 4003 stops for good: status `unavailable`.
 * - A missing or expired cookie (4001) is refused by the middleware before accept, which the browser
 *   reports as a plain 1006, the same as "server down". So until a socket has been confirmed once,
 *   failures stay quiet (`connecting`) and after `giveUpAfter` in a row the manager stops (`unavailable`)
 *   — retried when the browser comes back online. Once confirmed, drops show `reconnecting` and retry
 *   forever.
 * - The cookie is read only on the upgrade and lasts 15 minutes, so each retry first runs `beforeRetry`
 *   (KI-FE-096): the workspace passes `ensureSignedIn`, which refreshes the cookie through the API client or,
 *   when the session has ended, waits until the person signs in again — then the socket reconnects at once.
 * - Events (`{type, org_id, at, data}`, API map §15.6) go to subscribers by type and to `"*"`.
 *   They are best effort, so subscribers also get a "reconnected" call to refetch what they show.
 */

export type RealtimeStatus =
  /** not started (or stopped) */
  | "idle"
  | "connecting"
  | "open"
  /** lost after being open; retrying */
  | "reconnecting"
  /** the browser is offline; waiting for it to come back */
  | "offline"
  /** the server refused (4003), or never accepted a connection; not retrying */
  | "unavailable";

export type RealtimeEvent = {
  type: string;
  org_id?: string | null;
  at?: string;
  data?: Record<string, unknown>;
};

type Listener = (event: RealtimeEvent) => void;

type SocketLike = {
  readyState: number;
  send(data: string): void;
  close(code?: number, reason?: string): void;
  onopen: ((ev: unknown) => void) | null;
  onclose: ((ev: { code: number }) => void) | null;
  onerror: ((ev: unknown) => void) | null;
  onmessage: ((ev: { data: unknown }) => void) | null;
};

export type RealtimeOptions = {
  url: string;
  createSocket?: (url: string) => SocketLike;
  random?: () => number;
  heartbeatMs?: number;
  minDelayMs?: number;
  maxDelayMs?: number;
  /** window-like target for online/offline events; null in non-browser environments */
  target?: Pick<Window, "addEventListener" | "removeEventListener"> | null;
  isOnline?: () => boolean;
  /** failed attempts in a row, before any socket opened, after which the manager stops */
  giveUpAfter?: number;
  /** Runs after the backoff delay, before each retry (not the first connection); the retry waits for it. */
  beforeRetry?: () => Promise<unknown>;
};

const OPEN = 1;
/** Close codes from apps/whatsapp/{middleware,consumers}.py */
export const CLOSE_UNAUTHENTICATED = 4001;
export const CLOSE_FORBIDDEN = 4003;

/** `wss://api.example.com` from NEXT_PUBLIC_WS_URL, else the API URL's origin with a ws scheme. */
export function realtimeBase(env: { NEXT_PUBLIC_WS_URL?: string; NEXT_PUBLIC_API_URL?: string } = {
  NEXT_PUBLIC_WS_URL: process.env.NEXT_PUBLIC_WS_URL,
  NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL,
}): string {
  if (env.NEXT_PUBLIC_WS_URL) return env.NEXT_PUBLIC_WS_URL.replace(/\/+$/, "");
  const api = new URL(env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1");
  return `${api.protocol === "https:" ? "wss:" : "ws:"}//${api.host}`;
}

export function orgRoomUrl(orgId: string, base = realtimeBase()): string {
  return `${base}/ws/agent/org/${encodeURIComponent(orgId)}/`;
}

/** Delay before reconnect attempt `attempt` (0-based): half fixed, half random, capped. */
export function backoffDelay(attempt: number, random: () => number = Math.random, min = 1000, max = 30_000): number {
  const ceiling = Math.min(max, min * 2 ** attempt);
  return Math.round(ceiling / 2 + random() * (ceiling / 2));
}

export class RealtimeManager {
  private readonly opts: Required<Omit<RealtimeOptions, "target" | "beforeRetry">> &
    Pick<RealtimeOptions, "target" | "beforeRetry">;
  private socket: SocketLike | null = null;
  private _status: RealtimeStatus = "idle";
  private attempt = 0;
  /** a socket has been confirmed by the server at least once since start() */
  private wasOpen = false;
  /** the current socket has been confirmed (it opened and the server sent something) */
  private confirmed = false;
  private running = false;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  /** bumped to cancel a retry that is waiting for `beforeRetry` */
  private retryRun = 0;
  private beatTimer: ReturnType<typeof setInterval> | null = null;
  private lastHeard = 0;
  /** `unavailable` because handshakes kept failing (not a 4003): coming back online tries again */
  private gaveUp = false;
  private readonly listeners = new Map<string, Set<Listener>>();
  private readonly statusListeners = new Set<() => void>();
  private readonly reconnectListeners = new Set<() => void>();

  constructor(options: RealtimeOptions) {
    const browser = typeof window !== "undefined";
    this.opts = {
      createSocket: (url) => new WebSocket(url) as unknown as SocketLike,
      random: Math.random,
      heartbeatMs: 25_000,
      minDelayMs: 1000,
      maxDelayMs: 30_000,
      target: browser ? window : null,
      isOnline: () => (typeof navigator === "undefined" ? true : navigator.onLine !== false),
      giveUpAfter: 4,
      ...options,
    };
  }

  get status(): RealtimeStatus {
    return this._status;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.opts.target?.addEventListener("online", this.handleOnline);
    this.opts.target?.addEventListener("offline", this.handleOffline);
    if (this.opts.isOnline()) this.open();
    else this.setStatus("offline");
  }

  stop(): void {
    this.running = false;
    this.opts.target?.removeEventListener("online", this.handleOnline);
    this.opts.target?.removeEventListener("offline", this.handleOffline);
    this.clearTimers();
    this.dropSocket();
    this.attempt = 0;
    this.wasOpen = false;
    this.confirmed = false;
    this.gaveUp = false;
    this.setStatus("idle");
  }

  /** Subscribe to one event type, or `"*"` for all. Returns the unsubscribe function. */
  on(type: string, listener: Listener): () => void {
    let set = this.listeners.get(type);
    if (!set) this.listeners.set(type, (set = new Set()));
    set.add(listener);
    return () => set!.delete(listener);
  }

  /** Called each time the socket opens again after having been open: refetch what may have been missed. */
  onReconnect(listener: () => void): () => void {
    this.reconnectListeners.add(listener);
    return () => this.reconnectListeners.delete(listener);
  }

  subscribeStatus(listener: () => void): () => void {
    this.statusListeners.add(listener);
    return () => this.statusListeners.delete(listener);
  }

  /** Sends on a confirmed socket only (never into a room that is about to be refused); false otherwise. */
  send(message: Record<string, unknown>): boolean {
    if (!this.socket || !this.confirmed || this.socket.readyState !== OPEN) return false;
    this.socket.send(JSON.stringify(message));
    return true;
  }

  // ── internals ───────────────────────────────────────────────────────────

  private setStatus(next: RealtimeStatus) {
    if (next === this._status) return;
    this._status = next;
    this.statusListeners.forEach((l) => l());
  }

  private open() {
    this.clearTimers();
    this.dropSocket();
    this.setStatus(this.wasOpen ? "reconnecting" : "connecting");
    let socket: SocketLike;
    try {
      socket = this.opts.createSocket(this.opts.url);
    } catch {
      this.scheduleRetry();
      return;
    }
    this.socket = socket;
    this.confirmed = false;
    socket.onopen = () => {
      if (this.socket !== socket) return;
      // Not "open" yet: a refused room is accepted too, then closed with 4003 (FBG-092).
      this.lastHeard = Date.now();
      this.beatTimer = setInterval(this.beat, this.opts.heartbeatMs);
      try {
        socket.send(JSON.stringify({ type: "ping" }));
      } catch {
        /* closing: onclose follows */
      }
    };
    socket.onmessage = (ev) => {
      if (this.socket !== socket) return;
      this.lastHeard = Date.now();
      if (!this.confirmed) this.confirm();
      if (typeof ev.data !== "string") return;
      let event: unknown;
      try {
        event = JSON.parse(ev.data);
      } catch {
        return;
      }
      if (!event || typeof event !== "object" || typeof (event as RealtimeEvent).type !== "string") return;
      const e = event as RealtimeEvent;
      if (e.type === "pong") return;
      this.listeners.get(e.type)?.forEach((l) => l(e));
      this.listeners.get("*")?.forEach((l) => l(e));
    };
    socket.onerror = () => {
      /* onclose follows */
    };
    socket.onclose = (ev) => {
      if (this.socket !== socket) return;
      this.socket = null;
      this.clearTimers();
      if (!this.running) return;
      if (ev.code === CLOSE_FORBIDDEN) {
        this.setStatus("unavailable");
        return;
      }
      if (!this.opts.isOnline()) {
        this.setStatus("offline");
        return;
      }
      this.scheduleRetry();
    };
  }

  /** The server spoke on the current socket: it was admitted. */
  private confirm() {
    this.confirmed = true;
    const reconnected = this.wasOpen;
    this.wasOpen = true;
    this.attempt = 0;
    this.setStatus("open");
    if (reconnected) this.reconnectListeners.forEach((l) => l());
  }

  private scheduleRetry() {
    if (!this.wasOpen && this.attempt + 1 >= this.opts.giveUpAfter) {
      this.gaveUp = true;
      this.setStatus("unavailable");
      return;
    }
    this.setStatus(this.wasOpen ? "reconnecting" : "connecting");
    const delay = backoffDelay(this.attempt, this.opts.random, this.opts.minDelayMs, this.opts.maxDelayMs);
    this.attempt += 1;
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      if (!this.running) return;
      const before = this.opts.beforeRetry;
      if (!before) return this.open();
      const run = ++this.retryRun;
      const go = () => {
        if (this.running && run === this.retryRun) this.open();
      };
      before().then(go, go);
    }, delay);
  }

  private beat = () => {
    if (!this.socket || this.socket.readyState !== OPEN) return;
    if (Date.now() - this.lastHeard > this.opts.heartbeatMs * 2) {
      // Silent for two beats: the connection is gone even if the browser hasn't noticed.
      const dead = this.socket;
      this.socket = null;
      this.clearTimers();
      try {
        dead.close();
      } catch {
        /* already closed */
      }
      this.scheduleRetry();
      return;
    }
    this.socket.send(JSON.stringify({ type: "ping" }));
  };

  private handleOnline = () => {
    if (!this.running || (this._status === "unavailable" && !this.gaveUp)) return;
    this.gaveUp = false;
    this.attempt = 0;
    this.open();
  };

  private handleOffline = () => {
    if (!this.running || (this._status === "unavailable" && !this.gaveUp)) return;
    this.clearTimers();
    this.dropSocket();
    this.setStatus("offline");
  };

  private clearTimers() {
    this.retryRun += 1;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    if (this.beatTimer) clearInterval(this.beatTimer);
    this.retryTimer = null;
    this.beatTimer = null;
  }

  private dropSocket() {
    const s = this.socket;
    this.socket = null;
    if (!s) return;
    s.onopen = s.onmessage = s.onerror = s.onclose = null;
    try {
      s.close(1000);
    } catch {
      /* ignore */
    }
  }
}
