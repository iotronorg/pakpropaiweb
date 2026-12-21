"use client";

/**
 * Realtime in the organization workspace (FE-FOUND-017). Mounted by OrgWorkspaceGuard for the route
 * organization — any organization the person is an active member of (FBG-092). A refused room closes with 4003 and the manager stops quietly. Turn off
 * everywhere with NEXT_PUBLIC_REALTIME=off (deployments where `/ws/` is not routed yet; Jest).
 */
import { useQueryClient } from "@tanstack/react-query";
import { createContext, useCallback, useContext, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import { orgRoomUrl, RealtimeManager, type RealtimeEvent, type RealtimeStatus } from "./manager";
import { keysForEvent, liveKeys } from "./routes";
import { ensureSignedIn } from "./session";

const Ctx = createContext<RealtimeManager | null>(null);

/** Events arriving within this window are refetched together (a burst of messages → one refetch). */
const COALESCE_MS = 250;

export function realtimeEnabled(): boolean {
  return process.env.NEXT_PUBLIC_REALTIME !== "off" && typeof WebSocket !== "undefined";
}

export function RealtimeProvider({ orgId, enabled = true, children }: { orgId: string; enabled?: boolean; children: ReactNode }) {
  const qc = useQueryClient();
  const [manager, setManager] = useState<RealtimeManager | null>(null);
  const pending = useRef(new Map<string, readonly unknown[]>());
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!enabled || !realtimeEnabled()) return;
    // Each retry first makes sure the cookie is fresh, or waits for a new sign-in (KI-FE-096).
    const m = new RealtimeManager({ url: orgRoomUrl(orgId), beforeRetry: ensureSignedIn });
    const queue = pending.current;

    const flush = () => {
      timer.current = null;
      const keys = [...queue.values()];
      queue.clear();
      for (const queryKey of keys) void qc.invalidateQueries({ queryKey });
    };
    const enqueue = (keys: readonly (readonly unknown[])[]) => {
      if (!keys.length) return;
      for (const k of keys) queue.set(JSON.stringify(k), k);
      timer.current ??= setTimeout(flush, COALESCE_MS);
    };

    const offEvent = m.on("*", (e) => enqueue(keysForEvent(orgId, e)));
    const offReconnect = m.onReconnect(() => enqueue(liveKeys(orgId)));
    m.start();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the manager is created here, after mount, and handed to subscribers
    setManager(m);
    return () => {
      offEvent();
      offReconnect();
      m.stop();
      if (timer.current) clearTimeout(timer.current);
      timer.current = null;
      queue.clear();
      setManager(null);
    };
  }, [orgId, enabled, qc]);

  return <Ctx.Provider value={manager}>{children}</Ctx.Provider>;
}

const noop = () => () => {};

/** `idle` outside the workspace or when realtime is off. */
export function useRealtimeStatus(): RealtimeStatus {
  const m = useContext(Ctx);
  return useSyncExternalStore(
    m ? (l) => m.subscribeStatus(l) : noop,
    () => m?.status ?? "idle",
    () => "idle",
  );
}

/** Send a message on the organization's socket: false when there is none (realtime off, not connected). */
export function useRealtimeSend(): (message: Record<string, unknown>) => boolean {
  const m = useContext(Ctx);
  return useCallback((message: Record<string, unknown>) => m?.send(message) ?? false, [m]);
}

/** Run `handler` for each event of `type` (or `"*"`) while mounted. */
export function useRealtimeEvent(type: string, handler: (event: RealtimeEvent) => void) {
  const m = useContext(Ctx);
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  });
  useEffect(() => (m ? m.on(type, (e) => latest.current(e)) : undefined), [m, type]);
}
