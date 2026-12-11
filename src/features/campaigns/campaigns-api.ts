"use client";

/**
 * FE-CAMP-001 campaigns in the workspace (SCR-ORG-096…098) against pakpropai apps/campaigns/views.py after
 * backend session 58 (FBG-171). Every call acts for the active organization (X-Organization-ID) and needs
 * owner or org admin (`campaigns.manage`); anyone else gets 403 `campaigns.forbidden`.
 *
 *   GET    campaigns/?status&page          20 a page, newest first
 *   POST   campaigns/                       {name, audience_filter, meta_template_name, meta_template_language,
 *                                           meta_template_components, messaging_tier, budget_min, budget_max,
 *                                           area_interest} → draft
 *   GET    campaigns/{id}/   PATCH (draft or scheduled; 400 campaigns.not_editable)
 *   DELETE campaigns/{id}/                  draft or cancelled; 400 campaigns.not_deletable
 *   POST   campaigns/{id}/send/             draft or scheduled → sending; 400 campaigns.not_sendable;
 *                                           409 whatsapp.not_configured (no WhatsApp number of its own)
 *   POST   campaigns/{id}/schedule/         {scheduled_at} draft → scheduled; 400 campaigns.not_schedulable |
 *                                           schedule_required | schedule_invalid | schedule_past
 *   POST   campaigns/{id}/cancel/           scheduled → cancelled; 400 campaigns.not_cancellable
 *   GET    campaigns/{id}/progress/         {total, sent, failed, pending, pct_complete}
 *   GET    campaigns/templates/             the organization's Meta-approved templates (marketing included)
 *
 * Audience: the backend sends only to leads that may be contacted and skips anyone who sent STOP, at list
 * time and again at each send. Messages go out as an approved template (WhatsApp requires one for messages
 * the business starts); free-text campaigns from the old page are shown but not created here.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import {
  campaignsCancelCreate,
  campaignsCreate,
  campaignsDestroy,
  campaignsList,
  campaignsPartialUpdate,
  campaignsProgressRetrieve,
  campaignsRetrieve,
  campaignsScheduleCreate,
  campaignsSendCreate,
  campaignsTemplatesList,
} from "@/lib/api/generated/endpoints/campaigns/campaigns";
import type { AudienceFilterEnum, Campaign, CampaignProgress, CampaignRequest, CampaignTemplate } from "@/lib/api/generated/model";
import { orgKey } from "@/lib/api/query-keys";
import type { WorkspaceOrgId } from "@/lib/session/types";

export type { Campaign, CampaignProgress, CampaignTemplate };

export const CAMPAIGN_STATUSES = ["draft", "scheduled", "sending", "sent", "cancelled", "failed"] as const;
export type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number];
export const AUDIENCES = ["all", "new", "warm", "qualified", "cold", "buy", "sell", "rent", "invest"] as const satisfies readonly AudienceFilterEnum[];
export type Audience = (typeof AUDIENCES)[number];
export const TIERS = [1, 2, 3] as const;
export const PAGE_SIZE = 20;
export const NAME_MAX = 200;
export const AREA_MAX = 100;
export const VALUE_MAX = 200;
export const MAX_VALUES = 10;
/** While a campaign is sending, its counts are read again this often. */
export const PROGRESS_POLL_MS = 3000;

export const campaignKeys = {
  all: (orgId: WorkspaceOrgId) => orgKey(orgId, "campaigns"),
  list: (orgId: WorkspaceOrgId, status: string, page: number) => orgKey(orgId, "campaigns", "list", status, page),
  detail: (orgId: WorkspaceOrgId, id: string) => orgKey(orgId, "campaigns", "detail", id),
  progress: (orgId: WorkspaceOrgId, id: string) => orgKey(orgId, "campaigns", "progress", id),
  templates: (orgId: WorkspaceOrgId) => orgKey(orgId, "campaigns", "templates"),
};

export function useCampaigns(orgId: WorkspaceOrgId, status: CampaignStatus | null, page: number) {
  return useQuery({
    queryKey: campaignKeys.list(orgId, status ?? "", page),
    queryFn: ({ signal }) => campaignsList({ page, ...(status && { status }) }, { signal }),
    placeholderData: (prev) => prev,
  });
}

export function useCampaign(orgId: WorkspaceOrgId, id: string) {
  return useQuery({
    queryKey: campaignKeys.detail(orgId, id),
    queryFn: ({ signal }) => campaignsRetrieve(encodeURIComponent(id), { signal }),
    // A campaign that is sending finishes on the server: read it again until it does.
    refetchInterval: (q) => (q.state.data?.status === "sending" ? PROGRESS_POLL_MS : false),
  });
}

export function useProgress(orgId: WorkspaceOrgId, id: string, sending: boolean) {
  return useQuery({
    queryKey: campaignKeys.progress(orgId, id),
    queryFn: ({ signal }) => campaignsProgressRetrieve(encodeURIComponent(id), { signal }),
    refetchInterval: sending ? PROGRESS_POLL_MS : false,
  });
}

export function useCampaignTemplates(orgId: WorkspaceOrgId) {
  return useQuery({
    queryKey: campaignKeys.templates(orgId),
    queryFn: ({ signal }) => campaignsTemplatesList({ signal }),
    staleTime: 5 * 60_000,
  });
}

function useRefresh(orgId: WorkspaceOrgId) {
  const qc = useQueryClient();
  return useCallback(() => qc.invalidateQueries({ queryKey: campaignKeys.all(orgId) }), [qc, orgId]);
}

export function useSaveCampaign(orgId: WorkspaceOrgId, id?: string) {
  const refresh = useRefresh(orgId);
  return useMutation({
    mutationFn: (body: CampaignRequest) => (id ? campaignsPartialUpdate(encodeURIComponent(id), body) : campaignsCreate(body)),
    onSuccess: refresh,
  });
}

export type CampaignAction = "send" | "cancel" | "delete" | "schedule";

export function useCampaignAction(orgId: WorkspaceOrgId, id: string) {
  const refresh = useRefresh(orgId);
  const qc = useQueryClient();
  const path = encodeURIComponent(id);
  return useMutation({
    mutationFn: ({ action, scheduledAt }: { action: CampaignAction; scheduledAt?: string }): Promise<unknown> => {
      if (action === "send") return campaignsSendCreate(path);
      if (action === "cancel") return campaignsCancelCreate(path);
      if (action === "delete") return campaignsDestroy(path);
      return campaignsScheduleCreate(path, { scheduled_at: scheduledAt! });
    },
    onSuccess: (_data, { action }) => {
      // A deleted campaign must not be read again by its (still mounted) detail query.
      if (action === "delete") qc.removeQueries({ queryKey: campaignKeys.detail(orgId, id) });
      return refresh();
    },
  });
}

/** What can be done to a campaign in each status (as the backend allows). */
export function allowed(status: string) {
  return {
    edit: status === "draft",
    send: status === "draft" || status === "scheduled",
    schedule: status === "draft",
    cancel: status === "scheduled",
    delete: status === "draft" || status === "cancelled",
  };
}

/** Refusals the pages explain in their own words (`campaigns.errors.<code without prefix>`). */
export const CAMPAIGN_ERROR_CODES = [
  "campaigns.forbidden",
  "campaigns.not_editable",
  "campaigns.not_deletable",
  "campaigns.not_sendable",
  "campaigns.not_cancellable",
  "campaigns.not_schedulable",
  "campaigns.schedule_required",
  "campaigns.schedule_invalid",
  "campaigns.schedule_past",
  "whatsapp.not_configured",
] as const;

/* ── Templates ──────────────────────────────────────────────────────────── */

type Component = { type?: string; format?: string; text?: string; buttons?: Array<{ url?: string }>; parameters?: Array<{ text?: string }> };
const NUMBERED = /\{\{\s*(\d+)\s*\}\}/g;
const components = (t: CampaignTemplate) => (Array.isArray(t.components) ? (t.components as Component[]) : []);
const part = (t: CampaignTemplate, type: string) => components(t).find((c) => c.type?.toUpperCase() === type);

/** The message text: the BODY component, else Meta's preview. */
export const templateBody = (t: CampaignTemplate) => part(t, "BODY")?.text ?? t.body_preview ?? "";

/** Number of values the body needs ({{1}} … {{n}}). */
export function valueCount(t: CampaignTemplate): number {
  let n = 0;
  for (const m of templateBody(t).matchAll(NUMBERED)) n = Math.max(n, Number(m[1]));
  return n;
}

/** Needs something a broadcast can't fill here: a media header, values outside the body, named or too many values. */
export function unsupported(t: CampaignTemplate): boolean {
  const header = part(t, "HEADER");
  const buttons = part(t, "BUTTONS")?.buttons ?? [];
  return (
    (!!header && (header.format ?? "TEXT").toUpperCase() !== "TEXT") ||
    /\{\{/.test(header?.text ?? "") ||
    buttons.some((b) => /\{\{/.test(b.url ?? "")) ||
    /\{\{/.test(templateBody(t).replace(NUMBERED, "")) ||
    valueCount(t) > MAX_VALUES
  );
}

/** The body with the values in; blanks stay visible. */
export const fillBody = (t: CampaignTemplate, values: string[]) =>
  templateBody(t).replace(NUMBERED, (blank, n: string) => values[Number(n) - 1]?.trim() || blank);

/** Meta's send components for the values (empty when the body has none). */
export const toComponents = (values: string[]) =>
  values.length ? [{ type: "body", parameters: values.map((v) => ({ type: "text", text: v.trim() })) }] : [];

/** The values saved on a campaign, read back for editing. */
export function valuesFrom(saved: unknown): string[] {
  const body = Array.isArray(saved) ? (saved as Component[]).find((c) => c.type?.toLowerCase() === "body") : undefined;
  return (body?.parameters ?? []).map((p) => p.text ?? "");
}
