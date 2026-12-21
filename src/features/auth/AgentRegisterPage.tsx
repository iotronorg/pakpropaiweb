"use client";

/**
 * SCR-AUTH-004 agent registration (FE-AUTH-005), against pakpropai@c045d69:
 *   agents/register/ → 201 {otp_required, phone}; the account stays inactive until it is approved
 *   auth/registration/verify-otp/ {phone, code} → 200; it does not sign in
 * Account → work profile → code → "application sent". There is no public list of organizations, so an
 * agent joining a team is invited by it (the old picker sent `parent_organization`, which the API ignores).
 */
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/Button";
import { Checkbox, RadioGroup } from "@/components/ui/Choice";
import { Field } from "@/components/ui/Field";
import { Input, Textarea } from "@/components/ui/Input";
import { PhoneInput } from "@/components/ui/MarketInputs";
import { Stepper } from "@/components/ui/Stepper";
import { Alert } from "@/components/ui/Surface";
import { registerAgent, sendOtp, verifyRegistrationOtp } from "@/lib/api";
import { toApiError } from "@/lib/api/errors";
import { isPlausiblePhone } from "@/lib/format/phone";
import { AuthCard, AuthShell, CodeField, FormError, linkClass, passwordIssue, PasswordField, ResendButton, TermsNote, useCommonError, useServerFields } from "./parts";

const AGENT_TYPES = ["individual", "agency", "developer"] as const;
const SPECIALIZATIONS = ["residential_buy", "residential_rent", "commercial", "plots", "new_projects", "luxury", "industrial"] as const;

const ACCOUNT_FIELDS = ["name", "phone", "email", "password", "confirm"] as const;
const PROFILE_FIELDS = ["agent_type", "company_name", "designation", "license_number", "years_experience", "primary_city", "cities", "areas", "specializations", "whatsapp_number", "bio"] as const;
type FieldName = (typeof ACCOUNT_FIELDS)[number] | (typeof PROFILE_FIELDS)[number];
type TextName = Exclude<FieldName, "specializations">;
type Errors = Partial<Record<FieldName, string>>;

const BLANK: Record<TextName, string> = {
  name: "", phone: "", email: "", password: "", confirm: "", agent_type: "individual", company_name: "", designation: "",
  license_number: "", years_experience: "", primary_city: "", cities: "", areas: "", whatsapp_number: "", bio: "",
};

const EMAIL = /^\S+@\S+\.\S+$/;
/** "Dubai, Sharjah" → ["Dubai", "Sharjah"] (Arabic and Urdu commas too). */
export const splitList = (s: string) => s.split(/[,،]/).map((x) => x.trim()).filter(Boolean);

type Step = "account" | "profile" | "code" | "done";

/**
 * The number whose code we wait for, kept for this tab: after a reload the form would refuse the same number as
 * already in use, with no way back to the code (KI-FE-100). Gone once the number is verified or another is chosen.
 */
const PENDING_KEY = "realtron_agent_code_phone";
function readPending(): string {
  try {
    return sessionStorage.getItem(PENDING_KEY) ?? "";
  } catch {
    return "";
  }
}
function writePending(phone: string | null) {
  try {
    if (phone) sessionStorage.setItem(PENDING_KEY, phone);
    else sessionStorage.removeItem(PENDING_KEY);
  } catch {
    // No storage (private mode): a reload loses the step, as before.
  }
}
const never = () => () => {};

export function AgentRegisterPage() {
  const t = useTranslations("auth");
  const common = useCommonError();
  const serverFields = useServerFields();
  const pending = useSyncExternalStore(never, readPending, () => "");
  const [chosen, setStep] = useState<Step | null>(null);
  const step: Step = chosen ?? (pending ? "code" : "account");
  const [v, setV] = useState(BLANK);
  const [specs, setSpecs] = useState<string[]>([]);
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function set(name: TextName, value: string) {
    setV((x) => ({ ...x, [name]: value }));
    setErrors((x) => ({ ...x, [name]: undefined }));
  }
  function show(found: Errors) {
    setErrors(found);
    const first = [...ACCOUNT_FIELDS, ...PROFILE_FIELDS].find((f) => found[f]);
    if (first) requestAnimationFrame(() => document.getElementById(first)?.focus());
  }

  function toProfile() {
    const found: Errors = {};
    if (!v.name.trim()) found.name = t("required");
    if (!isPlausiblePhone(v.phone)) found.phone = t("phone.invalid");
    if (v.email.trim() && !EMAIL.test(v.email.trim())) found.email = t("emailInvalid");
    const issue = passwordIssue(v.password);
    if (issue) found.password = t(`password.${issue}`);
    if (v.confirm !== v.password) found.confirm = t("password.mismatch");
    setFormError(null);
    show(found);
    if (!Object.keys(found).length) setStep("profile");
  }

  async function submit() {
    if (busy) return;
    const found: Errors = {};
    const years = v.years_experience.trim();
    if (years && !/^\d{1,2}$/.test(years)) found.years_experience = t("agent.yearsInvalid");
    if (v.whatsapp_number && !isPlausiblePhone(v.whatsapp_number)) found.whatsapp_number = t("phone.invalid");
    setFormError(null);
    show(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await registerAgent({
        name: v.name.trim(),
        phone: v.phone,
        email: v.email.trim(),
        password: v.password,
        agent_type: v.agent_type,
        company_name: v.agent_type === "individual" ? "" : v.company_name.trim(),
        designation: v.designation.trim(),
        license_number: v.license_number.trim(),
        years_experience: years ? Number(years) : 0,
        primary_city: v.primary_city.trim(),
        cities: splitList(v.cities),
        areas: splitList(v.areas),
        specializations: specs,
        whatsapp_number: v.whatsapp_number,
        bio: v.bio.trim(),
      });
      writePending(v.phone);
      setStep("code");
    } catch (e) {
      const shared = common(e);
      const fields = serverFields(e);
      const known: Errors = {};
      for (const f of [...ACCOUNT_FIELDS, ...PROFILE_FIELDS]) if (fields[f]) known[f] = fields[f];
      if (shared) setFormError(shared);
      else if (Object.keys(known).length) {
        if (ACCOUNT_FIELDS.some((f) => known[f])) setStep("account");
        show(known);
      } else setFormError(Object.values(fields)[0] ?? t("errors.server"));
    } finally {
      setBusy(false);
    }
  }

  if (step === "done") {
    return (
      <AuthShell title={t("agent.doneTitle")}>
        <AuthCard>
          <Alert tone="success" title={t("agent.doneAlert")}>
            {t("agent.doneBody")}
          </Alert>
          <p className="text-sm">
            <Link href="/login" className={linkClass}>
              {t("backToSignIn")}
            </Link>
          </p>
        </AuthCard>
      </AuthShell>
    );
  }
  if (step === "code") {
    return (
      <AgentCode
        phone={v.phone || pending}
        onDone={() => {
          writePending(null);
          setStep("done");
        }}
        onOtherNumber={() => {
          writePending(null);
          setStep("account");
        }}
      />
    );
  }

  const text = (name: TextName, label: string, props: React.ComponentProps<typeof Input> & { helper?: string } = {}) => {
    const { helper, required, ...rest } = props;
    return (
      <Field name={name} label={label} helper={helper} error={errors[name]} required={required}>
        <Input size="lg" maxLength={200} value={v[name]} onChange={(e) => set(name, e.target.value)} {...rest} />
      </Field>
    );
  };
  const phone = (name: "phone" | "whatsapp_number", label: string, helper: string, required: boolean) => (
    <Field name={name} label={label} helper={helper} error={errors[name]} required={required}>
      <PhoneInput size="lg" countryLabel={t("phone.country")} value={v[name]} onChange={(x) => set(name, x)} />
    </Field>
  );

  return (
    <AuthShell
      wide
      title={t("agent.title")}
      subtitle={t("agent.subtitle")}
      footer={
        <>
          <p>{t.rich("haveAccount", { link: (c) => <Link className={linkClass} href="/login">{c}</Link> })}</p>
          <p>{t.rich("login.newOrg", { link: (c) => <Link className={linkClass} href="/register/organization">{c}</Link> })}</p>
        </>
      }
    >
      <Stepper
        orientation="horizontal"
        label={t("agent.steps.label")}
        current={step === "account" ? 0 : 1}
        steps={(["account", "profile", "code"] as const).map((id) => ({ id, label: t(`agent.steps.${id}`) }))}
      />
      {step === "account" ? (
        <AuthCard key="account" onSubmit={toProfile}>
          {text("name", t("name"), { autoComplete: "name", required: true })}
          {phone("phone", t("phone.label"), t("phone.codeHelp"), true)}
          {text("email", t("agent.email"), { type: "email", dir: "ltr", autoComplete: "email", maxLength: 254 })}
          <PasswordField name="password" meter autoComplete="new-password" label={t("password.create")} value={v.password} onChange={(x) => set("password", x)} error={errors.password} />
          <PasswordField name="confirm" autoComplete="new-password" label={t("password.confirm")} value={v.confirm} onChange={(x) => set("confirm", x)} error={errors.confirm} />
          <Button type="submit" size="lg" className="w-full">
            {t("continue")}
          </Button>
        </AuthCard>
      ) : (
        <AuthCard key="profile" onSubmit={() => void submit()}>
          <Field group label={t("agent.type")} error={errors.agent_type} required>
            <RadioGroup
              name="agent_type"
              value={v.agent_type}
              onValueChange={(x) => set("agent_type", x)}
              options={AGENT_TYPES.map((x) => ({ value: x, label: t(`agent.types.${x}`) }))}
            />
          </Field>
          {v.agent_type !== "individual" && (
            <>
              <Alert tone="info" title={t("agent.teamTitle")}>
                {t("agent.teamBody")}
              </Alert>
              {text("company_name", t("agent.company"), { autoComplete: "organization" })}
            </>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            {text("designation", t("agent.designation"), { maxLength: 100, autoComplete: "organization-title" })}
            {text("license_number", t("agent.licence"), { maxLength: 100, dir: "ltr", helper: t("agent.licenceHelp") })}
            {text("years_experience", t("agent.years"), { inputMode: "numeric", maxLength: 2, dir: "ltr" })}
            {text("primary_city", t("agent.city"), { maxLength: 100, autoComplete: "address-level2" })}
            {text("cities", t("agent.cities"), { helper: t("agent.commas") })}
            {text("areas", t("agent.areas"), { helper: t("agent.commas"), maxLength: 500 })}
          </div>
          <Field group label={t("agent.specializations")} error={errors.specializations}>
            <div className="grid sm:grid-cols-2">
              {SPECIALIZATIONS.map((s) => (
                <Checkbox
                  key={s}
                  label={t(`agent.specs.${s}`)}
                  checked={specs.includes(s)}
                  onChange={(e) => setSpecs((x) => (e.target.checked ? [...x, s] : x.filter((y) => y !== s)))}
                />
              ))}
            </div>
          </Field>
          {phone("whatsapp_number", t("agent.whatsapp"), t("agent.whatsappHelp"), false)}
          <Field name="bio" label={t("agent.bio")} helper={t("agent.bioHelp")} error={errors.bio}>
            <Textarea value={v.bio} onChange={(e) => set("bio", e.target.value)} maxLength={2000} />
          </Field>
          <FormError>{formError}</FormError>
          <TermsNote />
          <div className="flex flex-wrap justify-between gap-3">
            <Button type="button" variant="secondary" size="lg" onClick={() => setStep("account")}>
              {t("back")}
            </Button>
            <Button type="submit" size="lg" loading={busy}>
              {t("agent.submit")}
            </Button>
          </div>
        </AuthCard>
      )}
    </AuthShell>
  );
}

function AgentCode({ phone, onDone, onOtherNumber }: { phone: string; onDone: () => void; onOtherNumber: () => void }) {
  const t = useTranslations("auth");
  const common = useCommonError();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function verify() {
    if (busy || code.length < 6) return;
    setBusy(true);
    setError(null);
    try {
      await verifyRegistrationOtp(phone, code);
      onDone();
    } catch (e) {
      setCode("");
      setError(common(e) ?? (toApiError(e).status === 400 ? t("code.wrong") : t("errors.server")));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthShell title={t("code.verifyTitle")} subtitle={t.rich("code.sentTo", { phone: () => <bdi dir="ltr">{phone}</bdi> })}>
      <AuthCard onSubmit={() => void verify()}>
        <CodeField value={code} onChange={setCode} />
        <FormError>{error}</FormError>
        <Button type="submit" size="lg" className="w-full" loading={busy} disabled={code.length < 6}>
          {t("agent.verify")}
        </Button>
        <ResendButton onResend={() => sendOtp(phone, "registration_verify")} onError={(e) => setError(common(e) ?? t("code.sendFailed"))} />
        <Button type="button" variant="ghost" className="w-full" onClick={onOtherNumber}>
          {t("code.otherNumber")}
        </Button>
      </AuthCard>
    </AuthShell>
  );
}
