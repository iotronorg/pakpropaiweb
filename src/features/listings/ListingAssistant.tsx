"use client";

/**
 * SCR-ORG-065 Listing AI panel (FE-PROP-007), used by the wizard (once the
 * draft exists) and the edit form. Opens as a Sheet with three tabs:
 * missing info (no model), write description, extract from notes.
 *
 * Human approval (FRONTEND_MASTER_SPECIFICATION §8): nothing here saves. "Use"
 * / "Accept" only write into the form; the wizard's autosave or the edit
 * form's Save sends it. The assistant reads the SAVED listing, so the wizard
 * flushes autosave first (`beforeRun`) and the edit form says when it has
 * unsaved changes.
 */
import { Check, ChevronRight, Sparkles, X } from "lucide-react";
import type { UseMutationResult } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState, type ReactNode } from "react";
import { useWatch, type UseFormReturn } from "react-hook-form";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Textarea } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Sheet, SheetContent } from "@/components/ui/Sheet";
import { Skeleton } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Alert } from "@/components/ui/Surface";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { toApiError, type ApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { LOCALE_LABELS, isRTL, locales } from "@/i18n/config";
import { formatArea, formatMoney, formatNumber, type AppLocale } from "@/lib/format";
import { useCan } from "@/lib/permissions/react";
import type { WorkspaceOrgId } from "@/lib/session/types";
import type { ListingTaxonomy } from "./api";
import {
  ASSIST_MAX_NOTES,
  ASSIST_MAX_TEXT,
  SEVERITIES,
  sectionOfGap,
  suggestionApplied,
  suggestionToForm,
  useDescribeListing,
  useExtractListing,
  useMissingInfo,
  type DescribeInput,
  type DescribeResult,
  type ExtractResult,
  type ExtractSuggestion,
  type FormPatch,
  type MissingGap,
} from "./assistant";
import type { FormSection, ListingFormValues } from "./form";
import { useAttributeText } from "./ListingAttributes";

type Form = UseFormReturn<ListingFormValues>;
type Tab = "missing" | "describe" | "extract";
type T = ReturnType<typeof useTranslations<"listings.assistant">>;

export type ListingAssistantProps = {
  orgId: WorkspaceOrgId;
  listingId: string;
  form: Form;
  taxonomy?: ListingTaxonomy;
  /** Make the saved listing current before asking (wizard: flush autosave). false = stop. */
  beforeRun?: () => Promise<boolean>;
  /** Accepted changes save themselves (wizard autosave) or wait for Save (edit form). */
  autosaves: boolean;
  /** Edit form: unsaved changes the assistant can't see yet. */
  unsaved?: boolean;
  onGoTo: (section: FormSection | "photos", field?: string) => void;
};

/** Button + Sheet. Results live here, so closing and reopening the sheet keeps them. */
export function ListingAssistant(props: ListingAssistantProps) {
  const t = useTranslations("listings.assistant");
  const canAi = useCan("listings.ai_assist");
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>("missing");
  const describe = useDescribeListing(props.listingId);
  const extract = useExtractListing(props.listingId);
  const [notes, setNotes] = useState("");
  const [text, setText] = useState("");

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <Button variant="secondary" icon={<Sparkles aria-hidden className="size-4 text-ai-fg" />} onClick={() => setOpen(true)}>
        {t("open")}
      </Button>
      <SheetContent
        width="lg"
        title={t("title")}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <StatusBadge tone="ai" variant="solid" label={t("aiChip")} />
            {t("intro")}
          </span>
        }
      >
        {props.unsaved && <Alert tone="warning" title={t("unsavedTitle")} className="mb-4">{t("unsavedBody")}</Alert>}
        <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)}>
          <TabsList aria-label={t("tabsLabel")} className="mb-4">
            <TabsTrigger value="missing">{t("tabs.missing")}</TabsTrigger>
            {canAi && <TabsTrigger value="describe">{t("tabs.describe")}</TabsTrigger>}
            {canAi && <TabsTrigger value="extract">{t("tabs.extract")}</TabsTrigger>}
          </TabsList>
          <TabsContent value="missing">
            <MissingPanel {...props} active={open && tab === "missing"} onGoTo={(s, f) => { setOpen(false); props.onGoTo(s, f); }} />
          </TabsContent>
          {canAi && (
            <TabsContent value="describe">
              <DescribePanel {...props} mutation={describe} notes={notes} setNotes={setNotes} />
            </TabsContent>
          )}
          {canAi && (
            <TabsContent value="extract">
              <ExtractPanel {...props} mutation={extract} text={text} setText={setText} />
            </TabsContent>
          )}
        </Tabs>
      </SheetContent>
    </Sheet>
  );
}

/* ── Missing info ──────────────────────────────────────────────────────── */

function MissingPanel({ orgId, listingId, beforeRun, active, onGoTo }: ListingAssistantProps & { active: boolean }) {
  const t = useTranslations("listings.assistant");
  const locale = useLocale();
  const w = useTranslations("listings.wizard");
  // Wizard: each check first saves pending edits so it sees them.
  const q = useMissingInfo(orgId, listingId, active, beforeRun);

  if (q.isPending) return <Skeleton className="h-48 w-full rounded-card" />;
  if (q.error) return <AssistError error={toApiError(q.error)} onRetry={() => q.refetch()} t={t} />;
  const d = q.data;
  // "30%" keeps its order inside Urdu/Arabic text (LTR isolate).
  const pctText = isRTL(locale) ? `\u2066${d.completeness_pct}%\u2069` : `${d.completeness_pct}%`;
  const groups = SEVERITIES.map((s) => ({ severity: s, gaps: d.missing.filter((g) => g.severity === s) })).filter((g) => g.gaps.length);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-default">{t("completeness", { pct: pctText })}</p>
          <div
            className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted"
            role="progressbar"
            aria-label={t("completenessLabel")}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={d.completeness_pct}
          >
            <div className="h-full rounded-full bg-[var(--ds-brand-solid)]" style={{ width: `${Math.min(100, Math.max(0, d.completeness_pct))}%` }} />
          </div>
        </div>
        <StatusBadge tone={d.ready_to_publish ? "success" : "warning"} label={d.ready_to_publish ? t("ready") : t("notReady")} />
      </div>
      {groups.length === 0 && <Alert tone="success" title={t("nothingMissing")} />}
      {groups.map(({ severity, gaps }) => (
        <section key={severity} aria-labelledby={`gap-${severity}`}>
          <h3 id={`gap-${severity}`} className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">
            {t(`severity.${severity}`)} · {formatNumber(gaps.length)}
          </h3>
          <ul className="divide-y divide-default rounded-card border border-default">
            {gaps.map((g) => (
              <GapRow key={g.field} gap={g} t={t} goLabel={w("fix")} onGoTo={onGoTo} />
            ))}
          </ul>
        </section>
      ))}
      <Button variant="ghost" size="sm" onClick={() => q.refetch()} loading={q.isFetching}>{t("recheck")}</Button>
    </div>
  );
}

/** Backend gap field → our translated field name (listings.form); others keep the backend's English label. */
const GAP_LABEL: Record<string, string> = {
  title: "title", purpose: "purpose", category: "category", subtype: "subtype", city: "city", location: "area",
  price: "price", price_type: "priceType", description: "description", size_value: "size", bedrooms: "bedrooms",
  bathrooms: "bathrooms", parking_spaces: "parking", floor: "floor", total_floors: "totalFloors", year_built: "yearBuilt",
  construction_status: "construction", furnished_status: "furnished", amenities: "amenities", deposit: "deposit",
};

/** What to do about a missing field, from its code (FBG-164); null for a code we don't know: show the backend's English sentence. */
function useGapText() {
  const t = useTranslations("listings.assistant.gap");
  const licence = useTranslations("listings.lifecycle.licenceCode");
  const locale = useLocale() as AppLocale;
  return ({ code = "", params }: MissingGap): string | null => {
    if (!code) return null;
    const rule = code.startsWith("licence.") ? code.slice("licence.".length) : "";
    if (rule) return licence.has(rule as "permit_required") ? licence(rule as "permit_required") : null;
    if (code === "description_short") return t("description_short", { min: formatNumber(Number(params?.min_chars ?? 0), { locale }) });
    if (t.has(code as "photo_missing")) return t(code as "photo_missing");
    if (code.endsWith("_required")) return t("required");
    return code.endsWith("_missing") ? t("missing") : null;
  };
}

function GapRow({ gap, t, goLabel, onGoTo }: { gap: MissingGap; t: T; goLabel: string; onGoTo: ListingAssistantProps["onGoTo"] }) {
  const f = useTranslations("listings.form");
  const w = useTranslations("listings.wizard");
  const attribute = useAttributeText();
  const say = useGapText();
  const section = sectionOfGap(gap.field);
  const text = say(gap);
  const label = gap.field === "images" ? w("steps.photos") : GAP_LABEL[gap.field] ? f(GAP_LABEL[gap.field] as never) : gap.code === "attribute_missing" ? attribute.label(String(gap.params?.attribute ?? ""), { label: gap.label } as never) : gap.label;
  return (
    <li className="flex items-start gap-3 px-3 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="font-medium text-default">{label}</p>
        {text ? <p className="text-muted">{text}</p> : <p className="text-muted" lang="en" dir="auto">{gap.message}</p>}
        {!section && <p className="mt-0.5 text-xs text-muted">{t("notInFormYet")}</p>}
      </div>
      {section && (
        <Button variant="link" size="sm" onClick={() => onGoTo(section, gap.field)} aria-label={`${goLabel}: ${label}`}>
          {goLabel}
          <ChevronRight aria-hidden className="size-3.5 rtl:-scale-x-100" />
        </Button>
      )}
    </li>
  );
}

/* ── Describe ─────────────────────────────────────────────────────────── */

type Mutation<R, V = string> = UseMutationResult<R, Error, V>;

function DescribePanel({
  form,
  beforeRun,
  autosaves,
  mutation,
  notes,
  setNotes,
}: ListingAssistantProps & { mutation: Mutation<DescribeResult, DescribeInput>; notes: string; setNotes: (v: string) => void }) {
  const t = useTranslations("listings.assistant");
  const locale = useLocale();
  // The reader's language until they choose; reopening the sheet keeps the last choice asked for.
  const [language, setLanguage] = useState<string>(mutation.variables?.language ?? locale);
  const err = mutation.error ? toApiError(mutation.error) : null;
  const throttled = useRetryCountdown(err, mutation.submittedAt);
  const r = mutation.data;

  async function run() {
    if (beforeRun && !(await beforeRun())) return;
    mutation.mutate({ notes, language });
  }

  return (
    <div className="space-y-4">
      <p className="text-muted">{t("describe.help")}</p>
      <Field
        label={t("describe.notes")}
        name="assist-notes"
        helper={t("describe.notesHelp", { max: formatNumber(ASSIST_MAX_NOTES) })}
        error={err?.fields.notes?.join(" ")}
      >
        <Textarea rows={3} maxLength={ASSIST_MAX_NOTES} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>
      <Field label={t("describe.language")} name="assist-language">
        <Select value={language} onValueChange={setLanguage} options={locales.map((l) => ({ value: l, label: LOCALE_LABELS[l] }))} />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button icon={<Sparkles aria-hidden className="size-4" />} loading={mutation.isPending} disabled={throttled > 0} onClick={() => void run()}>
          {r ? t("regenerate") : t("describe.generate")}
        </Button>
        {r && <Button variant="ghost" onClick={() => mutation.reset()}>{t("dismiss")}</Button>}
      </div>
      {mutation.isPending && <p role="status" className="text-muted">{t("describe.working")}</p>}
      {err && !err.fields.notes && <AssistError error={err} t={t} throttled={throttled} />}

      {/* Keyed by run: every new result starts fresh editable drafts. */}
      {r && !mutation.isPending && <DescribeDraft key={mutation.submittedAt} r={r} form={form} autosaves={autosaves} />}
    </div>
  );
}

function DescribeDraft({ r, form, autosaves }: { r: DescribeResult; form: Form; autosaves: boolean }) {
  const t = useTranslations("listings.assistant");
  const [title, setTitle] = useState(r.title.text);
  const [body, setBody] = useState(r.description);
  const [used, setUsed] = useState<{ title?: boolean; description?: boolean }>({});
  const current = useWatch({ control: form.control, name: "description" });
  function use(field: "title" | "description", value: string) {
    form.setValue(field, value, { shouldDirty: true, shouldValidate: true });
    setUsed((u) => ({ ...u, [field]: true }));
  }
  return (
    <AiBox>
      <Field label={t("describe.suggestedTitle")} name="assist-title" helper={r.title.supported ? undefined : t("describe.titleReplaced")}>
        <Textarea rows={2} value={title} onChange={(e) => setTitle(e.target.value)} lang={r.title.language ?? "en"} dir="auto" />
      </Field>
      {!r.title.supported && r.title.generated && <Reasons problems={r.title.problems} reasons={r.title.reasons} text={r.title.generated} lang={r.language ?? "en"} t={t} />}
      <UseRow done={used.title} autosaves={autosaves} t={t} disabled={!title.trim()} onUse={() => use("title", title.trim())} label={t("describe.useTitle")} />

      <div className="grid gap-3 md:grid-cols-2">
        <div>
          <p className="mb-1.5 text-sm font-medium text-default">{t("describe.current")}</p>
          <p className="max-h-60 overflow-y-auto whitespace-pre-wrap rounded-control border border-default bg-subtle p-2 text-muted" dir="auto">
            {current?.trim() ? current : t("describe.currentEmpty")}
          </p>
        </div>
        <Field label={t("describe.suggested")} name="assist-description">
          <Textarea rows={8} value={body} onChange={(e) => setBody(e.target.value)} lang={r.language ?? "en"} dir="auto" />
        </Field>
      </div>
      {r.description === "" && <Alert tone="warning" title={t("describe.allRemoved")} />}
      <UseRow done={used.description} autosaves={autosaves} t={t} disabled={!body.trim()} onUse={() => use("description", body.trim())} label={t("describe.useDescription")} />

      {r.removed > 0 && (
        <details className="rounded-control border border-default p-2">
          <summary className="cursor-pointer font-medium text-default">{t("describe.removed", { count: r.removed })}</summary>
          <p className="mt-1 text-xs text-muted">{t("describe.removedHelp")}</p>
          <ul className="mt-2 space-y-2">
            {r.sentences.filter((s) => !s.supported).map((s, i) => (
              <li key={i}><Reasons problems={s.problems} reasons={s.reasons} text={s.text} lang={r.language ?? "en"} t={t} /></li>
            ))}
          </ul>
        </details>
      )}
    </AiBox>
  );
}

function Reasons({ text, problems, reasons, lang, t }: { text: string; problems: string[]; reasons: string[]; lang: string; t: T }) {
  return (
    <div className="flex items-start gap-2 text-sm">
      <X aria-hidden className="mt-0.5 size-4 shrink-0 text-danger-fg" />
      <div>
        <p className="text-default line-through decoration-[var(--ds-danger-solid)]" lang={lang} dir="auto">{text}</p>
        <p className="text-xs text-muted">
          <span className="sr-only">{t("describe.removedBecause")} </span>
          {problems.map((p, i) => (t.has(`problem.${p}` as "problem.price") ? t(`problem.${p}` as "problem.price") : (reasons[i] ?? p))).join(" ")}
        </p>
      </div>
    </div>
  );
}

function UseRow({ done, autosaves, onUse, label, disabled, t }: { done?: boolean; autosaves: boolean; onUse: () => void; label: string; disabled?: boolean; t: T }) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Button size="sm" variant="secondary" onClick={onUse} disabled={disabled}>{label}</Button>
      {done && (
        <span role="status" className="inline-flex items-center gap-1 text-xs text-success-fg">
          <Check aria-hidden className="size-3.5" />
          {autosaves ? t("addedAutosave") : t("addedSave")}
        </span>
      )}
    </div>
  );
}

/* ── Extract ──────────────────────────────────────────────────────────── */

function ExtractPanel({
  form,
  taxonomy,
  beforeRun,
  autosaves,
  mutation,
  text,
  setText,
}: ListingAssistantProps & { mutation: Mutation<ExtractResult>; text: string; setText: (v: string) => void }) {
  const t = useTranslations("listings.assistant");
  const values = useWatch({ control: form.control }) as ListingFormValues;
  const err = mutation.error ? toApiError(mutation.error) : null;
  const throttled = useRetryCountdown(err, mutation.submittedAt);
  const r = mutation.data;
  const [accepted, setAccepted] = useState(0);

  async function run() {
    if (beforeRun && !(await beforeRun())) return;
    setAccepted(0);
    mutation.mutate(text);
  }
  function apply(patch: FormPatch) {
    for (const [k, v] of Object.entries(patch)) {
      form.setValue(k as keyof ListingFormValues, v as never, { shouldDirty: true, shouldValidate: true });
    }
    setAccepted((n) => n + 1);
  }
  const open = r ? r.suggestions.filter((s) => suggestionToForm(s, values) && !suggestionApplied(s, values)) : [];

  return (
    <div className="space-y-4">
      <p className="text-muted">{t("extract.help")}</p>
      <Field
        label={t("extract.text")}
        name="assist-text"
        helper={t("extract.textHelp", { max: formatNumber(ASSIST_MAX_TEXT) })}
        error={err?.fields.text?.join(" ")}
      >
        <Textarea rows={5} maxLength={ASSIST_MAX_TEXT} value={text} onChange={(e) => setText(e.target.value)} />
      </Field>
      <div className="flex flex-wrap gap-2">
        <Button icon={<Sparkles aria-hidden className="size-4" />} loading={mutation.isPending} disabled={throttled > 0} onClick={() => void run()}>
          {r ? t("regenerate") : t("extract.run")}
        </Button>
        {r && <Button variant="ghost" onClick={() => mutation.reset()}>{t("dismiss")}</Button>}
      </div>
      {mutation.isPending && <p role="status" className="text-muted">{t("extract.working")}</p>}
      {err && !err.fields.text && <AssistError error={err} t={t} throttled={throttled} />}

      {r && !mutation.isPending && (
        <AiBox>
          {r.suggestions.length === 0 ? (
            <p className="text-muted">{t("extract.none")}</p>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-medium text-default">{t("extract.found", { count: r.suggestions.length })}</p>
                {open.length > 1 && (
                  <Button size="sm" variant="secondary" onClick={() => open.forEach((s) => { const p = suggestionToForm(s, form.getValues()); if (p) apply(p); })}>
                    {t("extract.acceptAll", { count: open.length })}
                  </Button>
                )}
              </div>
              <ul className="divide-y divide-default rounded-card border border-default">
                {r.suggestions.map((s) => (
                  <SuggestionRow key={s.field} s={s} values={values} taxonomy={taxonomy} t={t} onAccept={apply} />
                ))}
              </ul>
            </>
          )}
          {r.rejected.length > 0 && <p className="text-xs text-muted">{t("extract.rejected", { count: r.rejected.length })}</p>}
          {accepted > 0 && (
            <p role="status" className="inline-flex items-center gap-1 text-xs text-success-fg">
              <Check aria-hidden className="size-3.5" />
              {autosaves ? t("addedAutosave") : t("addedSave")}
            </p>
          )}
        </AiBox>
      )}
    </div>
  );
}

const FIELD_LABEL: Record<string, string> = {
  bedrooms: "bedrooms", bathrooms: "bathrooms", parking_spaces: "parking", floor: "floor", total_floors: "totalFloors",
  year_built: "yearBuilt", pets_allowed: "pets", furnished_status: "furnished", construction_status: "construction",
  deposit: "deposit", service_charge: "serviceCharge", size: "size", amenities: "amenities",
};

function SuggestionRow({ s, values, taxonomy, t, onAccept }: { s: ExtractSuggestion; values: ListingFormValues; taxonomy?: ListingTaxonomy; t: T; onAccept: (p: FormPatch) => void }) {
  const f = useTranslations("listings.form");
  const locale = useLocale();
  const patch = suggestionToForm(s, values);
  const done = suggestionApplied(s, values);
  const label = FIELD_LABEL[s.field] ? f(FIELD_LABEL[s.field] as never) : s.field.replace(/^attributes\./, "").replace(/_/g, " ");

  const show = (v: unknown): string => {
    if (v == null || (Array.isArray(v) && v.length === 0)) return t("extract.empty");
    if (typeof v === "boolean") return f(v ? "yes" : "no");
    if (s.field === "size" && typeof v === "object") {
      const o = v as { value: number; unit: string };
      return formatArea(o.value, o.unit, { locale: locale as AppLocale });
    }
    if (s.field === "deposit" || s.field === "service_charge") return formatMoney(v as number, values.currency, { locale: locale as AppLocale });
    if (s.field === "furnished_status") return f(`furnishedOpt.${v}` as never);
    if (s.field === "construction_status") return f(`constructionOpt.${v}` as never);
    if (s.field === "amenities" && Array.isArray(v)) {
      const names = new Map((taxonomy?.amenities ?? []).map((a) => [a.key, a.label]));
      return v.map((k) => names.get(String(k)) ?? String(k).replace(/_/g, " ")).join(", ");
    }
    if (s.field === "year_built") return String(v); // a year, not a quantity: no grouping
    if (typeof v === "number") return formatNumber(v, { locale: locale as AppLocale });
    return String(v);
  };

  return (
    <li className="flex items-start gap-3 px-3 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="font-medium text-default">{label}</p>
        {s.field === "amenities" ? (
          // Amenities are added to the ticked ones, never replace them.
          <p className="text-sm font-medium text-default">{t("extract.addAmenities", { names: show(s.value) })}</p>
        ) : (
          <p className="text-sm">
            <span className="text-muted">{show(s.current)}</span>
            <ChevronRight aria-hidden className="mx-1 inline size-3.5 text-muted rtl:-scale-x-100" />
            <span className="sr-only">{t("extract.becomes")} </span>
            <span className="font-medium text-default">{show(s.value)}</span>
          </p>
        )}
        <blockquote className="mt-1 border-s-2 border-ai-border ps-2 text-xs italic text-muted" dir="auto">“{s.quote}”</blockquote>
        {!patch && <p className="mt-1 text-xs text-muted">{t("extract.notApplicable")}</p>}
      </div>
      {patch &&
        (done ? (
          <span className="inline-flex items-center gap-1 text-xs text-success-fg">
            <Check aria-hidden className="size-3.5" />
            {t("extract.accepted")}
          </span>
        ) : (
          <Button size="sm" variant="secondary" onClick={() => onAccept(patch)} aria-label={`${t("extract.accept")}: ${label}`}>
            {t("extract.accept")}
          </Button>
        ))}
    </li>
  );
}

/* ── Shared ───────────────────────────────────────────────────────────── */

function AiBox({ children }: { children: ReactNode }) {
  return <div className={"space-y-4 rounded-card border border-ai-border p-3 md:p-4"}>{children}</div>;
}

/** Seconds left on a 429 (Retry-After, counted from when the request was sent); 0 when not throttled. */
function useRetryCountdown(err: ApiError | null, sentAt: number): number {
  const until = err?.status === 429 ? sentAt + (err.retryAfterSeconds ?? 60) * 1000 : 0;
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!until) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [until]);
  return until ? Math.max(0, Math.ceil((until - Math.max(now, sentAt)) / 1000)) : 0;
}

function AssistError({ error, onRetry, t, throttled = 0 }: { error: ApiError; onRetry?: () => void; t: T; throttled?: number }) {
  const errorMessage = useErrorMessage();
  const retry = onRetry && <Button size="sm" variant="secondary" onClick={onRetry}>{t("retry")}</Button>;
  if (error.kind === "feature_disabled") return <Alert tone="info" title={t("errors.off")} />;
  if (error.status === 429) {
    const minutes = Math.ceil(throttled / 60);
    return <Alert tone="warning" title={t("errors.throttled")}>{throttled > 0 ? t("errors.retryIn", { minutes }) : t("errors.retryNow")}</Alert>;
  }
  if (error.status === 503) return <Alert tone="warning" title={error.code === "ai.stopped" ? t("errors.paused") : t("errors.unavailable")} />;
  if (error.status === 404) return <Alert tone="danger" title={t("errors.notFound")} />;
  return <Alert tone="danger" title={errorMessage(error)} action={retry} />;
}
