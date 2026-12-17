"use client";

/**
 * SCR-ORG-005 My agent profile (FE-ORG-007) at /w/[orgId]/profile — the profile clients and lead routing
 * see: photo, name and title, contact numbers, bio, where the agent works, specializations and licence;
 * plus the status new leads are routed by. Replaces legacy `/agent/profile` (password and notifications
 * live in account settings).
 *
 * One form for the text and lists (changed fields only, client checks = backend checks, server field
 * errors on the fields, unsaved-changes prompt); photo and status are saved at once. Who the agent works
 * for, verification, featured and paused are set by the organization and shown read-only. The profile
 * belongs to the person, not the workspace: the same one opens in every organization.
 */
import { CalendarClock, ImagePlus, Lock, Settings2, Trash2, UserRound, X } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { useMemo, useRef, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Checkbox, RadioGroup } from "@/components/ui/Choice";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Input, Textarea } from "@/components/ui/Input";
import { LanguageList } from "@/components/ui/LanguageList";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { StatusBadge } from "@/components/ui/StatusBadge";
import { Alert, Card, CardHeader } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { toApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { formatDate, type AppLocale } from "@/lib/format";
import { licenceLabelKey, useMarketConfig } from "@/lib/market/api";
import { useJustDone } from "@/lib/motion";
import { useCan } from "@/lib/permissions/react";
import { useSession } from "@/lib/session/use-session";
import { cn } from "@/lib/utils";
import { mediaSrc } from "@/features/settings/org-api";
import { ltr, useUnsavedWarning } from "@/features/settings/parts";
import {
  AVAILABILITY,
  LIMITS,
  MAX_LANGUAGES,
  MAX_PLACE,
  MAX_PLACES,
  MAX_YEARS,
  PHOTO_TYPES,
  SPECIALIZATIONS,
  clean,
  diff,
  photoProblem,
  problems,
  toDraft,
  useAgentMe,
  useSaveAgentMe,
  useSetAvailability,
  useUploadAgentPhoto,
  type AgentMe,
  type Availability,
  type Draft,
  type DraftField,
} from "./api";

export function AgentProfilePage({ orgId }: { orgId: string }) {
  const t = useTranslations("agentProfile");
  const allowed = useCan("profile.manage_own");
  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4 md:p-6">
      <header>
        <h1 className="text-2xl font-semibold text-default">{t("title")}</h1>
        <p className="mt-1 text-sm text-muted">{t("subtitle")}</p>
      </header>
      {allowed ? <ProfileScreen orgId={orgId} /> : <NoProfile />}
    </div>
  );
}

function NoProfile() {
  const t = useTranslations("agentProfile.none");
  return <EmptyState icon={<Lock />} title={t("title")} description={t("body")} />;
}

function ProfileScreen({ orgId }: { orgId: string }) {
  const q = useAgentMe();
  // The save lives here: the form is rebuilt when the data reloads after it, and the check must outlast that.
  const save = useSaveAgentMe();
  const justDone = useJustDone(save.isSuccess);
  if (q.isPending) return <SkeletonRows rows={12} />;
  if (q.error) {
    if (toApiError(q.error).kind === "not_found") return <NoProfile />;
    return <ErrorState error={q.error} onRetry={() => q.refetch()} variant="page" />;
  }
  const profile = q.data;
  return (
    <>
      <Summary orgId={orgId} profile={profile} />
      <StatusCard profile={profile} />
      <PhotoCard profile={profile} />
      {/* Keyed by the saved form fields: a save (or a refetch with other values) starts a clean form, while
          a status or photo change leaves unsaved edits alone. */}
      <ProfileForm key={JSON.stringify(toDraft(profile))} profile={profile} save={save} justDone={justDone} />
    </>
  );
}

/* ── Summary ─────────────────────────────────────────────────────────────── */

function Summary({ orgId, profile: p }: { orgId: string; profile: AgentMe }) {
  const t = useTranslations("agentProfile.summary");
  const locale = useLocale() as AppLocale;
  const timeZone = useSession().data?.timeZone ?? undefined;
  const canHours = useCan("availability.manage_own");
  const pending = p.registration_status === "pending";
  const rejected = p.registration_status === "rejected";
  return (
    <Card>
      <div className="space-y-3 p-4">
        <div className="flex flex-wrap gap-2">
          {p.is_verified ? (
            <StatusBadge tone="success" label={t("verified")} />
          ) : (
            <StatusBadge tone="neutral" label={t("notVerified")} />
          )}
          {p.is_featured && <StatusBadge tone="info" label={t("featured")} />}
          {!p.is_active && <StatusBadge tone="warning" label={t("paused")} />}
          {pending && <StatusBadge tone="warning" label={t("pending")} />}
          {rejected && <StatusBadge tone="danger" label={t("rejected")} />}
        </div>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 text-sm sm:grid-cols-3">
          <Fact label={t("organization")}>{p.organization_name ? <bdi>{p.organization_name}</bdi> : t("independent")}</Fact>
          <Fact label={t("employment")}>{t.has(`employmentType.${p.employment_type}`) ? t(`employmentType.${p.employment_type}`) : p.employment_type}</Fact>
          <Fact label={t("since")}>{formatDate(p.joined_at, { locale, timeZone })}</Fact>
        </dl>
        {!p.is_active && <p className="text-sm text-muted">{t("pausedBody")}</p>}
        {rejected && p.rejection_reason && (
          <Alert tone="danger" title={t("rejectedTitle")}>
            <bdi>{p.rejection_reason}</bdi>
          </Alert>
        )}
        <p className="text-xs text-muted">{t("setByOrg")}</p>
        <div className="flex flex-wrap gap-x-4 gap-y-2 text-sm">
          {canHours && (
            <Link href={`/w/${orgId}/availability`} className="inline-flex items-center gap-1 font-medium text-default hover:underline">
              <CalendarClock aria-hidden className="size-4" />
              {t("hours")}
            </Link>
          )}
          <Link href="/account" className="inline-flex items-center gap-1 font-medium text-default hover:underline">
            <Settings2 aria-hidden className="size-4" />
            {t("account")}
          </Link>
        </div>
      </div>
    </Card>
  );
}

/* ── Status for new leads ────────────────────────────────────────────────── */

function StatusCard({ profile }: { profile: AgentMe }) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("agentProfile.status");
  const toast = useToast();
  const set = useSetAvailability();
  const [failure, setFailure] = useState<string | null>(null);
  // The choice shows at once; on failure it falls back to the saved status.
  const [chosen, setChosen] = useState<Availability | null>(null);
  return (
    <Card>
      <CardHeader level={2} title={t("title")} description={t("body")} />
      <div className="space-y-3 p-4">
        <fieldset>
          <legend className="sr-only">{t("title")}</legend>
          <RadioGroup
            name="availability_status"
            orientation="horizontal"
            value={chosen ?? profile.availability_status}
            onValueChange={(v) => {
              if (v === (chosen ?? profile.availability_status)) return;
              setFailure(null);
              setChosen(v as Availability);
              set.mutate(v as Availability, {
                onSuccess: () => {
                  setChosen(null);
                  toast({ tone: "success", title: t("saved", { status: t(`option.${v}`) }) });
                },
                onError: (e) => {
                  setChosen(null);
                  setFailure(errorMessage(e));
                },
              });
            }}
            options={AVAILABILITY.map((s) => ({ value: s, label: t(`option.${s}`), description: t(`option.${s}Body`) }))}
          />
        </fieldset>
        <div aria-live="polite">{failure && <Alert tone="danger" title={t("failed")}>{failure}</Alert>}</div>
      </div>
    </Card>
  );
}

/* ── Photo ───────────────────────────────────────────────────────────────── */

function PhotoCard({ profile }: { profile: AgentMe }) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("agentProfile.photo");
  const toast = useToast();
  const upload = useUploadAgentPhoto();
  const save = useSaveAgentMe();
  const input = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const src = mediaSrc(profile.profile_photo);

  function pick(file: File | undefined) {
    if (!file) return;
    const p = photoProblem(file);
    if (p) {
      setProblem(t(`problem.${p}`));
      return;
    }
    setProblem(null);
    upload.mutate(file, {
      onSuccess: () => toast({ tone: "success", title: t("uploaded") }),
      onError: (e) => setProblem(toApiError(e).fieldError("profile_photo") ?? errorMessage(e)),
    });
  }

  return (
    <Card>
      <CardHeader level={2} title={t("title")} description={t("body")} />
      <div className="flex flex-wrap items-center gap-4 p-4">
        <div className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-full border border-default bg-subtle">
          {src ? (
            // eslint-disable-next-line @next/next/no-img-element -- backend media host varies per deployment
            <img src={src} alt={t("alt", { name: profile.name })} className="size-full object-cover" />
          ) : (
            <UserRound aria-hidden className="size-8 text-subtle" />
          )}
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" icon={<ImagePlus aria-hidden className="size-4" />} loading={upload.isPending} onClick={() => input.current?.click()}>
              {src ? t("replace") : t("upload")}
            </Button>
            {src && (
              <Button variant="ghost" icon={<Trash2 aria-hidden className="size-4" />} disabled={upload.isPending || save.isPending} onClick={() => setConfirmRemove(true)}>
                {t("remove")}
              </Button>
            )}
          </div>
          <p className="text-xs text-muted">{t("help")}</p>
          <input
            ref={input}
            type="file"
            accept={PHOTO_TYPES.join(",")}
            className="sr-only"
            tabIndex={-1}
            aria-hidden
            data-testid="photo-input"
            onChange={(e) => {
              pick(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <div aria-live="polite">{problem && <Alert tone="danger" title={t("failed")}>{problem}</Alert>}</div>
        </div>
      </div>
      <ConfirmDialog
        open={confirmRemove}
        onOpenChange={setConfirmRemove}
        title={t("removeTitle")}
        description={t("removeBody")}
        confirmLabel={t("remove")}
        cancelLabel={t("cancel")}
        destructive
        onConfirm={() =>
          save
            .mutateAsync({ profile_photo: null })
            .then(() => toast({ tone: "success", title: t("removed") }))
            .catch((e) => toast({ tone: "error", title: t("failed"), description: errorMessage(e) }))
        }
      />
    </Card>
  );
}

/* ── Form ────────────────────────────────────────────────────────────────── */

const FORM_FIELDS: readonly string[] = [
  "name", "designation", "company_name", "email", "whatsapp_number", "bio", "primary_city", "cities", "areas", "specializations", "license_number", "languages", "years_experience",
];

function ProfileForm({ profile, save, justDone }: { profile: AgentMe; save: ReturnType<typeof useSaveAgentMe>; justDone: boolean }) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("agentProfile");
  const toast = useToast();
  const { data: session } = useSession();
  // The licence is checked against the market of the organization the agent belongs to.
  const marketCode = session?.memberships.find((m) => m.organization.id === profile.organization)?.organization.market ?? null;
  const market = useMarketConfig(marketCode);
  const rule = market.licence?.fields.find((f) => f.kind === "agent") ?? null;
  const root = useTranslations();
  const locale = useLocale();
  const labelKey = rule && locale !== "en" ? licenceLabelKey(market.code, rule.kind) : null;
  const ruleLabel = labelKey && root.has(labelKey as never) ? root(labelKey as never) : (rule?.label ?? "");

  const initial = useMemo(() => toDraft(profile), [profile]);
  const [draft, setDraft] = useState<Draft>(initial);
  const [serverErrors, setServerErrors] = useState<Partial<Record<string, string>>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [tried, setTried] = useState(false);

  const found = problems(draft);
  const changes = diff(profile, draft);
  const dirty = Object.keys(changes).length > 0;
  const blocked = Object.keys(found).length > 0;
  useUnsavedWarning(dirty);

  function set<K extends DraftField>(k: K, v: Draft[K]) {
    setDraft((d) => ({ ...d, [k]: v }));
    setServerErrors(({ [k]: _gone, ...rest }) => (void _gone, rest));
  }

  // A field's own problem shows once it was changed or a save was tried; otherwise the server's.
  const err = (k: DraftField): ReactNode => {
    const p = found[k];
    if (p && (tried || k in changes)) return t.rich(`problem.${p}`, { max: k === "years_experience" ? MAX_YEARS : k in LIMITS ? LIMITS[k as keyof typeof LIMITS] : 0, ltr });
    return serverErrors[k];
  };

  function submit() {
    setTried(true);
    if (!dirty || blocked) return;
    setFormError(null);
    // mutateAsync: the form remounts on the saved data, and mutate() callbacks don't run once it unmounted.
    save.mutateAsync(changes).then(
      () => toast({ tone: "success", title: t("saved") }),
      (e) => {
        const apiErr = toApiError(e);
        const byField = Object.fromEntries(Object.entries(apiErr.fields).map(([k, v]) => [k, v[0] ?? ""]));
        if (apiErr.fieldCodes.languages === "invalid_language") byField.languages = t("languages.invalid");
        setServerErrors(byField);
        setFormError(Object.keys(byField).some((k) => FORM_FIELDS.includes(k)) ? null : errorMessage(e));
      },
    );
  }

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      <Card>
        <CardHeader level={2} title={t("details.title")} description={t("details.body")} />
        <div className="grid grid-cols-1 gap-4 p-4 sm:grid-cols-2">
          <Field label={t("name.label")} required error={err("name")} className="sm:col-span-2">
            <Input autoComplete="name" maxLength={LIMITS.name + 20} value={draft.name} onChange={(e) => set("name", e.target.value)} />
          </Field>
          <Field label={t("designation.label")} helper={t("designation.help")} error={err("designation")}>
            <Input autoComplete="organization-title" value={draft.designation} onChange={(e) => set("designation", e.target.value)} />
          </Field>
          <Field label={t("company.label")} helper={t("company.help")} error={err("company_name")}>
            <Input autoComplete="organization" value={draft.company_name} onChange={(e) => set("company_name", e.target.value)} />
          </Field>
          <Field label={t("phone.label")} helper={t("phone.help")}>
            <Input dir="ltr" readOnly value={profile.phone} />
          </Field>
          <Field label={t("whatsapp.label")} helper={t.rich("whatsapp.help", { ltr })} error={err("whatsapp_number")}>
            <Input
              dir="ltr"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder={profile.phone || "+971 50 123 4567"}
              value={draft.whatsapp_number}
              onChange={(e) => set("whatsapp_number", e.target.value)}
            />
          </Field>
          <Field label={t("email.label")} error={err("email")} className="sm:col-span-2">
            <Input dir="ltr" type="email" autoComplete="email" value={draft.email} onChange={(e) => set("email", e.target.value)} />
          </Field>
          <Field label={t("bio.label")} helper={t("bio.help")} error={err("bio")} className="sm:col-span-2">
            <Textarea rows={4} value={draft.bio} onChange={(e) => set("bio", e.target.value)} />
          </Field>
        </div>
      </Card>

      <Card>
        <CardHeader level={2} title={t("coverage.title")} description={t("coverage.body")} />
        <div className="space-y-4 p-4">
          <Field label={t("primaryCity.label")} helper={t("primaryCity.help")} error={err("primary_city")} className="max-w-sm">
            <Input autoComplete="address-level2" value={draft.primary_city} onChange={(e) => set("primary_city", e.target.value)} />
          </Field>
          <PlaceList label={t("cities.label")} help={t("cities.help")} values={draft.cities} onChange={(v) => set("cities", v)} error={serverErrors.cities} />
          <PlaceList label={t("areas.label")} help={t("areas.help")} values={draft.areas} onChange={(v) => set("areas", v)} error={serverErrors.areas} />
        </div>
      </Card>

      <Card>
        <CardHeader level={2} title={t("specializations.title")} description={t("specializations.body")} />
        <fieldset className="p-4">
          <legend className="sr-only">{t("specializations.title")}</legend>
          <div className="grid grid-cols-1 gap-x-4 sm:grid-cols-2">
            {SPECIALIZATIONS.map((s) => (
              <Checkbox
                key={s}
                label={t(`specializations.option.${s}`)}
                checked={draft.specializations.includes(s)}
                onChange={(e) =>
                  set("specializations", e.target.checked ? [...draft.specializations, s] : draft.specializations.filter((x) => x !== s))
                }
              />
            ))}
          </div>
          {serverErrors.specializations && <p className="mt-1 text-sm text-danger-fg">{serverErrors.specializations}</p>}
        </fieldset>
      </Card>

      {/* An older backend (before FBG-157) sends neither field and would drop the edits. */}
      {profile.languages !== undefined && (
        <Card>
          <CardHeader level={2} title={t("experience.title")} description={t("experience.body")} />
          <div className="space-y-4 p-4">
            <LanguageList
              label={t("languages.label")}
              help={t("languages.help")}
              values={draft.languages}
              onChange={(v) => set("languages", v)}
              max={MAX_LANGUAGES}
              error={serverErrors.languages}
            />
            <Field label={t("years.label")} error={err("years_experience")} className="max-w-xs">
              <Input inputMode="numeric" maxLength={3} autoComplete="off" value={draft.years_experience} onChange={(e) => set("years_experience", e.target.value)} />
            </Field>
          </div>
        </Card>
      )}

      <Card>
        <CardHeader
          level={2}
          title={t("licence.title")}
          description={rule ? t("licence.bodyMarket", { label: ruleLabel }) : t("licence.body")}
          actions={rule && market.licence?.required_for_publish ? <StatusBadge tone="warning" label={t("licence.required")} /> : undefined}
        />
        <div className="p-4">
          <Field
            label={rule ? ruleLabel : t("licence.label")}
            helper={rule ? t("licence.help", { example: rule.example }) : t("licence.helpAny")}
            error={err("license_number")}
            className="max-w-xs"
          >
            <Input dir="ltr" autoComplete="off" spellCheck={false} className="font-mono" value={draft.license_number} onChange={(e) => set("license_number", e.target.value)} />
          </Field>
        </div>
      </Card>

      {formError && <Alert tone="danger" title={t("failed")}>{formError}</Alert>}

      <div className="sticky bottom-0 z-10 -mx-4 border-t border-default bg-surface/95 px-4 py-3 backdrop-blur md:static md:mx-0 md:rounded-card md:border md:bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className={cn("text-sm", dirty ? "font-medium text-default" : "text-muted")} aria-live="polite">
            {dirty ? t("unsaved") : t("upToDate")}
          </p>
          <div className="flex gap-2">
            <Button
              variant="secondary"
              disabled={!dirty || save.isPending}
              onClick={() => {
                setDraft(initial);
                setServerErrors({});
                setFormError(null);
                setTried(false);
              }}
            >
              {t("discard")}
            </Button>
            <Button type="submit" loading={save.isPending} disabled={!dirty} justDone={justDone}>
              {t("save")}
            </Button>
          </div>
        </div>
      </div>
    </form>
  );
}

/** Cities or areas: type one and add it; each can be removed. */
function PlaceList({ label, help, values, onChange, error }: { label: string; help: string; values: string[]; onChange: (v: string[]) => void; error?: string }) {
  const t = useTranslations("agentProfile.places");
  const [typed, setTyped] = useState("");
  const [problem, setProblem] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);

  function add() {
    const v = clean(typed);
    if (!v) return;
    if (values.some((x) => x.toLowerCase() === v.toLowerCase())) {
      setTyped("");
      return;
    }
    if (values.length >= MAX_PLACES) {
      setProblem(t("tooMany", { max: MAX_PLACES }));
      return;
    }
    onChange([...values, v]);
    setTyped("");
    setProblem(null);
    input.current?.focus();
  }

  return (
    <div className="space-y-2">
      <div className="flex items-end gap-2">
        <Field label={label} helper={help} error={problem ?? error} className="flex-1">
          <Input
            ref={input}
            maxLength={MAX_PLACE}
            autoComplete="off"
            value={typed}
            onChange={(e) => {
              setTyped(e.target.value);
              setProblem(null);
            }}
            onKeyDown={(e) => {
              // Enter adds what is typed (instead of submitting the form).
              if (e.key === "Enter" && !e.nativeEvent.isComposing && clean(typed)) {
                e.preventDefault();
                add();
              }
            }}
          />
        </Field>
        <Button variant="secondary" onClick={add} disabled={!clean(typed)} aria-label={t("addTo", { list: label })}>
          {t("add")}
        </Button>
      </div>
      {values.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label={label}>
          {values.map((v) => (
            <li key={v} className="inline-flex max-w-full items-center rounded-control border border-default bg-surface ps-2 text-sm text-default">
              <bdi className="truncate">{v}</bdi>
              <button
                type="button"
                aria-label={t("remove", { name: v })}
                onClick={() => {
                  onChange(values.filter((x) => x !== v));
                  setProblem(null);
                  input.current?.focus();
                }}
                className="inline-flex size-8 shrink-0 items-center justify-center text-muted hover:text-default focus-visible:outline-2 focus-visible:outline-focus"
              >
                <X aria-hidden className="size-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="mt-0.5 text-default">{children}</dd>
    </div>
  );
}
