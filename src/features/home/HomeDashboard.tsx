"use client";

/**
 * SCR-ORG-001 Home — role-adaptive dashboard (FRONTEND_MASTER_SPECIFICATION
 * §5.1.3). Rendered inside the /w/[orgId] guard + app shell, so a session and
 * the org header are always present. Widgets come from capabilities
 * (`homeLayout`); the page reserves no space for widgets a role doesn't get.
 */
import { useLocale, useTranslations } from "next-intl";
import { LayoutDashboard } from "lucide-react";
import { useCapabilities } from "@/lib/permissions/react";
import { orgColumnForRoute } from "@/lib/permissions/capabilities";
import { formatDate, type AppLocale } from "@/lib/format";
import { useSession } from "@/lib/session/use-session";
import { Card } from "@/components/ui/Surface";
import { EmptyState } from "@/components/ui/EmptyState";
import { hasAnyWidget, hasAttention, homeLayout } from "./layout";
import { Insights, ListingsToFix, PlanUsageCard, TeamPerformance } from "./widgets-v2";
import { AiHealth, KpiStrip, MyTasksToday, NeedsAttention, PipelineSnapshot, TodaysViewings, WhatsAppBanner } from "./widgets";
import { useWelcomeDismissed, WelcomeCard } from "@/features/help/WelcomeCard";
import { SetupProgressCard } from "@/features/onboarding/SetupProgressCard";

export function HomeDashboard({ orgId }: { orgId: string }) {
  const t = useTranslations("home");
  const tw = useTranslations("workspace");
  const locale = useLocale() as AppLocale;
  const caps = useCapabilities();
  const { data: session } = useSession();
  const welcomeDismissed = useWelcomeDismissed(session?.user.id ?? "", orgId);
  if (!session) return null; // the guard renders children only with a session

  const layout = homeLayout(caps, { hasAgentProfile: session.hasAgentProfile });
  const column = orgColumnForRoute(session, orgId);
  const org = session.memberships.find((m) => m.organization.id === orgId)?.organization;
  const timeZone = session.timeZone ?? undefined;
  const ctx = { orgId, timeZone };
  // The banner shows only with `whatsapp.configure` (home layout), so the settings page is open to the reader.
  const whatsAppSettings = `/w/${orgId}/settings/whatsapp`;

  const team = layout.performance === "org";
  const left = hasAttention(layout) || layout.viewings !== null || team;
  const right = layout.myTasks || layout.pipeline !== null || layout.aiHealth || layout.listings !== null || layout.planUsage;

  return (
    <div className="mx-auto flex max-w-[1440px] flex-col gap-4 px-4 py-6 md:px-6">
      <header>
        <h1 className="text-2xl font-semibold text-default">{org?.name || tw("kind.org")}</h1>
        <p className="mt-1 text-sm text-muted">
          {t("today", { date: formatDate(new Date(), { locale, timeZone }) })}
          {column && <> · {tw(`orgRole.${column}`)}</>}
        </p>
      </header>

      <WelcomeCard userId={session.user.id} orgId={orgId} role={session.memberships.find((m) => m.organization.id === orgId)?.role ?? null} />
      {/* UX-J-001: after the welcome (which links to the guide itself), setup progress until it's finished. */}
      {welcomeDismissed && caps.has("org.settings") && <SetupProgressCard orgId={orgId} />}
      {layout.whatsAppBanner && <WhatsAppBanner {...ctx} settingsHref={whatsAppSettings} />}
      {layout.kpis && <KpiStrip {...ctx} scope={layout.kpis} firstReply={layout.performance !== null} />}

      {left || right ? (
        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
          {left && (
            <div className={right ? "flex flex-col gap-4 lg:col-span-7" : "flex flex-col gap-4 lg:col-span-12"}>
              {hasAttention(layout) && (
                <NeedsAttention
                  {...ctx}
                  unassigned={layout.attentionUnassigned}
                  tasks={layout.attentionTasks}
                  viewings={layout.attentionViewings}
                  replies={layout.attentionReplies}
                />
              )}
              {layout.insights && <Insights {...ctx} scope={layout.insights} performance={layout.performance !== null} />}
              {layout.viewings && <TodaysViewings {...ctx} scope={layout.viewings} />}
              {team && <TeamPerformance {...ctx} />}
            </div>
          )}
          {right && (
            <div className={left ? "flex flex-col gap-4 lg:col-span-5" : "flex flex-col gap-4 lg:col-span-12"}>
              {layout.myTasks && <MyTasksToday {...ctx} />}
              {layout.pipeline && <PipelineSnapshot {...ctx} scope={layout.pipeline} />}
              {layout.listings && <ListingsToFix {...ctx} scope={layout.listings} />}
              {layout.aiHealth && <AiHealth {...ctx} />}
              {layout.planUsage && <PlanUsageCard {...ctx} />}
            </div>
          )}
        </div>
      ) : (
        !hasAnyWidget(layout) && (
          <Card>
            <EmptyState icon={<LayoutDashboard />} title={t("nothingForRole")} description={t("nothingForRoleBody")} />
          </Card>
        )
      )}
    </div>
  );
}
