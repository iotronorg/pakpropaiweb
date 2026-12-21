"use client";

/**
 * FE-ORG-006 setup guide (SCR-ORG-002) and go-live checklist (SCR-ORG-003): readiness derived from the
 * screens' own data (pakpropai@b25ddb2), nothing stored by the backend about the guide itself:
 *
 *   organizations/me/            profile + licence (owner on a developer account only — FBG-072 → "unknown")
 *   organizations/me/theme/      `updated_at` once a brand colour was saved
 *   whatsapp/config/             connection state; `waba_id` + saved access token are what provisioning/start
 *                                requires (400 otherwise)
 *   provisioning/status/         operational mode (404 → never started = sandbox)
 *   organizations/me/members/ + me/invites/    someone besides the owner, or an open invite
 *   leads/assignment/rules/      `saved` once routing rules were saved
 *   leads/assignment/team/       agents who would receive a lead now (`receives_leads`)
 *   properties/?status=published&page_size=1   `count`
 *   billing/usage/               `plan` (no expiry/status in the answer)
 *
 * "Skip" is a per-browser note (localStorage) — the backend has no onboarding state to save it to.
 */
import { useQuery } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";
import { api } from "@/lib/api";
import { orgKey } from "@/lib/api/query-keys";
import { useMarketConfig } from "@/lib/market/api";
import type { WorkspaceOrgId } from "@/lib/session/types";
import { useSession } from "@/lib/session/use-session";
import { useOrgProfile, useOrgTheme } from "@/features/settings/org-api";
import { connectionState, isSecretSet, useProvisioning, useWaConfig, type WaConfig } from "@/features/settings/whatsapp-api";
import { useInvites, useMembers } from "@/features/team/api";
import { useRules, useTeam } from "@/features/routing/api";

export const SETUP_STEPS = ["profile", "licence", "branding", "whatsapp", "team", "routing", "listing"] as const;
export type SetupStep = (typeof SETUP_STEPS)[number];
/** UX-AUD-011: steps about other people, left out for someone working alone. */
const TEAM_STEPS: readonly SetupStep[] = ["team", "routing"];
/** done · todo · notNeeded (e.g. no licence rule in this market) · unknown (we can't read it) · loading */
/** Whether a source answered. */
export type LoadState = "loading" | "unknown" | "ok";
export type StepStatus = "done" | "todo" | "notNeeded" | "unknown" | "loading";

export const STEP_HREF: Record<SetupStep, string> = {
  profile: "settings/profile",
  licence: "settings/profile",
  branding: "settings/branding",
  whatsapp: "settings/whatsapp",
  team: "team",
  routing: "routing",
  listing: "listings/new",
};

export function usePublishedCount(orgId: WorkspaceOrgId) {
  return useQuery({
    queryKey: orgKey(orgId, "onboarding", "published"),
    queryFn: ({ signal }) =>
      api.get<{ count: number }>("/properties/", { params: { status: "published", page_size: 1 }, signal }).then((r) => r.data.count ?? 0),
  });
}

export function useBillingPlan(orgId: WorkspaceOrgId) {
  return useQuery({
    queryKey: orgKey(orgId, "onboarding", "plan"),
    queryFn: ({ signal }) => api.get<{ plan: string }>("/billing/usage/", { signal }).then((r) => r.data.plan ?? ""),
  });
}

/* ── Skips (per browser) ─────────────────────────────────────────────────── */

const skipKey = (orgId: string) => `realtron_setup_skipped:${orgId}`;
const listeners = new Set<() => void>();
function readSkips(orgId: string): string {
  try {
    return localStorage.getItem(skipKey(orgId)) ?? "[]";
  } catch {
    return "[]";
  }
}
export function useSkippedSteps(orgId: string): [Set<SetupStep>, (step: SetupStep, skipped: boolean) => void] {
  const raw = useSyncExternalStore(
    (cb) => (listeners.add(cb), () => listeners.delete(cb)),
    () => readSkips(orgId),
    () => "[]",
  );
  let parsed: SetupStep[] = [];
  try {
    parsed = (JSON.parse(raw) as string[]).filter((s): s is SetupStep => (SETUP_STEPS as readonly string[]).includes(s));
  } catch {
    /* ignore a damaged value */
  }
  const set = new Set(parsed);
  const toggle = (step: SetupStep, skipped: boolean) => {
    const next = new Set(set);
    if (skipped) next.add(step);
    else next.delete(step);
    try {
      localStorage.setItem(skipKey(orgId), JSON.stringify([...next]));
    } catch {
      /* private mode */
    }
    listeners.forEach((l) => l());
  };
  return [set, toggle];
}

/* ── Progress (setup guide and Home) ─────────────────────────────────────── */

export type ShownStep = StepStatus | "skipped";

/** A step the person skipped shows as skipped only while it's still to do. */
export const shownStatus = (status: StepStatus, skipped: ReadonlySet<SetupStep>, step: SetupStep): ShownStep =>
  status === "todo" && skipped.has(step) ? "skipped" : status;

const HANDLED: readonly ShownStep[] = ["done", "notNeeded", "skipped"];

/** How far setup is: handled steps, whether any source is still loading, and the first step left to do. */
export function setupProgress(steps: Record<SetupStep, StepStatus>, skipped: ReadonlySet<SetupStep>, order: readonly SetupStep[] = SETUP_STEPS) {
  const shown = order.map((s) => shownStatus(steps[s], skipped, s));
  return {
    handled: shown.filter((s) => HANDLED.includes(s)).length,
    total: order.length,
    loading: order.some((s) => steps[s] === "loading"),
    next: order.find((s, i) => shown[i] === "todo") ?? null,
  };
}

/* ── Derived readiness ───────────────────────────────────────────────────── */

const filled = (v: string | null | undefined) => !!v && v.trim() !== "";

/** Credentials provisioning/start insists on. */
export const canStartGoLive = (c: Pick<WaConfig, "waba_id" | "access_token"> | undefined) => !!c && filled(c.waba_id) && isSecretSet(c.access_token);

/** The organization was registered for one person (`org_type` individual). */
export function useIndividualOrg(orgId: string): boolean {
  return useSession().data?.memberships.find((m) => m.organization.id === orgId)?.organization.type === "individual";
}

export function useSetupState(orgId: WorkspaceOrgId) {
  const individual = useIndividualOrg(orgId);
  const profile = useOrgProfile(orgId);
  const own = profile.data && "profile" in profile.data ? profile.data.profile : null;
  const market = useMarketConfig(own?.country ?? "");
  const theme = useOrgTheme(orgId);
  const wa = useWaConfig(orgId);
  const provisioning = useProvisioning(orgId);
  const members = useMembers(orgId);
  const invites = useInvites(orgId, true);
  const rules = useRules(orgId);
  const team = useTeam(orgId);
  const published = usePublishedCount(orgId);
  const plan = useBillingPlan(orgId);

  const load = (q: { isPending: boolean; isError: boolean }): LoadState => (q.isPending ? "loading" : q.isError ? "unknown" : "ok");
  const of = (q: { isPending: boolean; isError: boolean }, done: () => boolean): StepStatus =>
    q.isPending ? "loading" : q.isError ? "unknown" : done() ? "done" : "todo";

  const licenceRule = market.licence?.fields.find((f) => f.kind === "org") ?? null;
  const steps: Record<SetupStep, StepStatus> = {
    profile: profile.isPending ? "loading" : !own ? "unknown" : filled(own.phone) && filled(own.email) && filled(own.city) ? "done" : "todo",
    licence: profile.isPending ? "loading" : !own ? "unknown" : market.isPending ? "loading" : !licenceRule ? "notNeeded" : filled(own.license_number) ? "done" : "todo",
    branding: of(theme, () => !!theme.data?.updated_at),
    whatsapp: of(wa, () => !!wa.data && connectionState(wa.data) === "connected"),
    team: members.isPending ? "loading" : members.isError ? "unknown" : members.data.length > 1 || (invites.data?.length ?? 0) > 0 ? "done" : "todo",
    routing: of(rules, () => !!rules.data?.saved),
    listing: of(published, () => (published.data ?? 0) > 0),
  };
  // Once they have invited someone, the steps about a team apply to them too.
  const alone = individual && steps.team !== "done";
  return {
    steps,
    alone,
    order: alone ? SETUP_STEPS.filter((s) => !TEAM_STEPS.includes(s)) : SETUP_STEPS,
    profileBlocked: !profile.isPending && !own,
    wa: wa.data,
    waState: load(wa),
    provisioning,
    receivingAgents: team.data?.filter((a) => a.receives_leads).length ?? null,
    teamState: load(team),
    published: published.data ?? null,
    publishedState: load(published),
    plan: plan.data ?? null,
    planState: load(plan),
  };
}
