"use client";

/**
 * FE-CRM-018 duplicates of one organization (pakpropai apps/leads/{admin_views,merge}.py, FBG-161, FBG-162):
 *
 *   GET  leads/duplicates/   {count, results: [{normalized_phone, leads: [{id, phone, status, intent, created_at,
 *                            organization_id}]}]}; with X-Organization-ID and a `leads.merge` role only that
 *                            organization's leads, oldest first, without people who stopped sharing their number
 *   POST leads/merge/        {primary_id, secondary_id} → {primary_id, messages_transferred, transferred: counts}; 404 for a lead that is
 *                            not this organization's (or gone), 403 for other roles. Audited.
 *
 * What a merge does (FBG-162, backend session 53): everything of the other lead (messages, enquiries, visits, tasks,
 * offers, team notes, history, kept listings) moves to the lead that is kept, which also takes the higher score, and the
 * agent if it has none; then the other lead is deleted. Where both have an accepted offer on the same listing, the kept
 * lead's stands and the other is withdrawn: `transferred.offers_withdrawn`.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { leadsDuplicatesRetrieve, leadsMergeCreate } from "@/lib/api/generated/endpoints/leads/leads";
import type { DuplicateLead } from "@/lib/api/generated/model/duplicateLead";
import type { DuplicateLeadGroup } from "@/lib/api/generated/model/duplicateLeadGroup";
import { orgKey } from "@/lib/api/query-keys";
import type { WorkspaceOrgId } from "@/lib/session/types";
import { leadKeys } from "./api";

export type { DuplicateLead, DuplicateLeadGroup };

export function useDuplicates(orgId: WorkspaceOrgId) {
  return useQuery({
    // Under "leads": live lead updates refresh it.
    queryKey: [...leadKeys.all(orgId), "duplicates"],
    queryFn: ({ signal }) => leadsDuplicatesRetrieve({ signal }),
    staleTime: 30_000,
  });
}

export function useMergeLeads(orgId: WorkspaceOrgId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (v: { keep: string; drop: string }) => leadsMergeCreate({ primary_id: v.keep, secondary_id: v.drop }),
    onSuccess: (_r, { drop }) => {
      // Tasks, offers, calendar, inbox and the board all show leads. The deleted lead's own data is only marked
      // stale: the open dialog still watches it and would ask for a lead that is gone.
      void qc.invalidateQueries({ queryKey: orgKey(orgId), predicate: (q) => !q.queryKey.includes(drop) });
      void qc.invalidateQueries({ queryKey: orgKey(orgId), predicate: (q) => q.queryKey.includes(drop), refetchType: "none" });
    },
  });
}
