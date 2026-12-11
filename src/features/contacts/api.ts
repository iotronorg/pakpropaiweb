"use client";

/**
 * FE-CRM-015/016 Contacts — `leads/contacts/…` (pakpropai@6b40a04 apps/leads/contacts.py). A contact is one person
 * as this organization knows them: all their leads here, what was said, a name and tags of the organization's own.
 *
 *   GET   leads/contacts/?search&tag&limit&offset   {organization, count, results}; newest lead first. `search`: part
 *                                                   of the name, or of the phone from 4 digits; `tag`: exact
 *   GET   leads/contacts/{user_id}/                 the person and their leads; 404 when none is the caller's
 *   PATCH leads/contacts/{user_id}/ {name?, tags?}  staff; `name: ""` goes back to the person's own; 400 {name|tags}
 *   GET   leads/contacts/{user_id}/messages/        see `useContactMessages` in features/inbox
 * The caller's leads decide who is listed: staff the organization's, agents their own.
 * The keys sit under "leads", so live updates refresh them.
 */
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { adaptLimitOffset, type Page } from "@/lib/api/pagination";
import { orgKey } from "@/lib/api/query-keys";
import type { WorkspaceOrgId } from "@/lib/session/types";
import type { Stage } from "@/features/leads";
import { toApiError } from "@/lib/api/errors";

export const CONTACTS_PAGE_SIZE = 25;
/** `contacts.py` MAX_TAGS, MAX_TAG; `annotate` name length; the list view's cut of `search`. */
export const MAX_TAGS = 20;
export const MAX_TAG = 40;
export const MAX_NAME = 100;

export type ContactRow = {
  /** The person's account id. */
  id: string;
  /** null: added by the team and never in touch themselves, or no name given. */
  name: string | null;
  /** null when they don't share it (`contact_withheld`). */
  phone: string | null;
  contact_withheld: boolean;
  tags: string[];
  leads: number;
  open_leads: number;
  last_lead_at: string;
  /** The team's last message, not the person's. */
  last_contacted_at: string | null;
  /** Backend session 51 (FBG-155): the newest message with them; absent on an older backend. */
  last_message_at?: string | null;
};

export type ContactLead = {
  id: string;
  intent: string | null;
  status: string;
  stage: Stage | null;
  routing_state: string | null;
  score: number | null;
  location_interest: string | null;
  budget_min: number | string | null;
  budget_max: number | string | null;
  budget_currency: string | null;
  source: string | null;
  assigned_agent_id: number | null;
  assigned_agent_name: string | null;
  last_contacted_at: string | null;
  created_at: string;
};

export type Contact = {
  id: string;
  name: string | null;
  account_name: string | null;
  phone: string | null;
  contact_withheld: boolean;
  tags: string[];
  /** They have a WhatsApp chat with the organization's number. */
  whatsapp: boolean;
  leads: ContactLead[];
};

export type ContactQuery = { search: string; tag: string; page: number };

const listKey = (orgId: WorkspaceOrgId) => orgKey(orgId, "leads", "contacts", "list");
const detailKey = (orgId: WorkspaceOrgId, id: string) => orgKey(orgId, "leads", "contacts", "detail", id);
const one = (id: string) => `/leads/contacts/${encodeURIComponent(id)}/`;

export const contactHref = (orgId: string, id: string) => `/w/${orgId}/contacts/${encodeURIComponent(id)}`;

export function useContacts(orgId: WorkspaceOrgId, { search, tag, page }: ContactQuery) {
  const offset = (page - 1) * CONTACTS_PAGE_SIZE;
  return useQuery<Page<ContactRow>>({
    queryKey: [...listKey(orgId), search, tag, page],
    queryFn: ({ signal }) =>
      api
        .get<{ count: number; results: ContactRow[] }>("/leads/contacts/", {
          params: { ...(search && { search }), ...(tag && { tag }), limit: CONTACTS_PAGE_SIZE, offset },
          signal,
        })
        .then((r) => adaptLimitOffset(r.data, CONTACTS_PAGE_SIZE, offset)),
    placeholderData: keepPreviousData,
    staleTime: 30_000,
  });
}

/**
 * The tags in use on the people this person sees, most used first (backend session 51, FBG-155). Null when the
 * backend has no such list (older than session 51): the page then lets a tag be chosen from a row only.
 */
export function useContactTags(orgId: WorkspaceOrgId) {
  return useQuery<Array<{ tag: string; contacts: number }> | null>({
    // Under the list key, so a tag change on a person refreshes it too.
    queryKey: [...listKey(orgId), "tags"],
    queryFn: ({ signal }) =>
      api
        .get<Array<{ tag: string; contacts: number }>>("/leads/contacts/tags/", { signal })
        .then((r) => r.data)
        .catch((e: unknown) => {
          if (toApiError(e).status === 404) return null;
          throw e;
        }),
    staleTime: 60_000,
  });
}

export function useContact(orgId: WorkspaceOrgId, id: string) {
  return useQuery<Contact>({
    queryKey: detailKey(orgId, id),
    queryFn: ({ signal }) => api.get<Contact>(one(id), { signal }).then((r) => r.data),
    staleTime: 30_000,
  });
}

export function useUpdateContact(orgId: WorkspaceOrgId, id: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (changes: { name?: string; tags?: string[] }) => api.patch<Contact>(one(id), changes).then((r) => r.data),
    onSuccess: (contact) => {
      qc.setQueryData(detailKey(orgId, id), contact);
      return qc.invalidateQueries({ queryKey: listKey(orgId) });
    },
  });
}
