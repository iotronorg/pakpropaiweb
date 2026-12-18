"use client";

/**
 * SCR-ACC-001 Profile (FE-ACC-001) at /account: name, email, language, time zone and — for Pakistani accounts —
 * CNIC, NTN and filer status (masked until revealed). Saves only what changed (account-api.ts). A new language
 * is applied by setting the locale cookie and reloading (RTL needs a fresh document).
 *
 * The agent's licence number (LicenceCard) has its own form: it belongs to the agent profile.
 */
import { Eye, UserRound } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Switch } from "@/components/ui/Choice";
import { Combobox } from "@/components/ui/Combobox";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Skeleton } from "@/components/ui/Skeleton";
import { Alert, Card, CardHeader } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { formatZoneName, type AppLocale } from "@/lib/format";
import { LOCALE_LABELS, locales, type Locale } from "@/i18n/config";
import { setLocale } from "@/i18n/setLocale";
import { toApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { useJustDone } from "@/lib/motion";
import { useSession } from "@/lib/session/use-session";
import {
  formatCnic,
  isPakistani,
  maskId,
  profileChanges,
  profileProblems,
  timeZones,
  toDraft,
  useMyProfile,
  useSaveProfile,
  type MyProfile,
  type ProfileDraft,
} from "./account-api";
import { LicenceCard } from "./LicenceCard";

const AUTO = "auto";

export function ProfilePage() {
  const t = useTranslations("accountProfile");
  const q = useMyProfile();
  const { data: session } = useSession();
  // The save lives here: the form is rebuilt when the profile reloads after it, and the check must outlast that.
  const save = useSaveProfile();
  const justDone = useJustDone(save.isSuccess);
  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4 md:p-6">
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-semibold text-default">
          <UserRound aria-hidden className="size-6 text-muted" />
          {t("title")}
        </h1>
        <p className="mt-1 text-sm text-muted">{t("subtitle")}</p>
      </header>
      {q.isPending ? (
        <Skeleton className="h-72 w-full" />
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={() => q.refetch()} variant="page" />
      ) : (
        <>
          <ProfileForm key={q.dataUpdatedAt} profile={q.data} save={save} justDone={justDone} />
          {session?.hasAgentProfile && <LicenceCard />}
        </>
      )}
    </div>
  );
}

function ProfileForm({ profile, save, justDone }: { profile: MyProfile; save: ReturnType<typeof useSaveProfile>; justDone: boolean }) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("accountProfile");
  const locale = useLocale() as AppLocale;
  const toast = useToast();
  const withIdentity = isPakistani(profile.phone);
  const saved = useMemo(() => toDraft(profile), [profile]);
  const [draft, setDraft] = useState<ProfileDraft>(saved);
  const [tried, setTried] = useState(false);
  const [revealed, setRevealed] = useState(false);
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const zones = useMemo(() => timeZones(), []);

  const changes = profileChanges(saved, draft, withIdentity);
  const dirty = Object.keys(changes).length > 0;
  const problems = profileProblems(draft, withIdentity);
  const set = <K extends keyof ProfileDraft>(k: K, v: ProfileDraft[K]) => {
    setDraft((d) => ({ ...d, [k]: v }));
    setServerErrors((e) => ({ ...e, [k]: "" }));
  };
  const err = (k: "name" | "email" | "cnic" | "ntn" | "locale" | "time_zone") =>
    serverErrors[k] || (tried && (problems as string[]).includes(k) ? t(`errors.${k}` as "errors.name") : undefined);

  async function submit() {
    setTried(true);
    setFormError(null);
    if (problems.length || !dirty) return;
    try {
      await save.mutateAsync(changes);
      if (changes.locale && changes.locale !== saved.locale) {
        setLocale(changes.locale as Locale); // reloads in the new language
        return;
      }
      toast({ title: t("saved"), tone: "success" });
      setTried(false);
    } catch (e) {
      const api = toApiError(e);
      const fields: Record<string, string> = {};
      for (const [k, v] of Object.entries(api.fields)) fields[k] = v[0] ?? "";
      setServerErrors(fields);
      if (!api.hasFieldErrors) setFormError(errorMessage(e));
    }
  }

  const tzOptions = useMemo(
    () => [{ value: AUTO, label: t("tz.follow") }, ...zones.map((z) => ({ value: z, label: z.replace(/_/g, " ") }))],
    [zones, t],
  );

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
    >
      <Card>
        <CardHeader title={t("details.title")} description={t("details.body")} level={2} />
        <div className="grid gap-4 p-5 pt-0 sm:grid-cols-2">
          <Field label={t("name")} error={err("name")} required>
            <Input autoComplete="name" maxLength={200} value={draft.name} onChange={(e) => set("name", e.target.value)} />
          </Field>
          <Field label={t("phone")} helper={t("phoneHelp")}>
            <Input dir="ltr" value={profile.phone} readOnly disabled />
          </Field>
          <Field label={t("email")} helper={t("emailHelp")} error={err("email")}>
            <Input dir="ltr" type="email" autoComplete="email" value={draft.email} onChange={(e) => set("email", e.target.value)} />
          </Field>
        </div>
      </Card>

      <Card>
        <CardHeader title={t("region.title")} level={2} />
        <div className="grid gap-4 p-5 pt-0 sm:grid-cols-2">
          <Field label={t("language")} helper={t("languageHelp")} error={err("locale")}>
            <Select
              value={draft.locale || AUTO}
              onValueChange={(v) => set("locale", v === AUTO ? "" : v)}
              options={[{ value: AUTO, label: t("languageAuto") }, ...locales.map((l) => ({ value: l, label: LOCALE_LABELS[l] }))]}
            />
          </Field>
          <Field label={t("timeZone")} helper={t("timeZoneHelp", { zone: formatZoneName(profile.effective_time_zone, locale) })} error={err("time_zone")}>
            <Combobox
              options={tzOptions}
              value={draft.time_zone || AUTO}
              // Re-choosing the selected zone clears a Combobox (null); "follow" is its own option, so ignore that.
              onChange={(v) => v && set("time_zone", v === AUTO ? "" : v)}
              searchPlaceholder={t("tz.search")}
              emptyText={t("tz.none")}
            />
          </Field>
        </div>
      </Card>

      {withIdentity && (
        <Card>
          <CardHeader title={t("identity.title")} description={t("identity.body")} level={2} />
          <div className="space-y-4 p-5 pt-0">
            {!revealed ? (
              <div className="flex flex-col items-start gap-3 sm:flex-row sm:items-center">
                <dl className="grid w-full flex-1 grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
                  <dt className="text-muted">{t("cnic")}</dt>
                  <IdValue value={saved.cnic} empty={t("notSet")} />
                  <dt className="text-muted">{t("ntn")}</dt>
                  <IdValue value={saved.ntn} empty={t("notSet")} />
                  <dt className="text-muted">{t("filer")}</dt>
                  <dd className="text-default">{saved.is_filer ? t("filerYes") : t("filerNo")}</dd>
                </dl>
                <Button type="button" variant="secondary" size="sm" icon={<Eye aria-hidden className="size-4" />} onClick={() => setRevealed(true)}>
                  {t("reveal")}
                </Button>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={t("cnic")} helper={t("cnicHelp")} error={err("cnic")}>
                  <Input
                    dir="ltr"
                    inputMode="numeric"
                    autoComplete="off"
                    className="font-mono"
                    placeholder="35202-1234567-1"
                    value={draft.cnic}
                    onChange={(e) => set("cnic", formatCnic(e.target.value))}
                  />
                </Field>
                <Field label={t("ntn")} helper={t("ntnHelp")} error={err("ntn")}>
                  <Input dir="ltr" autoComplete="off" className="font-mono" maxLength={20} value={draft.ntn} onChange={(e) => set("ntn", e.target.value)} />
                </Field>
                <Switch label={t("filer")} description={t("filerHelp")} checked={draft.is_filer} onCheckedChange={(v) => set("is_filer", v)} className="sm:col-span-2" />
              </div>
            )}
          </div>
        </Card>
      )}

      <div aria-live="polite">{formError && <Alert tone="danger" title={t("saveFailed")}>{formError}</Alert>}</div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" loading={save.isPending} disabled={!dirty} justDone={justDone}>
          {t("save")}
        </Button>
        {dirty && (
          <Button
            type="button"
            variant="ghost"
            onClick={() => {
              setDraft(saved);
              setTried(false);
              setServerErrors({});
            }}
          >
            {t("discard")}
          </Button>
        )}
      </div>
    </form>
  );
}

/** A masked ID kept on one line, left to right; "Not set" in the page's own language and direction. */
function IdValue({ value, empty }: { value: string; empty: string }) {
  return value ? (
    <dd dir="ltr" className="whitespace-nowrap font-mono text-default rtl:text-end">
      {maskId(value)}
    </dd>
  ) : (
    <dd className="text-muted">{empty}</dd>
  );
}

