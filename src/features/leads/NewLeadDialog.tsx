"use client";

/**
 * SCR-ORG-012 New lead (FE-CRM-012), against pakpropai@c045d69 apps/leads/manual.py:
 *   POST leads/ {phone, name, intent?, budget_min?, budget_max?, location_interest?, notes?, assigned_agent_id?}
 *     201 the lead · 409 lead.duplicate {lead_id | null} · 403 the role can't add leads
 * Agents always add for themselves, so only staff (`leads.assign`) choose an agent. Repeating the same
 * details reuses the Idempotency-Key; changing any detail makes a new one.
 */
import { isAxiosError } from "axios";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogContent } from "@/components/ui/Dialog";
import { Field } from "@/components/ui/Field";
import { Input, Textarea } from "@/components/ui/Input";
import { MoneyInput, PhoneInput } from "@/components/ui/MarketInputs";
import { Select } from "@/components/ui/Select";
import { Alert } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { newIdempotencyKey } from "@/lib/api";
import { toApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { isPlausiblePhone } from "@/lib/format/phone";
import { useMarketConfig } from "@/lib/market/api";
import { FALLBACK_MARKETS, DEFAULT_MARKET, type MarketCode } from "@/lib/market/fallback";
import { useCan } from "@/lib/permissions/react";
import { useSession } from "@/lib/session/use-session";
import { leadHref, useAssignees, useCreateLead, type NewLead } from "./api";
import { LIST_INTENTS } from "./list-query";

const NONE = "__none";
type FieldName = "name" | "phone" | "intent" | "budget_min" | "budget_max" | "location_interest" | "notes" | "assigned_agent_id";
const FIELDS: FieldName[] = ["name", "phone", "intent", "budget_min", "budget_max", "location_interest", "notes", "assigned_agent_id"];
const fieldId = (f: FieldName) => `new-lead-${f}`;

export function NewLeadDialog({ orgId, onClose }: { orgId: string; onClose: () => void }) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("leadList.new");
  const tLead = useTranslations("lead");
  const router = useRouter();
  const toast = useToast();
  const canAssign = useCan("leads.assign");
  const agents = useAssignees(orgId, canAssign);
  const create = useCreateLead(orgId);
  const { data: session } = useSession();
  const marketCode = session?.memberships.find((m) => m.organization.id === orgId)?.organization.market || null;
  const { currency } = useMarketConfig(marketCode);
  const phoneCountry = marketCode && marketCode in FALLBACK_MARKETS ? (marketCode as MarketCode) : DEFAULT_MARKET;

  const [v, setV] = useState({ name: "", phone: "", intent: NONE, location_interest: "", notes: "", agent: NONE });
  const [budget, setBudget] = useState<{ min: number | null; max: number | null }>({ min: null, max: null });
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [duplicate, setDuplicate] = useState<{ leadId: string | null } | null>(null);
  const [key, setKey] = useState(newIdempotencyKey);

  function changed(field: FieldName) {
    setErrors((e) => ({ ...e, [field]: undefined }));
    setFailure(null);
    setDuplicate(null);
    setKey(newIdempotencyKey());
  }
  function show(found: Partial<Record<FieldName, string>>) {
    setErrors(found);
    const first = FIELDS.find((f) => found[f]);
    if (first) requestAnimationFrame(() => document.getElementById(fieldId(first))?.focus());
  }

  function submit() {
    if (create.isPending) return;
    const found: Partial<Record<FieldName, string>> = {};
    if (!v.name.trim()) found.name = t("nameRequired");
    if (!isPlausiblePhone(v.phone)) found.phone = t("phoneInvalid");
    if (budget.min != null && budget.max != null && budget.min > budget.max) found.budget_min = t("budgetOrder");
    setFailure(null);
    setDuplicate(null);
    show(found);
    if (Object.keys(found).length) return;

    const body: NewLead = { name: v.name.trim(), phone: v.phone };
    if (v.intent !== NONE) body.intent = v.intent;
    if (budget.min != null) body.budget_min = budget.min;
    if (budget.max != null) body.budget_max = budget.max;
    if (v.location_interest.trim()) body.location_interest = v.location_interest.trim();
    if (v.notes.trim()) body.notes = v.notes.trim();
    if (canAssign && v.agent !== NONE) body.assigned_agent_id = Number(v.agent);

    create.mutate(
      { body, key },
      {
        onSuccess: (lead) => {
          toast({ tone: "success", title: t("done", { name: body.name }) });
          onClose();
          router.push(leadHref(orgId, lead.id));
        },
        onError: (e) => {
          const err = toApiError(e);
          if (err.code === "lead.duplicate") {
            const id: unknown = isAxiosError(e) ? (e.response?.data as { lead_id?: unknown } | undefined)?.lead_id : null;
            setDuplicate({ leadId: typeof id === "string" ? id : null });
            return;
          }
          const known: typeof found = {};
          for (const f of FIELDS) if (err.fieldError(f)) known[f] = err.fieldError(f);
          if (Object.keys(known).length) show(known);
          else setFailure(err.status === 403 ? t("forbidden") : errorMessage(e));
        },
      },
    );
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        title={t("title")}
        description={t("body")}
        footer={
          <>
            <Button variant="secondary" onClick={onClose}>
              {t("cancel")}
            </Button>
            <Button type="submit" form="new-lead" loading={create.isPending}>
              {t("submit")}
            </Button>
          </>
        }
      >
        <form
          id="new-lead"
          noValidate
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            submit();
          }}
        >
          <Field id={fieldId("name")} label={t("name")} error={errors.name} required>
            <Input
              maxLength={100}
              autoComplete="off"
              value={v.name}
              onChange={(e) => {
                setV({ ...v, name: e.target.value });
                changed("name");
              }}
            />
          </Field>
          <Field id={fieldId("phone")} label={t("phone")} error={errors.phone} required>
            <PhoneInput
              countryLabel={t("phoneCountry")}
              defaultCountry={phoneCountry}
              value={v.phone}
              onChange={(phone) => {
                setV({ ...v, phone });
                changed("phone");
              }}
            />
          </Field>
          <Field id={fieldId("intent")} label={t("intent")} error={errors.intent}>
            <Select
              value={v.intent}
              onValueChange={(intent) => {
                setV({ ...v, intent });
                changed("intent");
              }}
              options={[{ value: NONE, label: t("notSure") }, ...LIST_INTENTS.map((i) => ({ value: i, label: tLead(`intents.${i}`) }))]}
            />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            {(["min", "max"] as const).map((side) => (
              <Field key={side} id={fieldId(`budget_${side}`)} label={t(`budget_${side}`)} error={errors[`budget_${side}`]}>
                {/* The API stores whole amounts. */}
                <MoneyInput
                  currency={currency}
                  maxFractionDigits={0}
                  value={budget[side]}
                  onChange={(n) => {
                    setBudget({ ...budget, [side]: n });
                    changed(`budget_${side}`);
                  }}
                />
              </Field>
            ))}
          </div>
          <Field id={fieldId("location_interest")} label={t("location")} error={errors.location_interest}>
            <Input
              maxLength={100}
              value={v.location_interest}
              onChange={(e) => {
                setV({ ...v, location_interest: e.target.value });
                changed("location_interest");
              }}
            />
          </Field>
          {canAssign && (
            <Field id={fieldId("assigned_agent_id")} label={t("agent")} error={errors.assigned_agent_id} helper={agents.error ? t("agentsFailed") : undefined}>
              <Select
                value={v.agent}
                disabled={!agents.data}
                onValueChange={(agent) => {
                  setV({ ...v, agent });
                  changed("assigned_agent_id");
                }}
                options={[{ value: NONE, label: t("noAgent") }, ...(agents.data ?? []).map((a) => ({ value: String(a.id), label: a.name }))]}
              />
            </Field>
          )}
          <Field id={fieldId("notes")} label={t("notes")} error={errors.notes}>
            <Textarea
              rows={3}
              maxLength={5000}
              value={v.notes}
              onChange={(e) => {
                setV({ ...v, notes: e.target.value });
                changed("notes");
              }}
            />
          </Field>
          <div aria-live="polite">
            {duplicate && (
              <Alert
                tone="warning"
                title={t("duplicateTitle")}
                action={
                  duplicate.leadId && (
                    <Link href={leadHref(orgId, duplicate.leadId)} className="font-medium underline">
                      {t("openLead")}
                    </Link>
                  )
                }
              >
                {duplicate.leadId ? t("duplicateMine") : t("duplicateOther")}
              </Alert>
            )}
            {failure && <Alert tone="danger" title={failure} />}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
