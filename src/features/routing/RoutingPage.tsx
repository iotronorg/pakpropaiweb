"use client";

/**
 * SCR-ORG-091 Routing (FE-CRM-006): how new leads are given to the organization's agents.
 *
 * Rules (strategy, four match criteria, availability, team lead limit): one form with a sticky
 * Save / Discard bar that PATCHes only what changed; server field errors shown on the fields.
 * Team: each agent's load against their limit, whether they get new leads and why not; managers
 * pause / resume an agent, set their own limit and edit what they are matched on (ProfileDialog). `routing.view` reads,
 * `routing.configure` (owner, org admin, team manager) edits.
 */
import { Lock, Route } from "lucide-react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/Button";
import { RadioGroup, Switch } from "@/components/ui/Choice";
import { Dialog, DialogContent } from "@/components/ui/Dialog";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { StatusBadge, type Tone } from "@/components/ui/StatusBadge";
import { Alert, Card, CardHeader } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { toApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import type { AppLocale } from "@/lib/format";
import { languageName } from "@/lib/format/language";
import { useCapabilities } from "@/lib/permissions/react";
import { useJustDone } from "@/lib/motion";
import { cn } from "@/lib/utils";
import {
  CAP_MAX,
  CAP_MIN,
  MATCH_FIELDS,
  MATCH_MODES,
  STRATEGIES,
  blockReason,
  parseCap,
  rulesDiff,
  useRules,
  useSaveRules,
  useTeam,
  useUpdateAgentRouting,
  type BlockReason,
  type Rules,
  type RulesResponse,
  type TeamAgent,
} from "./api";
import { ProfileDialog } from "./ProfileDialog";

export function RoutingPage({ orgId }: { orgId: string }) {
  const t = useTranslations("routing");
  const caps = useCapabilities();
  if (!caps.has("routing.view")) {
    return (
      <div className="mx-auto max-w-4xl p-4 md:p-6">
        <EmptyState icon={<Lock />} title={t("noAccess.title")} description={t("noAccess.body")} headingLevel={1} />
      </div>
    );
  }
  return <RoutingScreen orgId={orgId} canEdit={caps.has("routing.configure")} />;
}

function RoutingScreen({ orgId, canEdit }: { orgId: string; canEdit: boolean }) {
  const t = useTranslations("routing");
  const rules = useRules(orgId);
  // The save lives here: the form is rebuilt when the rules reload after it, and the check must outlast that.
  const save = useSaveRules(orgId);
  const justDone = useJustDone(save.isSuccess);
  return (
    <div className="mx-auto max-w-4xl space-y-4 p-4 md:p-6">
      <header>
        <h1 className="flex items-center gap-2 text-2xl font-semibold text-default">
          <Route aria-hidden className="size-6 text-muted" />
          {t("title")}
        </h1>
        <p className="mt-1 text-sm text-muted">{t("subtitle")}</p>
      </header>
      {!canEdit && <Alert tone="info" title={t("readOnly")} />}
      {rules.isPending ? (
        <SkeletonRows rows={8} />
      ) : rules.error ? (
        <ErrorState error={rules.error} onRetry={() => rules.refetch()} variant="page" />
      ) : (
        // Keyed by the saved data's time so a save (or refetch) starts a clean form.
        <RulesForm key={rules.dataUpdatedAt} saved={rules.data} canEdit={canEdit} save={save} justDone={justDone} />
      )}
      <TeamCard orgId={orgId} canEdit={canEdit} onlyAvailable={rules.data?.only_available ?? false} rules={rules.data} />
    </div>
  );
}

/* ── Rules ───────────────────────────────────────────────────────────────── */

type Draft = Omit<Rules, "max_open_leads"> & { cap: string };
const toDraft = (r: Rules): Draft => ({ ...r, cap: r.max_open_leads == null ? "" : String(r.max_open_leads) });

function RulesForm({ saved, canEdit, save, justDone }: { saved: RulesResponse; canEdit: boolean; save: ReturnType<typeof useSaveRules>; justDone: boolean }) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("routing");
  const toast = useToast();
  const initial = useMemo(() => toDraft(saved), [saved]);
  const [draft, setDraft] = useState<Draft>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  const cap = parseCap(draft.cap);
  const edited: Rules | null = cap === "invalid" ? null : { ...draft, max_open_leads: cap };
  const changes = edited ? rulesDiff(saved, edited) : {};
  const dirty = cap === "invalid" || Object.keys(changes).length > 0;
  const capError = cap === "invalid" ? t("limits.capInvalid", { min: CAP_MIN, max: CAP_MAX }) : errors.max_open_leads;

  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => {
    setDraft((d) => ({ ...d, [k]: v }));
    setErrors((e) => {
      const { [k === "cap" ? "max_open_leads" : k]: _gone, ...rest } = e;
      void _gone;
      return rest;
    });
  };

  function submit() {
    if (!edited || Object.keys(changes).length === 0) return;
    setFormError(null);
    save.mutate(changes, {
      onSuccess: () => toast({ tone: "success", title: t("saved") }),
      onError: (e) => {
        const err = toApiError(e);
        const fields = Object.fromEntries(Object.entries(err.fields).map(([k, v]) => [k, v[0] ?? ""]));
        setErrors(fields);
        // Field errors we can't place (e.g. "detail") go above the bar.
        const placed = ["strategy", ...MATCH_FIELDS, "only_available", "max_open_leads"];
        setFormError(Object.keys(fields).some((k) => placed.includes(k)) ? null : errorMessage(e));
      },
    });
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        submit();
      }}
    >
      {!saved.saved && (
        <Alert tone="info" title={t("defaults.title")}>
          {t("defaults.body")}
        </Alert>
      )}

      <Card>
        <CardHeader level={2} title={t("strategy.title")} description={t("strategy.body")} />
        <div className="p-4">
          <Field label={t("strategy.title")} hideLabel group error={errors.strategy}>
            <RadioGroup
              name="strategy"
              value={draft.strategy}
              disabled={!canEdit}
              onValueChange={(v) => set("strategy", v)}
              options={STRATEGIES.map((s) => ({ value: s, label: t(`strategy.${s}.label`), description: t(`strategy.${s}.body`) }))}
            />
          </Field>
        </div>
      </Card>

      <Card>
        <CardHeader level={2} title={t("match.title")} description={t("match.body")} />
        <div className="divide-y divide-default">
          {MATCH_FIELDS.map((f) => (
            <div key={f} className="px-4 py-3">
              <Field label={t(`match.${f}.label`)} group helper={errors[f] ? undefined : t(`match.${f}.body`)} error={errors[f]}>
                <RadioGroup
                  name={f}
                  orientation="horizontal"
                  value={draft[f]}
                  disabled={!canEdit}
                  onValueChange={(v) => set(f, v)}
                  options={MATCH_MODES.map((m) => ({ value: m, label: t(`match.modes.${m}`) }))}
                />
              </Field>
            </div>
          ))}
        </div>
        <p className="border-t border-default px-4 py-3 text-xs text-muted">{t("match.note")}</p>
      </Card>

      <Card>
        <CardHeader level={2} title={t("limits.title")} />
        <div className="space-y-4 p-4">
          <Switch
            label={t("limits.onlyAvailable")}
            description={t("limits.onlyAvailableBody")}
            checked={draft.only_available}
            disabled={!canEdit}
            onCheckedChange={(v) => set("only_available", v)}
          />
          <Field label={t("limits.cap")} helper={capError ? undefined : t("limits.capBody")} error={capError} className="max-w-xs">
            <Input
              inputMode="numeric"
              value={draft.cap}
              disabled={!canEdit}
              placeholder={t("limits.noLimit")}
              onChange={(e) => set("cap", e.target.value)}
            />
          </Field>
        </div>
      </Card>

      {formError && <Alert tone="danger" title={t("failed")}>{formError}</Alert>}

      {canEdit && (
        // Stays in reach on long pages and above the mobile bottom bar.
        <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 -mx-4 border-t border-default bg-surface px-4 py-3 md:bottom-0 md:mx-0 md:rounded-card md:border">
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
                  setErrors({});
                  setFormError(null);
                }}
              >
                {t("discard")}
              </Button>
              <Button type="submit" loading={save.isPending} disabled={!dirty || cap === "invalid"} justDone={justDone}>
                {t("save")}
              </Button>
            </div>
          </div>
        </div>
      )}
    </form>
  );
}

/* ── Team ────────────────────────────────────────────────────────────────── */

export const REASON_TONE: Record<Exclude<BlockReason, null>, Tone> = { inactive: "neutral", paused: "warning", at_cap: "warning", unavailable: "info" };

function TeamCard({ orgId, canEdit, onlyAvailable, rules }: { orgId: string; canEdit: boolean; onlyAvailable: boolean; rules?: Rules }) {
  const t = useTranslations("routing.team");
  const team = useTeam(orgId);
  const [editing, setEditing] = useState<TeamAgent | null>(null);
  const [profile, setProfile] = useState<TeamAgent | null>(null);
  return (
    <Card>
      <CardHeader level={2} title={t("title")} description={t("body")} />
      {team.isPending ? (
        <div className="p-4">
          <SkeletonRows rows={4} />
        </div>
      ) : team.error ? (
        <div className="p-4">
          <ErrorState error={team.error} onRetry={() => team.refetch()} />
        </div>
      ) : team.data.length === 0 ? (
        <p className="px-4 py-8 text-center text-sm text-muted">{t("empty")}</p>
      ) : (
        <ul className="divide-y divide-default" aria-label={t("title")}>
          {team.data.map((a) => (
            <AgentRow key={a.agent_id} orgId={orgId} agent={a} canEdit={canEdit} onlyAvailable={onlyAvailable} missing={missingRequired(a, rules)} onEditCap={() => setEditing(a)} onEditProfile={() => setProfile(a)} />
          ))}
        </ul>
      )}
      {profile && <ProfileDialog orgId={orgId} agent={profile} onClose={() => setProfile(null)} />}
      {editing && <CapDialog orgId={orgId} agent={editing} onClose={() => setEditing(null)} />}
    </Card>
  );
}

type RequiredField = "cities" | "areas" | "languages" | "specializations";
const REQUIRED_BY: Record<(typeof MATCH_FIELDS)[number], RequiredField> = {
  match_city: "cities",
  match_area: "areas",
  match_language: "languages",
  match_specialization: "specializations",
};

/** UX-AUD-035: lists the saved rules *require* that this agent has none of (such an agent only gets leads
 * that don't say, e.g. no city), so "Gets new leads" isn't read as "gets leads like everyone else". */
export function missingRequired(a: Pick<TeamAgent, RequiredField>, rules: Rules | undefined): RequiredField[] {
  if (!rules) return [];
  return MATCH_FIELDS.filter((f) => rules[f] === "require" && a[REQUIRED_BY[f]].length === 0).map((f) => REQUIRED_BY[f]);
}

function AgentRow({ orgId, agent: a, canEdit, onlyAvailable, missing, onEditCap, onEditProfile }: { orgId: string; agent: TeamAgent; canEdit: boolean; onlyAvailable: boolean; missing: RequiredField[]; onEditCap: () => void; onEditProfile: () => void }) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("routing.team");
  const locale = useLocale() as AppLocale;
  const toast = useToast();
  const update = useUpdateAgentRouting(orgId);
  // The server's verdict decides; the reason only explains it.
  const reason = a.receives_leads ? null : (blockReason(a, onlyAvailable) ?? "inactive");
  const specialization = (s: string) => (t.has(`specializations.${s}`) ? t(`specializations.${s}` as "specializations.plots") : s.replace(/_/g, " "));
  const profile = [
    a.cities.length ? `${t("cities")}: ${a.cities.join(", ")}` : null,
    a.areas.length ? `${t("areas")}: ${a.areas.join(", ")}` : null,
    a.languages.length ? `${t("languages")}: ${a.languages.map((l) => languageName(l, locale)).join(", ")}` : null,
    a.specializations.length ? `${t("specializationsLabel")}: ${a.specializations.map(specialization).join(", ")}` : null,
  ].filter(Boolean);

  return (
    <li className="flex flex-wrap items-start gap-x-4 gap-y-2 px-4 py-3">
      <div className="min-w-0 flex-1 basis-56">
        <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-default">
          <Link href={`/w/${orgId}/team/agents/${encodeURIComponent(a.agent_id)}`} className="text-brand-fg underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-focus">
            <bdi>{a.name}</bdi>
          </Link>
          {a.employment_type === "freelance" && <StatusBadge tone="neutral" label={t("freelance")} />}
          {reason ? <StatusBadge tone={REASON_TONE[reason]} label={t(`reasons.${reason}`)} /> : <StatusBadge tone="success" label={t("receives")} />}
        </p>
        <p className="mt-1 text-xs text-muted">
          {t(`availability.${["available", "busy", "offline"].includes(a.availability_status) ? a.availability_status : "unknown"}`)}
          {" · "}
          {a.cap == null ? t("loadNoCap", { open: a.open_leads }) : t("load", { open: a.open_leads, cap: a.cap })}
          {a.max_open_leads != null && ` · ${t("ownCap")}`}
        </p>
        {profile.length > 0 ? (
          <p className="mt-1 text-xs text-muted" dir="auto">{profile.join(" · ")}</p>
        ) : (
          missing.length === 0 && <p className="mt-1 text-xs text-muted">{t("noProfile")}</p>
        )}
        {missing.length > 0 && (
          <p className="mt-1 text-xs text-warning-fg">
            {t("missing", { fields: missing.map((f) => t(`missingField.${f}`)).join(", ") })}
          </p>
        )}
      </div>
      {canEdit && (
        <div className="flex shrink-0 flex-wrap items-center gap-3">
          <Switch
            label={t("accepts")}
            checked={a.accepts_leads}
            disabled={update.isPending || !a.is_active}
            onCheckedChange={(v) =>
              update.mutate(
                { agentId: a.agent_id, changes: { accepts_leads: v } },
                {
                  onSuccess: () => toast({ tone: "success", title: v ? t("resumed", { name: a.name }) : t("paused", { name: a.name }) }),
                  onError: (e) => toast({ tone: "error", title: t("failed"), description: errorMessage(e) }),
                },
              )
            }
          />
          <Button variant="secondary" size="sm" onClick={onEditCap} aria-label={t("editCapFor", { name: a.name })}>
            {t("editCap")}
          </Button>
          <Button variant="secondary" size="sm" onClick={onEditProfile} aria-label={t("profile.editFor", { name: a.name })}>
            {t("profile.edit")}
          </Button>
        </div>
      )}
    </li>
  );
}

/** Shared with the agent page (FE-ORG-008). */
export function CapDialog({ orgId, agent, onClose }: { orgId: string; agent: TeamAgent; onClose: () => void }) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("routing.team");
  const toast = useToast();
  const update = useUpdateAgentRouting(orgId);
  const [raw, setRaw] = useState(agent.max_open_leads == null ? "" : String(agent.max_open_leads));
  const [serverError, setServerError] = useState<string | null>(null);
  const cap = parseCap(raw);
  const error = cap === "invalid" ? t("capInvalid", { min: CAP_MIN, max: CAP_MAX }) : serverError;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent title={t("capTitle", { name: agent.name })} description={t("capBody")}>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (cap === "invalid") return;
            update.mutate(
              { agentId: agent.agent_id, changes: { max_open_leads: cap } },
              {
                onSuccess: () => {
                  toast({ tone: "success", title: t("capSaved", { name: agent.name }) });
                  onClose();
                },
                onError: (e) => setServerError(toApiError(e).fields.max_open_leads?.[0] ?? errorMessage(e)),
              },
            );
          }}
        >
          <Field label={t("capLabel")} helper={error ? undefined : t("capHelp")} error={error}>
            <Input
              inputMode="numeric"
              autoFocus
              value={raw}
              placeholder={t("useTeamLimit")}
              onChange={(e) => {
                setRaw(e.target.value);
                setServerError(null);
              }}
            />
          </Field>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={onClose}>
              {t("cancel")}
            </Button>
            <Button type="submit" loading={update.isPending} disabled={cap === "invalid"}>
              {t("saveCap")}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
