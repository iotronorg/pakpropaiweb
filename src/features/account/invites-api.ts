"use client";

/**
 * FE-ACC-002 invitations (SCR-ACC-008) against pakpropai@b25ddb2 apps/organizations/views.py:
 *
 *   GET  organizations/invites/                 the caller's open invites (pending, not expired) — any account
 *   POST organizations/invites/{id}/accept/     → {invite, membership}; the membership carries no org id, the
 *                                               invite does (`organization_id`). 409 {detail, invite} when the
 *                                               inviter lost the right to grant the role (invite voided →
 *                                               revoked) or the invite is no longer open; 404 not the caller's.
 *   POST organizations/invites/{id}/decline/    → {invite, membership: null}
 *
 * Not organization-scoped: the X-Organization-ID header the workspace may add is ignored by these views.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { SESSION_QUERY_KEY, fetchSession } from "@/lib/session/use-session";
import type { Invite } from "@/features/team/api";

export type MyInvite = Invite;

export const MY_INVITES_KEY = ["account", "invites"] as const;

export const fetchMyInvites = () => api.get<MyInvite[]>("/organizations/invites/").then((r) => r.data);

export function useMyInvites({ enabled = true }: { enabled?: boolean } = {}) {
  return useQuery({
    queryKey: MY_INVITES_KEY,
    queryFn: fetchMyInvites,
    enabled,
    staleTime: 60_000,
  });
}

export function useRespondInvite() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, accept }: { id: number; accept: boolean }) =>
      api.post<{ invite: MyInvite; membership: unknown }>(`/organizations/invites/${id}/${accept ? "accept" : "decline"}/`).then((r) => r.data),
    onSuccess: async (data, { accept }) => {
      qc.setQueryData<MyInvite[]>(MY_INVITES_KEY, (list) => list?.filter((i) => i.id !== data.invite.id));
      void qc.invalidateQueries({ queryKey: MY_INVITES_KEY });
      // Awaited on purpose: the caller navigates into the new workspace next, and the workspace guard must
      // already see the membership (this page doesn't remount on a session change).
      if (accept) await qc.fetchQuery({ queryKey: SESSION_QUERY_KEY, queryFn: () => fetchSession(), staleTime: 0 });
    },
    // A voided/closed invite (409) disappears from the list on refetch.
    onError: () => void qc.invalidateQueries({ queryKey: MY_INVITES_KEY }),
  });
}
