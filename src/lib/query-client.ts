/**
 * The app's React Query client and what happens when the network fails (UX-J13).
 *
 * - A refresh that fails for a passing reason (no connection, a server fault, a rate limit) keeps what is on
 *   screen. React Query would mark the query as failed although its data is still there, and pages would swap a
 *   good list, or the form someone is filling in, for an error. The failure is kept in `refreshProblems`, which
 *   `ConnectionNote` shows with "Try again". A refusal (401, 403, 404…) still shows: access has changed.
 * - Writes are sent, or fail, at once (`networkMode: "always"`). By default one made offline waits without a
 *   word and is sent whenever the connection returns, or never if the tab is closed.
 * - Only a passing failure is worth a second try; asking again after a 403 or a 429 is not.
 */
import { QueryCache, QueryClient } from "@tanstack/react-query";
import { toApiError } from "@/lib/api/errors";

function isPassing(error: unknown): boolean {
  const { kind } = toApiError(error);
  return kind === "network" || kind === "server" || kind === "throttled";
}

/** Queries on screen whose last refresh failed (by hash); a small store for `useSyncExternalStore`. */
export function createRefreshProblems() {
  let hashes: ReadonlySet<string> = new Set();
  const listeners = new Set<() => void>();
  const set = (next: Set<string>) => {
    hashes = next;
    for (const l of listeners) l();
  };
  return {
    get: () => hashes,
    add(hash: string) {
      if (!hashes.has(hash)) set(new Set(hashes).add(hash));
    },
    remove(hash: string) {
      if (!hashes.has(hash)) return;
      const next = new Set(hashes);
      next.delete(hash);
      set(next);
    },
    subscribe(l: () => void) {
      listeners.add(l);
      return () => void listeners.delete(l);
    },
  };
}
export type RefreshProblems = ReturnType<typeof createRefreshProblems>;

const problemsOf = new WeakMap<QueryClient, RefreshProblems>();
const none = createRefreshProblems();
/** The failed refreshes of this client (none for a client not made here, as in most tests). */
export const refreshProblems = (client: QueryClient): RefreshProblems => problemsOf.get(client) ?? none;

export function createQueryClient(): QueryClient {
  const problems = createRefreshProblems();
  const queryCache = new QueryCache({
    onError(error, query) {
      if (query.state.data === undefined || !isPassing(error)) return;
      query.setState({ status: "success", error: null });
      if (query.isActive()) problems.add(query.queryHash);
    },
    onSuccess: (_data, query) => problems.remove(query.queryHash),
  });
  // A page that was left, or a query dropped at sign-out, has nothing to say any more.
  queryCache.subscribe((e) => {
    if (e.type === "removed" || (e.type === "observerRemoved" && !e.query.isActive())) problems.remove(e.query.queryHash);
  });
  const client = new QueryClient({
    queryCache,
    defaultOptions: {
      queries: {
        staleTime: 30_000,
        retry: (count, error) => {
          const { status } = toApiError(error);
          return count < 1 && !(status >= 400 && status < 500);
        },
      },
      mutations: { networkMode: "always" },
    },
  });
  problemsOf.set(client, problems);
  return client;
}

/** Ask again for everything whose refresh failed. */
export function retryRefreshes(client: QueryClient): Promise<unknown> {
  const hashes = refreshProblems(client).get();
  return client.refetchQueries({ predicate: (q) => hashes.has(q.queryHash) });
}
