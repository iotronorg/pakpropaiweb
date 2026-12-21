"use client";

/**
 * SCR-ORG-061 New listing wizard (FE-PROP-003).
 *
 * Steps: type → location → details → price → photos → review. The backend
 * needs title, city and area before it accepts a listing, so the draft is
 * created when the location step is done (spec J4 says step 1 — not possible
 * with the current API); from then on every change is autosaved (PATCH of the
 * fields that changed and pass the client rules). `?draft={id}` in the URL
 * lets people reload or come back later. Publishing uses the lifecycle
 * (`transitions/`), so the backend's preconditions and review rules apply.
 */
import { ArrowLeft, Check, CloudOff, Loader2 } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { Stepper } from "@/components/ui/Stepper";
import { Alert, Card } from "@/components/ui/Surface";
import { toApiError, type ApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { applyServerErrors, useZodForm } from "@/lib/forms";
import { useMarketConfig, type ListingSchema, type MarketConfig } from "@/lib/market/api";
import { useSession } from "@/lib/session/use-session";
import { useToast } from "@/components/ui/Toast";
import {
  DraftNotFoundError,
  useCreateListing,
  useListing,
  useListingLifecycle,
  useListingTaxonomy,
  useTransitionListing,
  useUpdateListing,
} from "./api";
import {
  dedupeAttributeErrors,
  emptyListingForm,
  FORM_FIELDS,
  formFieldOfServerField,
  formToPayload,
  listingToForm,
  makeListingFormSchema,
  payloadDiff,
  sectionOfServerField,
  SECTION_FIELDS,
  validPayload,
  type FormSection,
  type ListingFormValues,
  type ListingPayload,
} from "./form";
import { ListingAssistant } from "./ListingAssistant";
import { ListingPhotos } from "./ListingPhotos";
import { DetailsSection, LocationSection, PriceSection, TypeSection } from "./ListingFormSections";
import { ListingReview } from "./ListingReview";
import { ListingsNoAccess } from "./ListingsPage";
import { useCan } from "@/lib/permissions/react";

const STEPS = ["type", "location", "details", "price", "photos", "review"] as const;
type StepId = (typeof STEPS)[number];
const AUTOSAVE_MS = 1200;

/** The organization's market code from the session bootstrap (null: unknown). */
export function useOrgMarketCode(orgId: string): string | null {
  const { data: session } = useSession();
  return session?.memberships.find((m) => m.organization.id === orgId)?.organization.market || null;
}

/** Market config (API over fallback) for the organization, or for a listing's own country. */
export function useOrgMarket(orgId: string, listingCountry?: string | null) {
  const orgCode = useOrgMarketCode(orgId);
  return useMarketConfig(listingCountry || orgCode);
}

/**
 * The form schema with the market's attribute rules. A new schema when the market config arrives:
 * react-hook-form takes the latest resolver on every render (control._options = props, 7.75).
 */
export function useListingFormSchema(market: MarketConfig) {
  const rules: ListingSchema | null = market.schema;
  return useMemo(() => makeListingFormSchema(() => rules), [rules]);
}

export function NewListingPage({ orgId }: { orgId: string }) {
  if (!useCan("listings.manage_own")) return <ListingsNoAccess />;
  return <Wizard orgId={orgId} />;
}

type SaveState = "idle" | "saving" | "saved" | "error";

function Wizard({ orgId }: { orgId: string }) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("listings.wizard");
  const locale = useLocale();
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const draftId = params.get("draft");
  const orgMarketCode = useOrgMarketCode(orgId);
  const market = useOrgMarket(orgId);
  const taxonomy = useListingTaxonomy(market.code, locale);
  const formSchema = useListingFormSchema(market);
  const form = useZodForm(formSchema, { defaultValues: emptyListingForm(market) });
  const [step, setStep] = useState(draftId ? 2 : 0);
  const draft = useListing(orgId, draftId ?? "", Boolean(draftId));
  const create = useCreateListing(orgId);
  const update = useUpdateListing(orgId, draftId ?? "");
  const saved = useRef<ListingPayload | null>(null);
  const hydrated = useRef<string | null>(null);
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [formError, setFormError] = useState<string | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const toast = useToast();
  const [submitting, setSubmitting] = useState(false);

  // Resuming a draft: load it into the form once.
  useEffect(() => {
    if (!draftId || !draft.data || hydrated.current === draftId) return;
    hydrated.current = draftId;
    const values = listingToForm(draft.data, emptyListingForm(market));
    form.reset(values);
    saved.current = formToPayload(values);
  }, [draftId, draft.data, form, market]);

  const showServerErrors = useCallback(
    (error: unknown) => {
      const e = toApiError(error);
      const first = Object.keys(e.fields).map(sectionOfServerField).find(Boolean);
      const known = Object.keys(e.fields).map(formFieldOfServerField).filter(Boolean) as Array<keyof ListingFormValues>;
      const rest = applyServerErrors(form, remapSizeError(error), [...FORM_FIELDS, ...known], errorMessage);
      setFormError(rest.length || Object.keys(e.fields).length === 0 ? errorMessage(e) : null);
      if (first) setStep(STEPS.indexOf(first));
    },
    [form, errorMessage],
  );

  // ── Autosave (draft exists) ────────────────────────────────────────────
  const inFlight = useRef<Promise<boolean> | null>(null);
  const save = useCallback(async (): Promise<boolean> => {
    if (!draftId || !saved.current) return true;
    if (inFlight.current) await inFlight.current;
    const diff = payloadDiff(validPayload(form.getValues()), saved.current);
    if (Object.keys(diff).length === 0) return true;
    setSaveState("saving");
    const run = update
      .mutateAsync(diff)
      .then(() => {
        saved.current = { ...saved.current, ...diff };
        setSaveState("saved");
        return true;
      })
      .catch((err) => {
        setSaveState("error");
        showServerErrors(err);
        return false;
      })
      .finally(() => {
        inFlight.current = null;
      });
    inFlight.current = run;
    return run;
  }, [draftId, form, update, showServerErrors]);

  useEffect(() => {
    if (!draftId) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const sub = form.watch(() => {
      clearTimeout(timer);
      timer = setTimeout(() => void save(), AUTOSAVE_MS);
    });
    return () => {
      clearTimeout(timer);
      sub.unsubscribe();
    };
  }, [draftId, form, save]);

  function goTo(i: number, field?: string) {
    setFormError(null);
    setStep(i);
    requestAnimationFrame(() => {
      heading.current?.focus();
      // From the assistant's checklist: land on the field itself once the step is drawn.
      const name = field ? formFieldOfServerField(field) : null;
      if (name) requestAnimationFrame(() => form.setFocus(name));
    });
  }

  async function next() {
    const id = STEPS[step];
    if (id in SECTION_FIELDS) {
      const ok = await form.trigger(SECTION_FIELDS[id as FormSection] as unknown as Array<keyof ListingFormValues>, { shouldFocus: true });
      if (!ok) return;
    }
    if (id === "location" && !draftId) {
      const ok = await form.trigger([...SECTION_FIELDS.type, ...SECTION_FIELDS.location] as Array<keyof ListingFormValues>);
      if (!ok) return goTo(0);
      // The backend gives a listing the platform's default country unless told: send the organization's
      // market so the listing is validated, searched and shown under the right market.
      const payload = { ...formToPayload(form.getValues()), ...(orgMarketCode ? { country: orgMarketCode } : {}) };
      create.mutate(payload, {
        onSuccess: (created) => {
          saved.current = payload;
          hydrated.current = created.id; // the form already holds these values
          router.replace(`${pathname}?draft=${encodeURIComponent(created.id)}`, { scroll: false });
          goTo(step + 1);
        },
        onError: (err) => {
          if (!(err instanceof DraftNotFoundError)) return showServerErrors(err);
          // It was created: don't let a second click make a duplicate.
          toast({ tone: "info", title: t("draftNotFound") });
          router.push(`/w/${orgId}/listings?tab=draft`);
        },
      });
      return;
    }
    if (!(await save())) return;
    goTo(step + 1);
  }

  async function saveAndExit() {
    if (draftId && (await save())) router.push(`/w/${orgId}/listings/${encodeURIComponent(draftId)}`);
  }

  if (draftId && draft.isPending) {
    return (
      <Shell orgId={orgId} t={t}>
        <Skeleton className="h-64 w-full rounded-card" />
      </Shell>
    );
  }
  if (draftId && draft.error) {
    return (
      <Shell orgId={orgId} t={t}>
        <ErrorState error={draft.error} onRetry={() => draft.refetch()} variant="page" />
      </Shell>
    );
  }
  // (Not while our own submit is finishing: the cache flips to published before we navigate.)
  if (draftId && draft.data && draft.data.status !== "draft" && !submitting) {
    return (
      <Shell orgId={orgId} t={t}>
        <Alert tone="info" title={t("notDraftTitle")}>
          {t("notDraftBody")}{" "}
          <Link className="underline" href={`/w/${orgId}/listings/${encodeURIComponent(draftId)}/edit`}>{t("openEdit")}</Link>
        </Alert>
      </Shell>
    );
  }

  const stepId: StepId = STEPS[step];
  const creating = create.isPending;
  return (
    <Shell
      orgId={orgId}
      t={t}
      status={draftId ? <SaveStatus state={saveState} t={t} onRetry={() => void save()} /> : <span className="text-xs text-muted">{t("notSavedYet")}</span>}
    >
      <p className="text-sm text-muted md:hidden">{t("stepOf", { n: step + 1, total: STEPS.length, step: t(`steps.${stepId}`) })}</p>
      <Stepper
        className="hidden md:block"
        label={t("progress")}
        current={step}
        steps={STEPS.map((s, i) => ({
          id: s,
          label: t(`steps.${s}`),
          state: i < step ? "complete" : i === step ? "current" : "upcoming",
        }))}
      />
      <Card className="p-4 md:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h2 ref={heading} tabIndex={-1} className="mb-1 text-lg font-semibold text-default outline-none">{t(`steps.${stepId}`)}</h2>
            <p className="mb-5 text-sm text-muted">{t(`help.${stepId}`)}</p>
          </div>
          {/* The assistant needs a saved listing: available once the draft exists. */}
          {draftId && (
            <ListingAssistant
              orgId={orgId}
              listingId={draftId}
              form={form}
              taxonomy={taxonomy.data}
              beforeRun={save}
              autosaves
              onGoTo={(s, field) => goTo(STEPS.indexOf(s), field)}
            />
          )}
        </div>
        {formError && <Alert tone="danger" title={formError} className="mb-4" />}
        <form
          noValidate
          onSubmit={(e) => {
            e.preventDefault();
            if (stepId !== "review") void next();
          }}
        >
          {stepId === "type" && <TypeSection form={form} taxonomy={taxonomy.data} rentPeriod={market.rentPeriod} />}
          {stepId === "location" && <LocationSection form={form} market={market.code} />}
          {stepId === "details" && <DetailsSection orgId={orgId} form={form} taxonomy={taxonomy.data} market={market} />}
          {stepId === "price" && <PriceSection form={form} rentPeriod={market.rentPeriod} />}
          {stepId === "photos" && draftId && <ListingPhotos orgId={orgId} listingId={draftId} images={draft.data?.images ?? []} />}
          {stepId === "review" && draftId && (
            <WizardReview orgId={orgId} listingId={draftId} values={form.getValues()} onEdit={(s) => goTo(STEPS.indexOf(s))} beforeSubmit={save} onSubmitting={setSubmitting} />
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-default pt-4">
            <div>
              {step > 0 && (
                <Button variant="ghost" onClick={() => goTo(step - 1)} disabled={creating}>
                  {t("back")}
                </Button>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {draftId && (
                <Button variant="secondary" onClick={() => void saveAndExit()}>
                  {t("saveExit")}
                </Button>
              )}
              {stepId !== "review" && (
                <Button type="submit" loading={creating}>
                  {stepId === "location" && !draftId ? t("createDraft") : t("next")}
                </Button>
              )}
            </div>
          </div>
        </form>
      </Card>
    </Shell>
  );
}

/**
 * The backend reports size as size_value/size_unit; the form has one `size` control. Nested attribute
 * errors are kept per key only.
 */
export function remapSizeError(error: unknown): ApiError {
  const e = toApiError(error);
  const fields = dedupeAttributeErrors(e.fields);
  if (fields !== e.fields) delete (e.fields as Record<string, string[]>).attributes;
  for (const k of ["size_value", "size_unit"]) {
    if (e.fields[k]) {
      e.fields.size = [...(e.fields.size ?? []), ...e.fields[k]];
      delete e.fields[k];
    }
  }
  return e;
}

function Shell({ orgId, t, status, children }: { orgId: string; t: ReturnType<typeof useTranslations<"listings.wizard">>; status?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-4xl space-y-5 p-4 md:p-6">
      <Link href={`/w/${orgId}/listings`} className="inline-flex min-h-6 items-center gap-1 text-sm text-muted hover:text-default">
        <ArrowLeft aria-hidden className="size-4 rtl:-scale-x-100" />
        {t("backToList")}
      </Link>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold text-default">{t("title")}</h1>
        {status}
      </div>
      {children}
    </div>
  );
}

function SaveStatus({ state, t, onRetry }: { state: SaveState; t: ReturnType<typeof useTranslations<"listings.wizard">>; onRetry: () => void }) {
  return (
    <span role="status" className="inline-flex items-center gap-1.5 text-xs text-muted">
      {state === "saving" && (<><Loader2 aria-hidden className="size-3.5 animate-spin" />{t("saving")}</>)}
      {(state === "saved" || state === "idle") && (<><Check aria-hidden className="size-3.5" />{t("savedDraft")}</>)}
      {state === "error" && (
        <>
          <CloudOff aria-hidden className="size-3.5 text-danger-fg" />
          <span className="text-danger-fg">{t("saveFailed")}</span>
          <Button variant="link" size="sm" onClick={onRetry}>{t("retry")}</Button>
        </>
      )}
    </span>
  );
}

function WizardReview({
  orgId,
  listingId,
  values,
  onEdit,
  beforeSubmit,
  onSubmitting,
}: {
  orgId: string;
  listingId: string;
  values: ListingFormValues;
  onEdit: (s: FormSection | "photos") => void;
  beforeSubmit: () => Promise<boolean>;
  onSubmitting: (busy: boolean) => void;
}) {
  const router = useRouter();
  const toast = useToast();
  const l = useTranslations("listings.lifecycle");
  const listing = useListing(orgId, listingId);
  const lifecycle = useListingLifecycle(orgId, listingId, { can_manage: true }) // the creator manages their draft;
  const transition = useTransitionListing(orgId, listingId);
  const [error, setError] = useState<ApiError | null>(null);
  return (
    <ListingReview
      values={values}
      photos={listing.data?.images?.length ?? 0}
      allowed={lifecycle.data?.allowed ?? []}
      loadingAllowed={lifecycle.isPending}
      onEdit={onEdit}
      busy={transition.isPending}
      error={error}
      onSubmit={async (to) => {
        setError(null);
        if (!(await beforeSubmit())) return;
        onSubmitting(true);
        try {
          await transition.mutateAsync({ to, reason: "" });
          toast({ tone: "success", title: l(to === "published" ? "done.publish" : "done.submit_review") });
          router.push(`/w/${orgId}/listings/${encodeURIComponent(listingId)}`);
        } catch (e) {
          onSubmitting(false);
          setError(toApiError(e));
        }
      }}
    />
  );
}
