"use client";

/**
 * FE-AI-002 Knowledge base (SCR-ORG-121, `/w/[orgId]/ai/knowledge`, `ai.configure`: owner, org admin).
 *
 * The organization's own documents (FAQs, project notes) the AI assistant answers from, with the source named, in
 * this organization's conversations only. Add pasted text or a file, read the passages the assistant reads, replace
 * a document (its text is sent again: the backend keeps passages, not the original), delete it.
 * Contracts in `./api.ts`.
 */
import type { ColumnDef } from "@tanstack/react-table";
import { ArrowLeft, BookOpen, Lock, Plus } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { RadioGroup } from "@/components/ui/Choice";
import { DataTable } from "@/components/ui/DataTable";
import { ConfirmDialog, Dialog, DialogContent } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Input, Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Sheet, SheetContent } from "@/components/ui/Sheet";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Alert } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { ownMessage, toApiError } from "@/lib/api/errors";
import type { KnowledgeLimits } from "@/lib/api/generated/model/knowledgeLimits";
import type { KnowledgeSource } from "@/lib/api/generated/model/knowledgeSource";
import { formatDate, formatNumber, type AppLocale } from "@/lib/format";
import { marketName } from "@/lib/market/api";
import { useCapabilities } from "@/lib/permissions/react";
import { useSession } from "@/lib/session/use-session";
import { FILE_TYPES, REFUSALS, checkKnowledge, isPreparing, knowledgeBody, newSource, useDeleteKnowledge, useKnowledge, useKnowledgePassages, useSaveKnowledge, type KnowledgeField, type KnowledgeInput } from "./api";

const LANGUAGES = ["en", "ur", "ar"];
const rowId = (s: KnowledgeSource) => `${s.market}:${s.source}`;

type Open = { kind: "add" } | { kind: "replace" | "read" | "delete"; source: KnowledgeSource } | null;

export function KnowledgePage({ orgId }: { orgId: string }) {
  const t = useTranslations("knowledge");
  const caps = useCapabilities();
  if (!caps.has("ai.configure")) {
    return (
      <div className="mx-auto max-w-4xl p-4 md:p-6">
        <EmptyState icon={<Lock />} title={t("noAccess.title")} description={t("noAccess.body")} headingLevel={1} />
      </div>
    );
  }
  return <Knowledge orgId={orgId} />;
}

function Knowledge({ orgId }: { orgId: string }) {
  const t = useTranslations("knowledge");
  const locale = useLocale() as AppLocale;
  const toast = useToast();
  const list = useKnowledge(orgId);
  const remove = useDeleteKnowledge(orgId);
  const [open, setOpen] = useState<Open>(null);
  const close = () => setOpen(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const rows = useMemo(() => list.data?.results ?? [], [list.data]);
  const limits = list.data?.limits;
  const passages = rows.reduce((n, s) => n + s.passages, 0);
  const full = limits ? rows.length >= limits.max_sources || passages >= limits.max_passages : false;
  const manyMarkets = new Set(rows.map((s) => s.market)).size > 1;

  const columns = useMemo<ColumnDef<KnowledgeSource>[]>(
    () => [
      { id: "title", header: t("col.title"), enableSorting: false, cell: ({ row }) => <TitleButton s={row.original} market={manyMarkets} onOpen={setOpen} /> },
      { id: "state", header: t("col.state"), enableSorting: false, cell: ({ row }) => <States s={row.original} /> },
      { id: "passages", header: t("col.passages"), enableSorting: false, meta: { align: "end" }, cell: ({ row }) => formatNumber(row.original.passages, { locale }) },
      { id: "updated", header: t("col.updated"), enableSorting: false, cell: ({ row }) => <Updated s={row.original} /> },
      { id: "actions", header: t("col.actions"), enableSorting: false, cell: ({ row }) => <Actions s={row.original} onOpen={setOpen} /> },
    ],
    [t, locale, manyMarkets],
  );

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 md:p-6">
      <header className="space-y-3">
        <Link href={`/w/${orgId}/ai`} className="inline-flex min-h-6 items-center gap-1 text-sm text-muted hover:text-default">
          <ArrowLeft aria-hidden className="size-4 rtl:rotate-180" />
          {t("back")}
        </Link>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 ref={heading} tabIndex={-1} className="flex items-center gap-2 text-2xl font-semibold text-default focus:outline-none">
              <BookOpen aria-hidden className="size-6 text-muted" />
              {t("title")}
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-muted">{t("subtitle")}</p>
          </div>
          {limits && (
            <Button onClick={() => setOpen({ kind: "add" })} disabled={full}>
              <Plus aria-hidden className="size-4" />
              {t("add")}
            </Button>
          )}
        </div>
        {limits && (
          <p className="text-sm text-muted">
            {t("usage", {
              sources: formatNumber(rows.length, { locale }),
              maxSources: formatNumber(limits.max_sources, { locale }),
              passages: formatNumber(passages, { locale }),
              maxPassages: formatNumber(limits.max_passages, { locale }),
            })}
          </p>
        )}
      </header>
      {full && <Alert tone="warning" title={t("full")} />}
      <DataTable
        caption={t("title")}
        data={rows}
        columns={columns}
        getRowId={rowId}
        loading={list.isPending}
        error={list.error}
        onRetry={() => void list.refetch()}
        empty={<EmptyState icon={<BookOpen />} title={t("empty.title")} description={t("empty.body")} />}
        renderCard={(s) => (
          <div className="space-y-2">
            <TitleButton s={s} market={manyMarkets} onOpen={setOpen} />
            <States s={s} />
            <p className="text-xs text-muted">
              {t("passageCount", { count: s.passages })} · <Updated s={s} />
            </p>
            <Actions s={s} onOpen={setOpen} />
          </div>
        )}
      />

      <Dialog open={open?.kind === "add" || open?.kind === "replace"} onOpenChange={(o) => !o && close()}>
        {limits && (open?.kind === "add" || open?.kind === "replace") && (
          <DialogContent title={t(open.kind === "add" ? "form.addTitle" : "form.replaceTitle")} size="lg">
            <KnowledgeForm orgId={orgId} replacing={open.kind === "replace" ? open.source : null} others={rows.filter((s) => open.kind === "add" || s.source !== open.source.source)} limits={limits} onClose={close} />
          </DialogContent>
        )}
      </Dialog>
      <Sheet open={open?.kind === "read"} onOpenChange={(o) => !o && close()}>
        {open?.kind === "read" && (
          <SheetContent title={open.source.title} description={t("passages.help")} width="lg">
            <Passages orgId={orgId} s={open.source} />
          </SheetContent>
        )}
      </Sheet>
      <ConfirmDialog
        open={open?.kind === "delete"}
        onOpenChange={(o) => !o && close()}
        title={t("delete.title")}
        description={t("delete.body", { title: open?.kind === "delete" ? open.source.title : "" })}
        confirmLabel={t("delete.confirm")}
        destructive
        onConfirm={async () => {
          if (open?.kind !== "delete") return;
          await remove.mutateAsync(open.source);
          toast({ title: t("delete.done") });
          // The row and its button are gone: keyboard users continue from the heading (after the dialog closes).
          setTimeout(() => heading.current?.focus(), 50);
        }}
      />
    </div>
  );
}

/* ── One document ────────────────────────────────────────────────────────── */

function TitleButton({ s, market, onOpen }: { s: KnowledgeSource; market: boolean; onOpen: (o: Open) => void }) {
  const locale = useLocale() as AppLocale;
  return (
    <div className="min-w-0">
      <button
        type="button"
        onClick={() => onOpen({ kind: "read", source: s })}
        className="max-w-full break-words text-start font-medium text-default underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      >
        <bdi>{s.title}</bdi>
      </button>
      <span className="block text-xs text-muted">
        {languageName(s.language, locale)}
        {market && ` · ${marketName(s.market, s.market, locale)}`}
      </span>
    </div>
  );
}

function languageName(code: string, locale: AppLocale) {
  try {
    return new Intl.DisplayNames([locale], { type: "language" }).of(code) ?? code;
  } catch {
    return code;
  }
}

function States({ s }: { s: KnowledgeSource }) {
  const t = useTranslations("knowledge.state");
  const { data: session } = useSession();
  // The backend calls a passage outdated the day after `review_by`.
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: session?.timeZone ?? undefined }).format(new Date());
  return (
    <div className="flex flex-wrap gap-1.5">
      {s.embedded >= s.passages ? <StatusBadge tone="success" label={t("ready")} /> : isPreparing(s) ? <StatusBadge tone="info" label={t("preparing")} /> : <StatusBadge tone="warning" label={t("wordsOnly")} />}
      {s.review_by != null && s.review_by < today && <StatusBadge tone="warning" label={t("outdated")} />}
    </div>
  );
}

function Updated({ s }: { s: KnowledgeSource }) {
  const locale = useLocale() as AppLocale;
  const { data: session } = useSession();
  return <span className="text-muted">{formatDate(s.updated_at, { locale, timeZone: session?.timeZone ?? undefined })}</span>;
}

function Actions({ s, onOpen }: { s: KnowledgeSource; onOpen: (o: Open) => void }) {
  const t = useTranslations("knowledge");
  return (
    <div className="flex flex-wrap gap-2">
      <Button size="sm" variant="secondary" aria-label={t("replaceOf", { title: s.title })} onClick={() => onOpen({ kind: "replace", source: s })}>
        {t("replace")}
      </Button>
      <Button size="sm" variant="ghost" aria-label={t("deleteOf", { title: s.title })} onClick={() => onOpen({ kind: "delete", source: s })}>
        {t("delete.confirm")}
      </Button>
    </div>
  );
}

function Passages({ orgId, s }: { orgId: string; s: KnowledgeSource }) {
  const q = useKnowledgePassages(orgId, s);
  if (q.isPending) return <SkeletonRows rows={4} />;
  if (q.error) return <ErrorState error={q.error} onRetry={() => void q.refetch()} />;
  return (
    <ol className="space-y-3">
      {q.data.passages.map((p) => (
        <li key={p.position} className="rounded-card border border-default p-3">
          {p.section && (
            <h3 dir="auto" className="mb-1 font-semibold text-default">
              {p.section}
            </h3>
          )}
          <p dir="auto" className="whitespace-pre-wrap break-words text-default">
            {p.content}
          </p>
        </li>
      ))}
    </ol>
  );
}

/* ── Add / replace ───────────────────────────────────────────────────────── */

function KnowledgeForm({ orgId, replacing, others, limits, onClose }: { orgId: string; replacing: KnowledgeSource | null; others: KnowledgeSource[]; limits: KnowledgeLimits; onClose: () => void }) {
  const t = useTranslations("knowledge.form");
  const tu = useTranslations("ui");
  const locale = useLocale() as AppLocale;
  const toast = useToast();
  const save = useSaveKnowledge(orgId);
  const [v, setV] = useState<KnowledgeInput>({
    title: replacing?.title ?? "",
    mode: "text",
    text: "",
    file: null,
    language: replacing?.language ?? locale,
    reviewBy: replacing?.review_by ?? "",
  });
  const [errors, setErrors] = useState<Partial<Record<KnowledgeField, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const set = (patch: Partial<KnowledgeInput>) => {
    setV((x) => ({ ...x, ...patch }));
    setErrors((e) => Object.fromEntries(Object.entries(e).filter(([k]) => !(k in patch) && !("mode" in patch))));
    setFormError(null);
  };
  const languages = [...new Set([...LANGUAGES, v.language])];
  const max = formatNumber(limits.max_chars_per_source, { locale });

  async function submit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const local = checkKnowledge(v, limits, others.map((s) => s.title));
    const entries = Object.entries(local);
    if (entries.length > 0) {
      setErrors(Object.fromEntries(entries.map(([k, m]) => [k, t(`error.${m}`, { max })])));
      document.getElementById(`knowledge-${entries[0][0]}`)?.focus();
      return;
    }
    setErrors({});
    try {
      await save.mutateAsync(knowledgeBody(v, replacing?.source ?? newSource(v.title, others.map((s) => s.source)), replacing));
      toast({ title: t(replacing ? "replaced" : "added") });
      onClose();
    } catch (err) {
      const apiErr = toApiError(err);
      if (apiErr.code === "knowledge_region_unsupported") return setFormError(t("error.region"));
      if (apiErr.status === 429) return setFormError(t("error.throttled"));
      // Why the file (a scan, a locked PDF) or the text was refused goes under what was sent, in the reader's language when coded.
      const field = apiErr.fieldError("file") ? "file" : "text";
      const code = REFUSALS[apiErr.fieldCodes[field] ?? ""];
      const problem = code === "fileEmpty" && v.mode === "text" ? "required" : code;
      const content = problem
        ? t(`error.${problem}`, { max: problem === "tooManyPages" ? formatNumber(limits.max_pdf_pages, { locale }) : max })
        : apiErr.fieldError(field);
      const fields = { title: apiErr.fieldError("title"), [v.mode]: content, reviewBy: apiErr.fieldError("review_by") };
      const known = Object.fromEntries(Object.entries(fields).filter(([, m]) => m)) as Partial<Record<KnowledgeField, string>>;
      if (Object.keys(known).length > 0) return setErrors(known);
      setFormError(apiErr.fieldError("source") ?? ownMessage(err) ?? tu(`error.message.${apiErr.kind}`));
    }
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {replacing && <Alert tone="info" title={t("replaceHelp")} />}
      <Field label={t("title")} id="knowledge-title" required helper={t("titleHelp")} error={errors.title}>
        <Input value={v.title} maxLength={200} dir="auto" onChange={(e) => set({ title: e.target.value })} invalid={Boolean(errors.title)} />
      </Field>
      <Field label={t("content")} group>
        <RadioGroup
          name="knowledge-mode"
          orientation="horizontal"
          value={v.mode}
          onValueChange={(m) => set({ mode: m as KnowledgeInput["mode"] })}
          options={[
            { value: "text", label: t("modeText") },
            { value: "file", label: t("modeFile") },
          ]}
        />
      </Field>
      {v.mode === "text" ? (
        <Field key="text" label={t("text")} id="knowledge-text" required helper={t("textHelp", { max })} error={errors.text}>
          <Textarea rows={10} value={v.text} dir="auto" onChange={(e) => set({ text: e.target.value })} invalid={Boolean(errors.text)} />
        </Field>
      ) : (
        <Field key="file" label={t("file")} id="knowledge-file" required helper={t("fileHelp", { max })} error={errors.file}>
          <Input type="file" accept={FILE_TYPES.join(",")} onChange={(e) => set({ file: e.target.files?.[0] ?? null })} invalid={Boolean(errors.file)} />
        </Field>
      )}
      <p className="text-sm text-muted">{t("privacy")}</p>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t("language")}>
          <Select value={v.language} onValueChange={(language) => set({ language })} options={languages.map((l) => ({ value: l, label: languageName(l, locale) }))} />
        </Field>
        <Field label={t("reviewBy")} id="knowledge-reviewBy" helper={t("reviewByHelp")} error={errors.reviewBy}>
          <Input type="date" value={v.reviewBy} min={replacing?.effective_date ?? undefined} onChange={(e) => set({ reviewBy: e.target.value })} invalid={Boolean(errors.reviewBy)} />
        </Field>
      </div>
      {formError && <Alert tone="danger" title={formError} />}
      <div className="flex justify-end gap-2 border-t border-default pt-4">
        <Button type="button" variant="secondary" onClick={onClose} disabled={save.isPending}>
          {tu("cancel")}
        </Button>
        <Button type="submit" loading={save.isPending}>
          {t(replacing ? "replace" : "add")}
        </Button>
      </div>
    </form>
  );
}
