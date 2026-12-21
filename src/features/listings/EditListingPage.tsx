"use client";

/**
 * SCR-ORG-063 Edit listing (FE-PROP-003): the wizard's sections on one page
 * with a section nav; Save sends a PATCH of the changed fields only. Server
 * 400s land on their fields. Photos are managed on the detail page's Photos
 * tab (linked). Status changes stay on the detail page.
 */
import { ArrowLeft } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton } from "@/components/ui/Skeleton";
import { Alert, Card } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { applyServerErrors, FormErrorSummary, useZodForm } from "@/lib/forms";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { useListing, useListingLifecycle, useListingTaxonomy, useUpdateListing, type ListingDetail } from "./api";
import {
  emptyListingForm,
  FORM_FIELDS,
  FORM_SECTIONS,
  formToPayload,
  listingToForm,
  formFieldOfServerField,
  payloadDiff,
  type ListingFormValues,
  type ListingPayload,
} from "./form";
import { ListingAssistant } from "./ListingAssistant";
import { DetailsSection, LocationSection, PriceSection, TypeSection } from "./ListingFormSections";
import { ListingsNoAccess, useListingsAllowed } from "./ListingsPage";
import { remapSizeError, useListingFormSchema, useOrgMarket } from "./NewListingPage";

export function EditListingPage({ orgId, listingId }: { orgId: string; listingId: string }) {
  if (!useListingsAllowed()) return <ListingsNoAccess />;
  return <EditListing orgId={orgId} listingId={listingId} />;
}

function EditListing({ orgId, listingId }: { orgId: string; listingId: string }) {
  const t = useTranslations("listings.edit");
  const listing = useListing(orgId, listingId);
  const lifecycle = useListingLifecycle(orgId, listingId, listing.data);
  const detailHref = `/w/${orgId}/listings/${encodeURIComponent(listingId)}`;

  const back = (
    <Link href={detailHref} className="inline-flex min-h-6 items-center gap-1 text-sm text-muted hover:text-default">
      <ArrowLeft aria-hidden className="size-4 rtl:-scale-x-100" />
      {t("backToListing")}
    </Link>
  );

  // Wait for the manage check too, so a read-only viewer never sees the form flash.
  if (listing.isPending || (listing.isSuccess && lifecycle.isPending)) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 p-4 md:p-6" aria-busy>
        {back}
        <Skeleton className="h-96 w-full rounded-card" />
      </div>
    );
  }
  if (listing.error) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 p-4 md:p-6">
        {back}
        <ErrorState headingLevel={1} error={listing.error} onRetry={() => listing.refetch()} variant="page" />
      </div>
    );
  }
  // Only managers may edit (transitions/ 403 → null); the PATCH would 403 anyway.
  if (lifecycle.isSuccess && lifecycle.data === null) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 p-4 md:p-6">
        {back}
        <EmptyState title={t("noAccessTitle")} description={t("noAccessBody")} />
      </div>
    );
  }

  return <EditForm orgId={orgId} listingId={listingId} detail={listing.data!} back={back} detailHref={detailHref} />;
}

function EditForm({ orgId, listingId, detail, back, detailHref }: { orgId: string; listingId: string; detail: ListingDetail; back: ReactNode; detailHref: string }) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("listings.edit");
  const w = useTranslations("listings.wizard");
  const locale = useLocale();
  const router = useRouter();
  const toast = useToast();
  // The listing's own market (its country), not necessarily the organization's.
  const market = useOrgMarket(orgId, detail.country);
  const taxonomy = useListingTaxonomy(market.code, locale);
  const update = useUpdateListing(orgId, listingId);
  const [initial] = useState(() => listingToForm(detail, emptyListingForm(market)));
  const formSchema = useListingFormSchema(market);
  const form = useZodForm(formSchema, { defaultValues: initial });
  const [saved, setSaved] = useState<ListingPayload>(() => formToPayload(initial));
  const [formError, setFormError] = useState<string | null>(null);

  // Leaving with unsaved changes: the browser's own prompt (in-app links are plain navigation).
  const dirty = form.formState.isDirty;
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const submit = form.handleSubmit((values) => {
    setFormError(null);
    const diff = payloadDiff(formToPayload(values as ListingFormValues), saved);
    if (Object.keys(diff).length === 0) {
      router.push(detailHref);
      return;
    }
    update.mutate(diff, {
      onSuccess: () => {
        setSaved((s) => ({ ...s, ...diff }));
        form.reset(values);
        toast({ tone: "success", title: t("saved") });
        router.push(detailHref);
      },
      onError: (err) => {
        const e = remapSizeError(err);
        const known = Object.keys(e.fields).map(formFieldOfServerField).filter(Boolean) as Array<keyof ListingFormValues>;
        const rest = applyServerErrors(form, e, [...FORM_FIELDS, ...known], errorMessage);
        setFormError(rest.length || Object.keys(e.fields).length === 0 ? errorMessage(e) : null);
      },
    });
  });

  const sections = {
    type: <TypeSection form={form} taxonomy={taxonomy.data} rentPeriod={market.rentPeriod} />,
    location: <LocationSection form={form} market={market.code} />,
    details: <DetailsSection orgId={orgId} form={form} taxonomy={taxonomy.data} market={market} />,
    price: <PriceSection form={form} rentPeriod={market.rentPeriod} />,
  };

  return (
    <div className="mx-auto max-w-5xl space-y-5 p-4 md:p-6">
      {back}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="min-w-0 text-2xl font-semibold text-default">{/* UX-AUD-101: the title keeps its own direction ("8 Marla Plot" stayed whole in Urdu and Arabic). */}
          {t.rich("title", { title: detail.title, b: (c) => <bdi>{c}</bdi> })}</h1>
        <ListingAssistant
          orgId={orgId}
          listingId={listingId}
          form={form}
          taxonomy={taxonomy.data}
          autosaves={false}
          unsaved={dirty}
          onGoTo={(s, field) => {
            if (s === "photos") return router.push(`${detailHref}?tab=photos`);
            document.getElementById(`section-${s}`)?.scrollIntoView({ block: "start" });
            const name = field ? formFieldOfServerField(field) : null;
            if (name) requestAnimationFrame(() => form.setFocus(name));
          }}
        />
      </div>
      <div className="grid gap-6 lg:grid-cols-[12rem_minmax(0,1fr)]">
        <nav aria-label={t("sections")} className="lg:sticky lg:top-4 lg:self-start">
          <ul className="flex flex-wrap gap-2 lg:flex-col lg:gap-1">
            {FORM_SECTIONS.map((s) => (
              <li key={s}>
                <a href={`#section-${s}`} className="block rounded-control px-2 py-1 text-sm text-muted hover:bg-subtle hover:text-default">
                  {w(`steps.${s}`)}
                </a>
              </li>
            ))}
            <li>
              <Link href={`${detailHref}?tab=photos`} className="block rounded-control px-2 py-1 text-sm text-muted hover:bg-subtle hover:text-default">
                {w("steps.photos")}
              </Link>
            </li>
          </ul>
        </nav>
        <form noValidate onSubmit={submit} className="space-y-5">
          <FormErrorSummary errors={form.formState.errors} />
          {formError && <Alert tone="danger" title={formError} />}
          {FORM_SECTIONS.map((s) => (
            <Card key={s} className="p-4 md:p-6">
              <section id={`section-${s}`} aria-labelledby={`section-${s}-title`} className="scroll-mt-4">
                <h2 id={`section-${s}-title`} className="mb-4 text-lg font-semibold text-default">{w(`steps.${s}`)}</h2>
                {sections[s]}
              </section>
            </Card>
          ))}
          <div className="sticky bottom-0 z-10 flex justify-end gap-2 border-t border-default bg-canvas/95 py-3 backdrop-blur">
            <Button variant="secondary" onClick={() => router.push(detailHref)}>{t("cancel")}</Button>
            <Button type="submit" loading={update.isPending}>{t("save")}</Button>
          </div>
        </form>
      </div>
    </div>
  );
}
