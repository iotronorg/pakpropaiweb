"use client";

/**
 * Live suggestions while a person answers a WhatsApp chat (FE-AI-007). `ws/agent/copilot/session/{id}/`
 * (pakpropai@6b40a04 apps/whatsapp/{consumers,tasks,copilot_stream}.py):
 *
 *  - Cookie sign-in; only while the chat is taken over (else refused before accept: the browser sees a plain 1006).
 *    Connected, the backend prepares suggestions (an AI reply costs tokens) after each message from the client, so
 *    the socket is open only while the panel is. Nothing is sent on connect and pings aren't answered.
 *  - `{type: "copilot_update", recommendations: [{id, type, payload}]}` per client message, possibly empty.
 *    Read here: `ai_response` and `inventory_card`. Since backend session 51 (FBG-153) the reply is drafted from
 *    the client's message, with `alternatives` (no item when the model fails), and the cards are the organization's
 *    listings matching the chat's last search (`basis: conversation_search`; none without a search). An older
 *    backend sends a draft from what the message seems to be about and the three highest-scored listings whatever
 *    was asked (no `basis`) — the panel says which. Not read: `tax_sheet` and `doc_link`. *  - Each retry first makes sure the sign-in cookie is fresh, or waits for a new sign-in (KI-FE-096).
 */
import { useCallback, useEffect, useState } from "react";
import { backoffDelay, realtimeBase } from "@/lib/realtime/manager";
import { ensureSignedIn } from "@/lib/realtime/session";

export type CopilotStatus = "connecting" | "live" | "reconnecting" | "unavailable";
export type CopilotUpdate = {
  replies: string[];
  listings: Array<{ id: string; title: string }>;
  /** The listings match the chat's last search (backend s51); false: the highest‑scored, not chosen for the client. */
  matched: boolean;
};

/** Connections in a row that failed (a refusal looks like this) or didn't last, after which it stops trying. */
const GIVE_UP_AFTER = 4;
const LASTED_MS = 10_000;

const record = (v: unknown): Record<string, unknown> => (v && typeof v === "object" ? (v as Record<string, unknown>) : {});
const text = (v: unknown) => (typeof v === "string" ? v.trim() : "");

/** null: not an update. Anything in an unexpected shape is left out. */
export function readUpdate(raw: unknown): CopilotUpdate | null {
  let frame: Record<string, unknown>;
  try {
    frame = record(JSON.parse(String(raw)));
  } catch {
    return null;
  }
  if (frame.type !== "copilot_update" || !Array.isArray(frame.recommendations)) return null;
  const out: CopilotUpdate = { replies: [], listings: [], matched: false };
  for (const item of frame.recommendations.map(record)) {
    const p = record(item.payload);
    const reply = text(p.suggested_reply);
    const id = text(p.property_id);
    const title = text(p.title);
    if (item.type === "ai_response") {
      const alternatives = Array.isArray(p.alternatives) ? p.alternatives.map(text) : [];
      for (const r of [reply, ...alternatives]) if (r && !out.replies.includes(r)) out.replies.push(r);
    }
    if (item.type === "inventory_card" && id && title && !out.listings.some((l) => l.id === id)) {
      out.listings.push({ id, title });
      if (p.basis === "conversation_search") out.matched = true;
    }
  }
  return out;
}

/** Connected while mounted. `update`: what came for the client's newest message (null: nothing yet). */
export function useCopilot(sessionId: string): { status: CopilotStatus; update: CopilotUpdate | null; retry: () => void } {
  const [status, setStatus] = useState<CopilotStatus>("connecting");
  const [update, setUpdate] = useState<CopilotUpdate | null>(null);
  const [run, setRun] = useState(0);

  useEffect(() => {
    let socket: WebSocket | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let failures = 0;
    let liveSince: number | null = null;
    let stopped = false;
    const open = () => {
      socket = new WebSocket(`${realtimeBase()}/ws/agent/copilot/session/${encodeURIComponent(sessionId)}/`);
      socket.onopen = () => {
        liveSince = Date.now();
        setStatus("live");
      };
      socket.onmessage = (e) => {
        const next = readUpdate(e.data);
        if (next) setUpdate(next);
      };
      socket.onclose = () => {
        const lasted = liveSince !== null && Date.now() - liveSince > LASTED_MS;
        failures = lasted ? 1 : failures + 1;
        if (failures >= GIVE_UP_AFTER) return setStatus("unavailable");
        setStatus(liveSince !== null ? "reconnecting" : "connecting");
        liveSince = null;
        timer = setTimeout(() => {
          const go = () => {
            if (!stopped) open();
          };
          void ensureSignedIn().then(go, go);
        }, backoffDelay(failures - 1));
      };
    };
    open();
    return () => {
      stopped = true;
      clearTimeout(timer);
      if (!socket) return;
      // Detached first: closing must not schedule another connection.
      socket.onopen = socket.onmessage = socket.onclose = null;
      socket.close();
    };
  }, [sessionId, run]);

  const retry = useCallback(() => {
    setStatus("connecting");
    setRun((n) => n + 1);
  }, []);
  return { status, update, retry };
}
