/**
 * Where you are signed in (FBG-080), against pakpropai@c045d69 apps/users/sessions.py:
 *
 *   GET    auth/sessions/        {results: [{id, device (user agent), ip, created_at, last_used_at, expires_at, current}]}
 *                                A sign-in from before this feature appears after its next token refresh.
 *   DELETE auth/sessions/        sign out everywhere except here → {ended}
 *   DELETE auth/sessions/{id}/   204; 404 when already ended
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";

export type SignedInSession = { id: string; device: string; ip: string | null; created_at: string; last_used_at: string; expires_at: string; current: boolean };

export const SESSIONS_KEY = ["auth", "sessions"] as const;

export function useSessions() {
  return useQuery({ queryKey: SESSIONS_KEY, queryFn: async () => (await api.get<{ results: SignedInSession[] }>("/auth/sessions/")).data.results });
}

/** End one session, or every other one when no id is given. */
export function useEndSession() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id?: string) => {
      await api.delete(id ? `/auth/sessions/${encodeURIComponent(id)}/` : "/auth/sessions/");
    },
    onSettled: () => qc.invalidateQueries({ queryKey: SESSIONS_KEY }),
  });
}

/** Browser and system from a user agent; null when not recognised. Order matters (Edge and Opera also say Chrome). */
export function deviceName(ua: string): { browser: string | null; system: string | null } {
  const pick = (list: ReadonlyArray<readonly [RegExp, string]>) => list.find(([re]) => re.test(ua))?.[1] ?? null;
  return {
    browser: pick([[/Edg(e|A|iOS)?\//, "Edge"], [/OPR\//, "Opera"], [/SamsungBrowser/, "Samsung Internet"], [/Firefox|FxiOS/, "Firefox"], [/Chrome|CriOS/, "Chrome"], [/Safari/, "Safari"]]),
    system: pick([[/iPhone/, "iPhone"], [/iPad/, "iPad"], [/Android/, "Android"], [/Windows/, "Windows"], [/CrOS/, "ChromeOS"], [/Mac OS X|Macintosh/, "Mac"], [/Linux/, "Linux"]]),
  };
}
