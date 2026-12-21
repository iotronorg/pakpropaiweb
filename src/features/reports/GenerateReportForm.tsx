"use client";

/** The AI report form, shared by the console (FE-ADMIN-017) and the workspace (FE-ANL-005). Messages `admin.reports.*`. */
import type { QueryKey } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useId, useState, type FormEvent, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Alert, Card } from "@/components/ui/Surface";
import { ownMessage, toApiError } from "@/lib/api/errors";
import { useGenerateReport } from "./api";
import { NEEDS_PROPERTY, OWNERSHIP_TYPES, REPORT_TYPES, checkGenerate, type GenerateInput, type OwnershipType, type ReportType } from "./generate";

const EMPTY: Omit<GenerateInput, "report_type"> = {
  property_id: "",
  monthly_income: "",
  existing_emis: "",
  property_value: "",
  ownership_type: "filer",
  holding_years: "",
  purchase_price: "",
};

export type PropertyControl = (p: { value: string; onChange: (v: string) => void; invalid: boolean }) => ReactNode;

/**
 * Asks for an AI report. `propertyControl` is how the listing is chosen (the console types its id, the workspace
 * picks one of the organization's listings); without it, an id box.
 */
export function GenerateReportForm({ onQueued, mineKey, propertyControl }: { onQueued: (m: string) => void; mineKey: QueryKey; propertyControl?: PropertyControl }) {
  const t = useTranslations("admin.reports.generate");
  const tt = useTranslations("admin.reports.type");
  const tu = useTranslations("ui");
  const gen = useGenerateReport(mineKey);
  const [v, setV] = useState<GenerateInput>({ report_type: "property_analysis", ...EMPTY });
  const [errors, setErrors] = useState<Partial<Record<keyof GenerateInput, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const need = NEEDS_PROPERTY[v.report_type];
  const titleId = useId();
  const set = (k: Exclude<keyof typeof EMPTY, "ownership_type">) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setV((x) => ({ ...x, [k]: e.target.value }));
    setErrors((x) => ({ ...x, [k]: undefined }));
  };

  async function submit(e: FormEvent) {
    e.preventDefault();
    setFormError(null);
    const local = checkGenerate(v);
    if (Object.keys(local).length > 0) return setErrors(Object.fromEntries(Object.entries(local).map(([k, m]) => [k, t(`error.${m}`)])));
    try {
      await gen.mutateAsync(v);
      onQueued(t("queued", { type: tt(`${v.report_type}.name`) }));
      setV((x) => ({ report_type: x.report_type, ...EMPTY }));
      setErrors({});
    } catch (err) {
      const apiErr = toApiError(err);
      if (apiErr.status === 404) return setErrors({ property_id: t(propertyControl ? "pick.notFound" : "error.notFound") });
      if (apiErr.status === 429) return setFormError(t("error.throttled"));
      setFormError(ownMessage(err) ?? tu(`error.message.${apiErr.kind}`));
    }
  }

  return (
    <Card className="p-4">
      <form onSubmit={submit} noValidate className="space-y-4" aria-labelledby={titleId}>
        <div>
          <h2 id={titleId} className="text-lg font-semibold text-default">
            {t("title")}
          </h2>
          <p className="text-sm text-muted">{t("help")}</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Field label={t("type")} helper={tt(`${v.report_type}.help`)}>
            <Select
              value={v.report_type}
              onValueChange={(k) => {
                setV({ report_type: k as ReportType, ...EMPTY });
                setErrors({});
                setFormError(null);
              }}
              options={REPORT_TYPES.map((k) => ({ value: k, label: tt(`${k}.name`) }))}
            />
          </Field>
          {need !== "none" && (
            <Field
              label={t(propertyControl ? "pick.label" : "property")}
              helper={propertyControl ? t(need === "required" ? "pick.help" : "pick.optional") : need === "required" ? t("propertyHelp") : t("propertyOptional")}
              error={errors.property_id}
              required={need === "required"}
            >
              {propertyControl ? (
                propertyControl({
                  value: v.property_id,
                  onChange: (id) => {
                    setV((x) => ({ ...x, property_id: id }));
                    setErrors((x) => ({ ...x, property_id: undefined }));
                  },
                  invalid: Boolean(errors.property_id),
                })
              ) : (
                <Input dir="ltr" autoComplete="off" maxLength={36} value={v.property_id} onChange={set("property_id")} />
              )}
            </Field>
          )}
          {v.report_type === "loan_eligibility" && (
            <>
              <Field label={t("income")} helper={t("amountHelp")} error={errors.monthly_income} required>
                <Input dir="ltr" inputMode="decimal" autoComplete="off" value={v.monthly_income} onChange={set("monthly_income")} />
              </Field>
              <Field label={t("value")} helper={t("amountHelp")} error={errors.property_value} required>
                <Input dir="ltr" inputMode="decimal" autoComplete="off" value={v.property_value} onChange={set("property_value")} />
              </Field>
              <Field label={t("emis")} helper={t("emisHelp")} error={errors.existing_emis}>
                <Input dir="ltr" inputMode="decimal" autoComplete="off" value={v.existing_emis} onChange={set("existing_emis")} />
              </Field>
            </>
          )}
          {v.report_type === "tax_advisory" && (
            <>
              <Field label={t("ownership")} helper={t("ownershipHelp")}>
                <Select
                  value={v.ownership_type}
                  onValueChange={(k) => setV((x) => ({ ...x, ownership_type: k as OwnershipType }))}
                  options={OWNERSHIP_TYPES.map((k) => ({ value: k, label: t(`ownershipType.${k}`) }))}
                />
              </Field>
              <Field label={t("value")} helper={t("valueOptional")} error={errors.property_value}>
                <Input dir="ltr" inputMode="decimal" autoComplete="off" value={v.property_value} onChange={set("property_value")} />
              </Field>
              <Field label={t("purchase")} helper={t("purchaseHelp")} error={errors.purchase_price}>
                <Input dir="ltr" inputMode="decimal" autoComplete="off" value={v.purchase_price} onChange={set("purchase_price")} />
              </Field>
              <Field label={t("years")} helper={t("yearsHelp")} error={errors.holding_years}>
                <Input dir="ltr" inputMode="numeric" autoComplete="off" maxLength={3} value={v.holding_years} onChange={set("holding_years")} />
              </Field>
            </>
          )}
          <div className="flex items-end">
            <Button type="submit" loading={gen.isPending}>
              {t("submit")}
            </Button>
          </div>
        </div>
        {formError && <Alert tone="danger" title={formError} />}
      </form>
    </Card>
  );
}
