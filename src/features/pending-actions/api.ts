/**
 * What the AI assistant proposed to the signed-in person and waits for their yes (FE-AI-006). Contracts in
 * `apps/ai/pending_views.py` and `confirmation.py` @ 6b40a04:
 *
 *  GET  pending-actions/               the caller's own open ones, newest first, of every organization; they expire
 *                                      after 30 minutes. `prompt` is word for word what they were shown on WhatsApp
 *  POST pending-actions/{id}/confirm/  runs the stored action at most once → {action, message}; a 200 can say
 *                                      `status: "failed"`. 409 "This action is <status>.": resolved, replaced or
 *                                      expired — or `paused` (the AI is stopped), which leaves it open
 *  POST pending-actions/{id}/decline/  cancels it
 */
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { pendingActionsConfirmCreate, pendingActionsDeclineCreate, pendingActionsList } from "@/lib/api/generated/endpoints/pending-actions/pending-actions";
import type { PendingAction } from "@/lib/api/generated/model/pendingAction";
import { toApiError } from "@/lib/api/errors";
import { meKey } from "@/lib/api/query-keys";

const KEY = meKey("pending-actions");
const fetchOpen = (signal?: AbortSignal) => pendingActionsList(undefined, { signal }).then((p) => p.results);

/**
 * `poll`: where the cards are shown. The banner only looks again when the person comes back to the tab. A new one
 * also arrives with the personal live event `pending_action.created` (backend session 51, FBG-152) when the socket
 * is up (`lib/realtime/routes.ts`); the poll stays as the fallback.
 */
export function usePendingActions({ poll = false }: { poll?: boolean } = {}) {
  return useQuery({
    queryKey: KEY,
    queryFn: ({ signal }) => fetchOpen(signal),
    staleTime: poll ? 0 : 60_000,
    refetchInterval: poll ? 60_000 : false,
    refetchOnWindowFocus: true,
  });
}

/** How an answer ended. `open`: nothing was settled, the person can answer again. */
export type Outcome =
  | { kind: "done" | "failed"; message: string }
  | { kind: "declined" | "gone" | "unknown" }
  | { kind: "open"; reason: "paused" | "error"; error: unknown };

export async function answer(id: string, yes: boolean): Promise<Outcome> {
  try {
    if (!yes) {
      await pendingActionsDeclineCreate(id);
      return { kind: "declined" };
    }
    const { action, message } = await pendingActionsConfirmCreate(id);
    return { kind: action.status === "failed" ? "failed" : "done", message };
  } catch (error) {
    const e = toApiError(error);
    if (e.kind === "not_found") return { kind: "gone" };
    // The status is only in the sentence (FBG-152).
    if (e.kind === "conflict") return /\bpaused\b/.test(e.message) ? { kind: "open", reason: "paused", error } : { kind: "gone" };
    // No answer, or the server broke: it may have run. Once claimed it leaves the list, so the list tells.
    if (e.kind === "network" || e.kind === "server") {
      const open = await fetchOpen().catch(() => null);
      if (open && !open.some((a) => a.id === id)) return { kind: "unknown" };
    }
    return { kind: "open", reason: "error", error };
  }
}

/** After an answer anything may have changed (a viewing, an enquiry, a listing): everything on screen is read again. */
export function useRefreshAll() {
  const qc = useQueryClient();
  return () => void qc.invalidateQueries();
}

/** The prompt as the web shows it: the question, what would be done, without the "Reply YES" of WhatsApp. */
export function promptParts(prompt: string): { question: string; summary: string } {
  const [question = "", ...rest] = prompt.trim().replace(/\n+Reply \*YES\* to confirm or \*NO\* to cancel\.\s*$/, "").split(/\n\n/);
  return { question, summary: rest.join("\n\n") };
}

const TOOLS = [
  "list_property", "submit_listing", "connect_to_agent", "create_enquiry", "book_viewing", "cancel_viewing",
  "reschedule_viewing", "create_saved_search", "remember_preferences", "initiate_deal_lock", "generate_property_audit",
] as const;
export const toolKey = (a: PendingAction) => TOOLS.find((x) => x === a.tool) ?? "other";
