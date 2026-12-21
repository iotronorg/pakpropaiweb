"use client";

/**
 * Wizard review step: what will be published, a way back to each section,
 * and the submit buttons the backend allows (published / pending_review from
 * `transitions/`). A 400 lists the missing items with a link to their step.
 */
import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Alert } from "@/components/ui/Surface";
import { useSubtypeName } from "@/lib/labels";
import type { ApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { formatArea, formatNumber, type AppLocale } from "@/lib/format";
import { listingPrice } from "@/lib/listings";
import { dedupeAttributeErrors, sectionOfServerField, type FormSection, type ListingFormValues } from "./form";
import { actionFor } from "./lifecycle";
import { licenceCodeKey } from "./licence-codes";

const SUBMIT_TARGETS = ["published", "pending_review"] as const;

export function ListingReview({
  values: v,
  photos,
  allowed,
  loadingAllowed,
  onEdit,
  onSubmit,
  busy,
  error,
}: {
  values: ListingFormValues;
  photos: number;
  allowed: string[];
  loadingAllowed: boolean;
  onEdit: (s: FormSection | "photos") => void;
  onSubmit: (to: string) => void;
  busy: boolean;
  error: ApiError | null;
}) {
  const t = useTranslations("listings");
  const w = useTranslations("listings.wizard");
  const f = useTranslations("listings.form");
  const subtypeName = useSubtypeName();
  const locale = useLocale() as AppLocale;
  const targets = SUBMIT_TARGETS.filter((s) => allowed.includes(s));
  const price = v.price_on_request ? t("priceOnRequest") : listingPrice(v, { locale });

  const sections: Array<{ id: FormSection | "photos"; rows: Array<[string, ReactNode | null]> }> = [
    { id: "type", rows: [[f("title"), v.title], [f("purpose"), t(`purpose.${v.purpose}`)], [f("category"), [t(`category.${v.category}`), v.subtype && subtypeName(v.subtype)].filter(Boolean).join(" · ")]] },
    { id: "location", rows: [[f("city"), v.city], [f("area"), v.location]] },
    {
      id: "details",
      rows: [
        [f("size"), v.size.value != null ? formatArea(v.size.value, v.size.unit, { locale }) : null],
        [f("bedrooms"), v.bedrooms != null ? formatNumber(v.bedrooms, { locale }) : null],
        [f("bathrooms"), v.bathrooms != null ? formatNumber(v.bathrooms, { locale }) : null],
        [f("description"), v.description.trim() ? w("descriptionChars", { count: v.description.trim().length }) : null],
      ],
    },
    { id: "price", rows: [[v.purpose === "sale" ? f("price") : f("rent"), price]] },
    { id: "photos", rows: [[w("steps.photos"), photos ? w("photoCount", { count: photos }) : null]] },
  ];

  return (
    <div className="space-y-5">
      <dl className="divide-y divide-default rounded-card border border-default">
        {sections.map((s) => (
          <div key={s.id} className="flex flex-wrap items-start gap-3 p-4">
            <div className="min-w-0 flex-1 space-y-1">
              <dt className="text-sm font-semibold text-default">{w(`steps.${s.id}`)}</dt>
              {s.rows.map(([label, value]) => (
                <dd key={label} className="flex gap-2 text-sm">
                  <span className="text-muted">{label}:</span>
                  {value ? <bdi className="text-default">{value}</bdi> : <span className="text-warning-fg">{w("missing")}</span>}
                </dd>
              ))}
            </div>
            <Button variant="link" size="sm" onClick={() => onEdit(s.id)} aria-label={w("editSection", { section: w(`steps.${s.id}`) })}>
              {w("edit")}
            </Button>
          </div>
        ))}
      </dl>

      {error && <SubmitError error={error} onEdit={onEdit} />}

      {loadingAllowed ? null : targets.length === 0 ? (
        <Alert tone="info" title={w("cannotSubmit")} />
      ) : (
        <div className="flex flex-wrap gap-2">
          {targets.map((to) => {
            const action = actionFor("draft", to)!;
            return (
              <Button key={to} onClick={() => onSubmit(to)} loading={busy} variant={to === "published" ? "primary" : "secondary"}>
                {t(`lifecycle.actions.${action}.label`)}
              </Button>
            );
          })}
        </div>
      )}
      {targets.length > 0 && <p className="text-xs text-muted">{targets.includes("published") ? w("publishNote") : w("reviewNote")}</p>}
    </div>
  );
}

function SubmitError({ error, onEdit }: { error: ApiError; onEdit: (s: FormSection | "photos") => void }) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("listings.lifecycle");
  const w = useTranslations("listings.wizard");
  const fields = Object.entries(dedupeAttributeErrors(error.fields));
  if (error.kind !== "validation" || fields.length === 0) return <Alert tone="danger" title={t("failedTitle")}>{errorMessage(error)}</Alert>;
  return (
    <Alert tone="danger" title={t("incompleteTitle")}>
      <ul className="mt-1 space-y-1">
        {fields.map(([field, messages]) => {
          const section = sectionOfServerField(field);
          return (
            <li key={field} className="flex flex-wrap items-baseline gap-x-2">
              <span>
                {/* Licence refusals by code (backend s51, FBG-146) in the reader's language; otherwise dotted keys
                    (attributes.rera_permit_number, organization.license_number) come with a full sentence. */}
                {licenceCodeKey(error, field) ? (
                  t(licenceCodeKey(error, field) as never)
                ) : field.includes(".") && messages[0] ? (
                  messages[0]
                ) : (
                  <>
                    {t.has(`fields.${field}` as never) ? t(`fields.${field}` as never) : field.replace(/_/g, " ")}
                    {messages[0] ? `: ${messages[0]}` : ""}
                  </>
                )}
              </span>
              {section && (
                <Button variant="link" size="sm" onClick={() => onEdit(section)}>
                  {w("fix")}
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </Alert>
  );
}
