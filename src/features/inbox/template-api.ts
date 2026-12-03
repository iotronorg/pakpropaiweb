/**
 * FE-WA-003 WhatsApp templates (FBG-017), against pakpropai@c045d69:
 *
 *   GET  whatsapp/templates/          {results: [{name}]} — the only templates that may be sent; no text or language
 *   GET  campaigns/templates/         [{name, language, body_preview, components}] from Meta; business (developer) and
 *                                     admin accounts only, [] when Meta can't be read. Used for the preview
 *   POST leads/{id}/send-template/    {template_name, language, variables ≤ 10 × 200} + Idempotency-Key (required)
 *                                     201 queued (the delivery mark follows), 200 same key again; 409
 *                                     whatsapp.template_not_approved / opted_out / no_phone, 429 whatsapp.rate_limited (20/h)
 *
 * Only body values can be sent, in order ({{1}}, {{2}} …).
 */
import { useMutation, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { orgKey } from "@/lib/api/query-keys";
import type { WorkspaceOrgId } from "@/lib/session/types";
import { useRefreshConversation } from "./reply-api";

export const MAX_VARIABLES = 10;
export const VARIABLE_MAX = 200;
/** Offered when Meta's own languages can't be read. */
export const FALLBACK_LANGUAGES = ["en", "en_US", "en_GB", "ur", "ar"] as const;

type Component = { type?: string; format?: string; text?: string; buttons?: Array<{ url?: string; type?: string }> };
export type TemplateDetail = { name: string; language: string; body_preview?: string; components?: Component[] };

export function useTemplateNames(orgId: WorkspaceOrgId, enabled: boolean) {
  return useQuery({
    queryKey: orgKey(orgId, "whatsapp", "agent-templates"),
    queryFn: ({ signal }) =>
      api.get<{ results: Array<{ name: string }> }>("/whatsapp/templates/", { signal }).then((r) => r.data.results.map((x) => x.name)),
    enabled,
    staleTime: 5 * 60_000,
  });
}

/** Best effort: without it the dialog has no preview. */
export function useTemplateDetails(orgId: WorkspaceOrgId, enabled: boolean) {
  return useQuery({
    queryKey: orgKey(orgId, "whatsapp", "meta-templates"),
    queryFn: ({ signal }) => api.get<TemplateDetail[]>("/campaigns/templates/", { signal }).then((r) => (Array.isArray(r.data) ? r.data : [])),
    enabled,
    retry: false,
    staleTime: 5 * 60_000,
  });
}

const part = (d: TemplateDetail, type: string) => d.components?.find((c) => c.type?.toUpperCase() === type);
const NUMBERED = /\{\{\s*(\d+)\s*\}\}/g;

export const bodyText = (d: TemplateDetail) => part(d, "BODY")?.text ?? d.body_preview ?? "";

/** How many values the body needs. */
export const variableCount = (d: TemplateDetail) => Math.max(0, ...[...bodyText(d).matchAll(NUMBERED)].map((m) => Number(m[1])));

/** Needs something the backend can't send: a media header, values outside the body, or named or too many values. */
export function unsupported(d: TemplateDetail): boolean {
  const header = part(d, "HEADER");
  const buttons = part(d, "BUTTONS")?.buttons ?? [];
  return (
    (!!header && (header.format ?? "TEXT").toUpperCase() !== "TEXT") ||
    /\{\{/.test(header?.text ?? "") ||
    buttons.some((b) => /\{\{/.test(b.url ?? "")) ||
    /\{\{/.test(bodyText(d).replace(NUMBERED, "")) ||
    variableCount(d) > MAX_VARIABLES
  );
}

/** The body with the values filled in; blanks stay visible. */
export const fillBody = (d: TemplateDetail, values: string[]) =>
  bodyText(d).replace(NUMBERED, (blank, n: string) => values[Number(n) - 1]?.trim() || blank);

export function useSendTemplate(orgId: WorkspaceOrgId, leadId: string) {
  const refresh = useRefreshConversation(orgId, leadId);
  return useMutation({
    mutationFn: ({ name, language, variables, key }: { name: string; language: string; variables: string[]; key: string }) =>
      api
        .post<{ message_id: string; status: string }>(
          `/leads/${encodeURIComponent(leadId)}/send-template/`,
          { template_name: name, language, variables },
          { headers: { "Idempotency-Key": key } },
        )
        .then((r) => r.data),
    onSettled: refresh,
  });
}
