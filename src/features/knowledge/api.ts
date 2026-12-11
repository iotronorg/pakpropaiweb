/**
 * The organization's knowledge base (FE-AI-002, SCR-ORG-121). Contracts in `apps/ai/knowledge_views.py` @ 38f8bf6;
 * owners and org admins of the active organization only (403 otherwise):
 *
 *  GET    ai/knowledge/            documents, newest first (one row per source and market), and the limits
 *  POST   ai/knowledge/            adds a document, or replaces the one with the same `source` and market: `text`, or
 *                                  a `file` (.md, .txt in UTF-8, PDF with a text layer ≤ 10 MB) as a form; 409
 *                                  `knowledge_region_unsupported`; 429 after 30 an hour. Text is kept as written, contact
 *                                  details included (owner decision KI-142): the form says it can reach customers
 *  GET    ai/knowledge/{source}/   the passages the assistant reads (neighbours may overlap, so the original text
 *                                  can't be rebuilt: changing a document means sending its text again)
 *  DELETE ai/knowledge/{source}/   `market` = in that market only; the assistant stops using it at once
 */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { aiKnowledgeDestroy, aiKnowledgeList, aiKnowledgeRetrieve } from "@/lib/api/generated/endpoints/ai-knowledge/ai-knowledge";
import type { KnowledgeLimits } from "@/lib/api/generated/model/knowledgeLimits";
import type { KnowledgeSaved } from "@/lib/api/generated/model/knowledgeSaved";
import type { KnowledgeSource } from "@/lib/api/generated/model/knowledgeSource";
import { toApiError } from "@/lib/api/errors";
import { orgKey } from "@/lib/api/query-keys";
import type { WorkspaceOrgId } from "@/lib/session/types";

const key = (orgId: string, ...parts: unknown[]) => orgKey(orgId as WorkspaceOrgId, "ai", "knowledge", ...parts);

/** Still being prepared: some passages have no vector yet (found by their words only) and it was saved just now. */
const POLL_FOR = 5 * 60_000;
export const isPreparing = (s: KnowledgeSource, now = Date.now()) => s.embedded < s.passages && now - Date.parse(s.updated_at) < POLL_FOR;

export function useKnowledge(orgId: string) {
  return useQuery({
    queryKey: key(orgId),
    queryFn: ({ signal }) => aiKnowledgeList({ signal }),
    refetchInterval: (q) => (q.state.data?.results.some((s) => isPreparing(s)) ? 10_000 : false),
  });
}

export function useKnowledgePassages(orgId: string, s: KnowledgeSource) {
  return useQuery({
    queryKey: key(orgId, s.source, s.market),
    queryFn: ({ signal }) => aiKnowledgeRetrieve(s.source, { market: s.market }, { signal }),
  });
}

export function useDeleteKnowledge(orgId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (s: KnowledgeSource) =>
      aiKnowledgeDestroy(s.source, { market: s.market }).catch((e) => {
        if (toApiError(e).kind !== "not_found") throw e; // already deleted by someone else: what was asked for
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: key(orgId) }),
  });
}

/* ── Adding and replacing ────────────────────────────────────────────────── */

export type KnowledgeInput = { title: string; mode: "text" | "file"; text: string; file: File | null; language: string; reviewBy: string };
export type KnowledgeField = "title" | "text" | "file" | "reviewBy";
export type KnowledgeProblem = "required" | "titleTaken" | "tooLong" | "fileType" | "fileSize" | "fileEmpty" | "day" | RefusalProblem;

type RefusalProblem = "notPdf" | "notUtf8" | "tooManyPages" | "noText" | "locked" | "unreadable" | "active" | "harmful" | "cantCheck";

/** The backend's refusal codes (`error_info.field_codes.file` / `.text`, FBG-166) → our words (`knowledge.form.error.*`). */
export const REFUSALS: Record<string, KnowledgeProblem> = {
  unsupported_type: "fileType",
  not_a_pdf: "notPdf",
  not_utf8: "notUtf8",
  too_large: "fileSize",
  too_many_characters: "tooLong",
  too_many_pages: "tooManyPages",
  no_text_layer: "noText",
  encrypted: "locked",
  unreadable_pdf: "unreadable",
  invalid_pdf: "unreadable",
  uninspectable: "unreadable",
  active_content: "active",
  malware: "harmful",
  scanner_unavailable: "cantCheck",
  empty: "fileEmpty",
};

export const FILE_TYPES = [".md", ".markdown", ".txt", ".pdf"];

/** The backend's own checks that can be made before sending. */
export function checkKnowledge(v: KnowledgeInput, limits: KnowledgeLimits, otherTitles: string[] = []): Partial<Record<KnowledgeField, KnowledgeProblem>> {
  const out: Partial<Record<KnowledgeField, KnowledgeProblem>> = {};
  const same = (x: string) => x.trim().toLowerCase();
  if (!v.title.trim()) out.title = "required";
  else if (otherTitles.some((x) => same(x) === same(v.title))) out.title = "titleTaken"; // two would look alike
  if (v.mode === "text") {
    if (!v.text.trim()) out.text = "required";
    // Characters as the backend counts them (an emoji is one, not two).
    else if ([...v.text].length > limits.max_chars_per_source) out.text = "tooLong";
  } else if (!v.file) out.file = "required";
  else {
    const name = v.file.name.toLowerCase();
    const pdf = name.endsWith(".pdf");
    if (!FILE_TYPES.some((x) => name.endsWith(x))) out.file = "fileType";
    else if (v.file.size === 0) out.file = "fileEmpty";
    else if (v.file.size > (pdf ? limits.max_pdf_bytes : limits.max_chars_per_source * 4)) out.file = "fileSize";
  }
  if (v.reviewBy && !/^\d{4}-\d{2}-\d{2}$/.test(v.reviewBy)) out.reviewBy = "day";
  return out;
}

/**
 * The document's permanent key, made from its title and never one already taken (the backend replaces the document
 * with the same key). Titles without Latin letters get a random one.
 */
export function newSource(title: string, taken: Iterable<string>, random = () => crypto.randomUUID().slice(0, 8)): string {
  const slug = title.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 80).replace(/-+$/, "");
  const base = slug.length >= 3 ? slug : `doc-${random()}`;
  const used = new Set(taken);
  let out = base;
  for (let n = 2; used.has(out); n++) out = `${base}-${n}`;
  return out;
}

/** What is sent. A replaced document keeps its key, market and start date. */
export function knowledgeBody(v: KnowledgeInput, source: string, replacing: KnowledgeSource | null): Record<string, string | number | File> {
  return {
    source,
    title: v.title.trim(),
    language: v.language,
    ...(v.mode === "file" && v.file ? { file: v.file } : { text: v.text }),
    ...(v.reviewBy ? { review_by: v.reviewBy } : {}),
    ...(replacing
      ? { market: replacing.market, source_version: Math.min(replacing.version + 1, 1_000_000), ...(replacing.effective_date ? { effective_date: replacing.effective_date } : {}) }
      : {}),
  };
}

export function useSaveKnowledge(orgId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: ReturnType<typeof knowledgeBody>) => {
      if (!("file" in body)) return (await api.post<KnowledgeSaved>("/ai/knowledge/", body)).data;
      const form = new FormData();
      for (const [k, x] of Object.entries(body)) form.append(k, x instanceof File ? x : String(x));
      return (await api.post<KnowledgeSaved>("/ai/knowledge/", form, { headers: { "Content-Type": "multipart/form-data" } })).data;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: key(orgId) }),
  });
}
