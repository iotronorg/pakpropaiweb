/**
 * FE-WA-003 / FE-CRM-014 WhatsApp templates, against pakpropai@14b6d73 (FBG-091):
 *
 *   GET  whatsapp/templates/          {results: [{name, language, category, body, value_count, components}]} — the active
 *                                     organization's Meta-approved templates, marketing excluded (one row per language)
 *   POST leads/{id}/send-template/    {template_name, language?, variables} + Idempotency-Key (required)
 *                                     201 queued (the delivery mark follows), 200 same key again; 409
 *                                     whatsapp.template_not_approved / template_language / opted_out / no_phone,
 *                                     400 whatsapp.template_values (wrong number of values), 429 whatsapp.rate_limited (20/h)
 *
 * Values fill the body blanks in order ({{1}}, {{2}} …).
 */
import { useMutation, useQuery } from "@tanstack/react-query";
import { leadsSendTemplateCreate } from "@/lib/api/generated/endpoints/leads/leads";
import { whatsappTemplatesRetrieve } from "@/lib/api/generated/endpoints/whatsapp/whatsapp";
import type { AgentTemplate } from "@/lib/api/generated/model/agentTemplate";
import { orgKey } from "@/lib/api/query-keys";
import type { WorkspaceOrgId } from "@/lib/session/types";
import { useRefreshConversation } from "./reply-api";

export type { AgentTemplate };

export const MAX_VARIABLES = 10;
export const VARIABLE_MAX = 200;

export function useTemplates(orgId: WorkspaceOrgId, enabled: boolean) {
  return useQuery({
    queryKey: orgKey(orgId, "whatsapp", "agent-templates"),
    queryFn: ({ signal }) => whatsappTemplatesRetrieve({ signal }).then((r) => r.results),
    enabled,
    staleTime: 5 * 60_000,
  });
}

type Component = { type?: string; format?: string; text?: string; buttons?: Array<{ url?: string; type?: string }> };
const part = (d: AgentTemplate, type: string) => (d.components as Component[] | undefined)?.find((c) => c.type?.toUpperCase() === type);
const NUMBERED = /\{\{\s*(\d+)\s*\}\}/g;

/** Needs something that can't be sent from a lead: a media header, values outside the body, named or too many values. */
export function unsupported(d: AgentTemplate): boolean {
  const header = part(d, "HEADER");
  const buttons = part(d, "BUTTONS")?.buttons ?? [];
  return (
    (!!header && (header.format ?? "TEXT").toUpperCase() !== "TEXT") ||
    /\{\{/.test(header?.text ?? "") ||
    buttons.some((b) => /\{\{/.test(b.url ?? "")) ||
    /\{\{/.test(d.body.replace(NUMBERED, "")) ||
    d.value_count > MAX_VARIABLES
  );
}

/** The body with the values filled in; blanks stay visible. */
export const fillBody = (d: AgentTemplate, values: string[]) => d.body.replace(NUMBERED, (blank, n: string) => values[Number(n) - 1]?.trim() || blank);

export function useSendTemplate(orgId: WorkspaceOrgId, leadId: string) {
  const refresh = useRefreshConversation(orgId, leadId);
  return useMutation({
    mutationFn: ({ name, language, variables, key }: { name: string; language: string; variables: string[]; key: string }) =>
      leadsSendTemplateCreate(encodeURIComponent(leadId), { template_name: name, language, variables }, { headers: { "Content-Type": "application/json", "Idempotency-Key": key } }),
    onSettled: refresh,
  });
}
