"use client";

/**
 * SCR-ORG-109 — data for the AI provider settings (backend ADR-115). Owner or org admin of the active
 * organization (X-Organization-ID).
 *
 *   GET    ai/providers/                  the five providers with their state, and `active` (null: RealTron's AI)
 *   PUT    ai/providers/{p}/ {…draft, activate?}  saves; with `activate`, or while the provider is in use, the
 *          settings must pass a connection test first: 409 `ai_provider.<code>` and nothing is saved
 *   POST   ai/providers/{p}/test/ {…draft}    {ok, code, message}; the draft is not saved
 *   POST   ai/providers/{p}/models/ {…draft}  the provider's own list, so no model names are kept in this app
 *   POST   ai/providers/use-platform/         back to RealTron's AI
 *   DELETE ai/providers/{p}/                  409 `ai_provider.in_use` while in use
 *
 * The key is write-only. It lives in component state until it is sent: never in a query key, a cache, a URL or
 * browser storage.
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  aiProvidersDelete,
  aiProvidersList,
  aiProvidersModels,
  aiProvidersSave,
  aiProvidersTest,
  aiProvidersUsePlatform,
} from "@/lib/api/generated/endpoints/ai-providers/ai-providers";
import type { AIProvider, AIProviderDraftRequest, AIProviderEnum, AIProviderList } from "@/lib/api/generated/model";
import { toApiError } from "@/lib/api/errors";
import { orgKey } from "@/lib/api/query-keys";

export type { AIProvider, AIProviderEnum, AIProviderList };

/** Connection test codes with their own explanation (backend `apps/ai/backends/errors.py`). */
export const PROVIDER_CODES = [
  "auth", "permission", "model_not_found", "rate_limited", "quota", "timeout", "unreachable", "address_blocked", "redirected",
  "bad_request", "bad_response", "refused", "provider_error", "tools_unsupported", "embedding_unusable", "busy", "unsupported",
] as const;
export type ProviderCode = (typeof PROVIDER_CODES)[number];
/** Any other code reads as a general provider problem. */
export const providerCode = (code: string): ProviderCode => ((PROVIDER_CODES as readonly string[]).includes(code) ? (code as ProviderCode) : "provider_error");

export const FIELD_CODES = ["required", "invalid", "https_required", "address_blocked", "required_for_new_address", "unknown"] as const;
export type FieldCode = (typeof FIELD_CODES)[number];
export const fieldCode = (code: string): FieldCode => ((FIELD_CODES as readonly string[]).includes(code) ? (code as FieldCode) : "invalid");

export type ProviderForm = {
  api_key: string;
  remove_api_key: boolean;
  model: string;
  base_url: string;
  api_format: "openai" | "ollama";
  vision_model: string;
  transcription_model: string;
  embedding_model: string;
  timeout_s: string;
  /** "default": the model decides. */
  effort: "default" | "low" | "medium" | "high";
  platform_for_missing: boolean;
};

export function providerForm(p: AIProvider): ProviderForm {
  const o = p.options;
  return {
    api_key: "",
    remove_api_key: false,
    model: p.model,
    base_url: p.base_url,
    api_format: o.api_format ?? "openai",
    vision_model: o.vision_model ?? "",
    transcription_model: o.transcription_model ?? "",
    embedding_model: o.embedding_model ?? "",
    timeout_s: o.timeout_s ? String(o.timeout_s) : "",
    effort: o.effort || "default",
    platform_for_missing: p.platform_for_missing,
  };
}

/** The request for a form: only what this provider accepts, and a key only when one was typed. */
export function providerBody(p: AIProvider, f: ProviderForm): AIProviderDraftRequest {
  const accepts = (k: string) => p.accepted_options.includes(k);
  const options: NonNullable<AIProviderDraftRequest["options"]> = {};
  if (accepts("api_format")) options.api_format = f.api_format;
  if (accepts("effort") && f.effort !== "default") options.effort = f.effort;
  if (accepts("timeout_s") && f.timeout_s.trim()) options.timeout_s = Number(f.timeout_s);
  for (const k of ["vision_model", "transcription_model", "embedding_model"] as const) {
    if (accepts(k) && f[k].trim()) options[k] = f[k].trim();
  }
  return {
    ...(f.api_key.trim() ? { api_key: f.api_key.trim() } : f.remove_api_key ? { remove_api_key: true } : {}),
    model: f.model.trim(),
    ...(p.base_url_mode !== "none" ? { base_url: f.base_url.trim() } : {}),
    options,
    platform_for_missing: f.platform_for_missing,
  };
}

/** Required fields still empty. A stored key counts, unless the address changed: the server wants it again then. */
export function missingFields(p: AIProvider, f: ProviderForm): Record<string, FieldCode> {
  const out: Record<string, FieldCode> = {};
  if (p.base_url_mode === "required" && !f.base_url.trim()) out.base_url = "required";
  if (!f.api_key.trim()) {
    if (p.has_api_key && !f.remove_api_key && f.base_url.trim().replace(/\/+$/, "") !== p.base_url) out.api_key = "required_for_new_address";
    else if (p.api_key_required && !p.has_api_key) out.api_key = "required";
  }
  if (!f.model.trim()) out.model = "required";
  const seconds = f.timeout_s.trim();
  if (seconds && !(/^\d+$/.test(seconds) && Number(seconds) >= 5 && Number(seconds) <= 120)) out["options.timeout_s"] = "invalid";
  return out;
}

/** The server's refusals by field, as codes. A nested `options` error is shown on its field. */
export function serverFields(error: unknown): Record<string, FieldCode> {
  const e = toApiError(error);
  return Object.fromEntries(Object.keys(e.fields).map((k) => [k, fieldCode(e.fieldCodes[k] ?? "invalid")]));
}

/** What the form as typed can do besides conversations, which every provider handles. */
export function formAbilities(p: AIProvider, f: ProviderForm): { vision: boolean; transcription: boolean; embeddings: boolean } {
  if (p.provider !== "local") return p.capabilities;
  return {
    vision: !!f.vision_model.trim(),
    transcription: f.api_format === "openai" && !!f.transcription_model.trim(),
    embeddings: !!f.embedding_model.trim(),
  };
}

export const aiProvidersKey = (orgId: string) => orgKey(orgId, "ai", "providers");

export function useAIProviders(orgId: string) {
  return useQuery({ queryKey: aiProvidersKey(orgId), queryFn: ({ signal }) => aiProvidersList({ signal }) });
}

/** The variables hold a key, so a finished mutation is dropped from the cache at once. */
const forget = { gcTime: 0, retry: false } as const;

function useStore(orgId: string) {
  const qc = useQueryClient();
  return (data: AIProviderList) => {
    qc.setQueryData(aiProvidersKey(orgId), data);
    // The plan limit applies only to RealTron's AI.
    void qc.invalidateQueries({ queryKey: orgKey(orgId, "ai", "token-budget") });
  };
}

export function useSaveAIProvider(orgId: string) {
  const store = useStore(orgId);
  return useMutation({
    ...forget,
    mutationFn: (v: { provider: AIProviderEnum; body: AIProviderDraftRequest; activate: boolean }) =>
      aiProvidersSave(v.provider, { ...v.body, activate: v.activate }),
    onSuccess: store,
  });
}

export function useTestAIProvider(orgId: string) {
  const qc = useQueryClient();
  return useMutation({
    ...forget,
    mutationFn: (v: { provider: AIProviderEnum; body: AIProviderDraftRequest }) => aiProvidersTest(v.provider, v.body),
    // The result is stored when the saved settings were tested.
    onSuccess: () => qc.invalidateQueries({ queryKey: aiProvidersKey(orgId) }),
  });
}

export function useAIProviderModels() {
  return useMutation({
    ...forget,
    mutationFn: (v: { provider: AIProviderEnum; body: AIProviderDraftRequest }) => aiProvidersModels(v.provider, v.body),
  });
}

export function useRemoveAIProvider(orgId: string) {
  const store = useStore(orgId);
  return useMutation({ mutationFn: (provider: AIProviderEnum) => aiProvidersDelete(provider), onSuccess: store });
}

export function useRealtronAI(orgId: string) {
  const store = useStore(orgId);
  return useMutation({ mutationFn: () => aiProvidersUsePlatform(), onSuccess: store });
}
