"use client";

/**
 * SCR-AUTH-005 organization registration (FE-AUTH-005, FE-AUTH-008), against pakpropai@14b6d73 apps/organizations/views:
 *   organizations/register/ → 201 {otp_required, phone}; the account and organization exist from here on.
 *     400 `password: [reasons]` for common, numeric or too-similar passwords (FBG-087), shown in the page language
 *   organizations/register/verify-otp/ {phone, code} → answers like a sign-in, with the auth cookies
 *   auth/otp/send/ {phone, purpose: "org_registration"} → a new code while the sign-up waits for one (FBG-086);
 *     any other number gets the same 200. Signing in with the new password stays offered too.
 */
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { RadioGroup } from "@/components/ui/Choice";
import { Button } from "@/components/ui/Button";
import { Combobox } from "@/components/ui/Combobox";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { PhoneInput } from "@/components/ui/MarketInputs";
import { Alert } from "@/components/ui/Surface";
import { api, registerOrganization, sendOtp, verifyOrgRegistrationOtp } from "@/lib/api";
import { isPlausiblePhone, PHONE_COUNTRIES } from "@/lib/format/phone";
import { DEFAULT_MARKET, FALLBACK_MARKETS, type MarketCode } from "@/lib/market/fallback";
import { AuthCard, AuthShell, CodeField, FormError, linkClass, passwordIssue, PasswordField, ResendButton, TermsNote, useCommonError, useServerFields } from "./parts";
import { useCompleteSignIn } from "./use-complete-sign-in";

const ORG_TYPES = ["agency", "brokerage", "developer", "community_development", "enterprise"] as const;

/** Countries sign-up has always offered besides the markets; the backend takes any two-letter code. */
const OTHER_COUNTRIES = ["SA", "QA", "KW", "BH", "OM", "AU", "SG", "MY", "NG", "KE", "ZA", "IN", "BD", "TR", "DE", "FR", "NL"];

const FIELDS = ["org_name", "org_type", "country", "admin_name", "email", "phone", "password", "confirm"] as const;
type FieldName = (typeof FIELDS)[number];
type Errors = Partial<Record<FieldName, string>>;

const EMAIL = /^\S+@\S+\.\S+$/;

export function OrgRegisterPage() {
  const t = useTranslations("auth");
  const locale = useLocale();
  const common = useCommonError();
  const serverFields = useServerFields();
  const [v, setV] = useState<Record<FieldName, string>>({ org_name: "", org_type: "agency", country: "", admin_name: "", email: "", phone: "", password: "", confirm: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [codePhone, setCodePhone] = useState<string | null>(null);

  const markets = useQuery({
    queryKey: ["markets"],
    queryFn: () => api.get<{ results: { code: string }[] }>("/markets/").then((r) => r.data.results.map((m) => m.code)),
    staleTime: 60 * 60_000,
    retry: 1,
  });
  const marketCodes = markets.data ?? Object.keys(FALLBACK_MARKETS);
  const names = new Intl.DisplayNames([locale], { type: "region" });
  const countries = [...marketCodes, ...OTHER_COUNTRIES.filter((c) => !marketCodes.includes(c))].map((c) => ({ value: c, label: names.of(c) ?? c }));
  const noMarket = v.country !== "" && !marketCodes.includes(v.country);

  function set(name: FieldName, value: string) {
    setV((x) => ({ ...x, [name]: value }));
    setErrors((x) => ({ ...x, [name]: undefined }));
  }

  function show(found: Errors) {
    setErrors(found);
    const first = FIELDS.find((f) => found[f]);
    if (first) requestAnimationFrame(() => document.getElementById(first)?.focus());
  }

  async function submit() {
    if (busy) return;
    const found: Errors = {};
    for (const f of ["org_name", "admin_name", "country"] as const) if (!v[f].trim()) found[f] = t("required");
    if (!EMAIL.test(v.email.trim())) found.email = t("emailInvalid");
    if (!isPlausiblePhone(v.phone)) found.phone = t("phone.invalid");
    const issue = passwordIssue(v.password);
    if (issue) found.password = t(`password.${issue}`);
    if (v.confirm !== v.password) found.confirm = t("password.mismatch");
    setFormError(null);
    show(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    try {
      await registerOrganization({
        org_name: v.org_name.trim(),
        org_type: v.org_type,
        country: v.country,
        admin_name: v.admin_name.trim(),
        phone: v.phone,
        email: v.email.trim(),
        password: v.password,
      });
      setCodePhone(v.phone);
    } catch (e) {
      const shared = common(e);
      const fields = serverFields(e);
      const known: Errors = {};
      for (const f of FIELDS) if (fields[f]) known[f] = fields[f];
      if (shared) setFormError(shared);
      else if (Object.keys(known).length) show(known);
      else setFormError(Object.values(fields)[0] ?? t("errors.server"));
    } finally {
      setBusy(false);
    }
  }

  if (codePhone) return <OrgCode phone={codePhone} />;

  const text = (name: FieldName, label: string, props: React.ComponentProps<typeof Input> = {}) => (
    <Field name={name} label={label} error={errors[name]} required>
      <Input size="lg" maxLength={200} value={v[name]} onChange={(e) => set(name, e.target.value)} {...props} />
    </Field>
  );

  return (
    <AuthShell
      wide
      title={t("org.title")}
      subtitle={t("org.subtitle")}
      footer={
        <>
          <p>{t.rich("haveAccount", { link: (c) => <Link className={linkClass} href="/login">{c}</Link> })}</p>
          <p>{t.rich("login.newAgent", { link: (c) => <Link className={linkClass} href="/register">{c}</Link> })}</p>
        </>
      }
    >
      <AuthCard onSubmit={() => void submit()}>
        <h2 className="text-base font-semibold text-default">{t("org.about")}</h2>
        {text("org_name", t("org.name"), { autoComplete: "organization" })}
        <Field group label={t("org.type")} error={errors.org_type} required>
          <RadioGroup
            name="org_type"
            value={v.org_type}
            onValueChange={(x) => set("org_type", x)}
            options={ORG_TYPES.map((x) => ({ value: x, label: t(`org.types.${x}.label`), description: t(`org.types.${x}.body`) }))}
          />
        </Field>
        <Field name="country" label={t("org.country")} error={errors.country} helper={noMarket ? t("org.noMarket") : t("org.countryHelp")} required>
          <Combobox
            options={countries}
            value={v.country || null}
            onChange={(c) => set("country", c ?? "")}
            placeholder={t("org.countryPlaceholder")}
            searchPlaceholder={t("org.countrySearch")}
            emptyText={t("org.countryNone")}
          />
        </Field>
        <h2 className="border-t border-default pt-4 text-base font-semibold text-default">{t("org.you")}</h2>
        {text("admin_name", t("name"), { autoComplete: "name" })}
        {text("email", t("org.email"), { type: "email", dir: "ltr", autoComplete: "email", maxLength: 254 })}
        <Field name="phone" label={t("phone.label")} helper={t("phone.codeHelp")} error={errors.phone} required>
          <PhoneInput
            key={v.country in PHONE_COUNTRIES ? v.country : "default"}
            size="lg"
            countryLabel={t("phone.country")}
            defaultCountry={v.country in PHONE_COUNTRIES ? (v.country as MarketCode) : DEFAULT_MARKET}
            value={v.phone}
            onChange={(x) => set("phone", x)}
          />
        </Field>
        <PasswordField name="password" meter autoComplete="new-password" label={t("password.create")} value={v.password} onChange={(x) => set("password", x)} error={errors.password} />
        <PasswordField name="confirm" autoComplete="new-password" label={t("password.confirm")} value={v.confirm} onChange={(x) => set("confirm", x)} error={errors.confirm} />
        <FormError>{formError}</FormError>
        <TermsNote />
        <Button type="submit" size="lg" className="w-full" loading={busy}>
          {t("org.submit")}
        </Button>
      </AuthCard>
    </AuthShell>
  );
}

function OrgCode({ phone }: { phone: string }) {
  const t = useTranslations("auth");
  const complete = useCompleteSignIn();
  const common = useCommonError();
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function verify() {
    if (busy || code.length < 6) return;
    setBusy(true);
    setError(null);
    try {
      const res = await verifyOrgRegistrationOtp(phone, code);
      const r = await complete(res.data, null);
      if (r !== "redirected") setError(t("errors.server"));
    } catch (e) {
      setCode("");
      setError(common(e) ?? t("code.wrong"));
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
          {t("org.verify")}
        </Button>
        <ResendButton onResend={() => sendOtp(phone, "org_registration")} onError={(e) => setError(common(e) ?? t("code.sendFailed"))} />
        <Alert tone="info" title={t("org.noCodeTitle")}>
          {t.rich("org.noCode", { link: (c) => <Link className={linkClass} href="/login">{c}</Link> })}
        </Alert>
      </AuthCard>
    </AuthShell>
  );
}
