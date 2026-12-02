/**
 * FE-ORG-001: Home dashboard v1 — widget selection per role (capabilities with
 * membership scoping, backend s46) and the rendered widgets against MSW backend shapes.
 */
import { screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { capabilitiesFor } from "@/lib/permissions/capabilities";
import { SESSION_QUERY_KEY } from "@/lib/session/use-session";
import type { Session } from "@/lib/session/types";
import { HomeDashboard, homeLayout } from "@/features/home";
import { createTestQueryClient, renderWithProviders } from "@/test/render";
import { apiError, apiUrl, page, server, setupMswServer } from "@/test/server";
import { OTHER_ORG_ID, TEST_ORG_ID, makeSession, type SessionOptions } from "@/test/fixtures";

setupMswServer();

function layoutFor(opts: SessionOptions, orgId: string = TEST_ORG_ID) {
  const session = makeSession(opts);
  return homeLayout(capabilitiesFor(session, { orgId }), { hasAgentProfile: session.hasAgentProfile });
}

describe("homeLayout", () => {
  it("owner on an org account: every v1 widget, org scope", () => {
    expect(layoutFor({ account: "developer", role: "owner" })).toEqual({
      whatsAppBanner: true,
      kpis: "org",
      attentionUnassigned: true,
      attentionTasks: "org",
      attentionViewings: "org",
      viewings: "org",
      myTasks: false, // no agent profile → nothing can be assigned to them
      pipeline: "org",
      aiHealth: true,
    });
  });

  it("CRM operator: org lead/task/calendar widgets, no WhatsApp or AI (owner/admin only, FBG-009)", () => {
    const l = layoutFor({ account: "developer", role: "crm_operator", agentProfile: true });
    expect(l).toMatchObject({ whatsAppBanner: false, aiHealth: false, kpis: "org", viewings: "org", myTasks: true, pipeline: "org" });
  });

  it("agent: everything scoped to their own work", () => {
    const l = layoutFor({ account: "agent", role: "agent", agentProfile: true });
    expect(l).toEqual({
      whatsAppBanner: false,
      kpis: "mine",
      attentionUnassigned: false,
      attentionTasks: "mine",
      attentionViewings: "mine",
      viewings: "mine",
      myTasks: true,
      pipeline: "mine",
      aiHealth: false,
    });
  });

  it("team manager on any account type gets the organization scope", () => {
    const l = layoutFor({ account: "agent", role: "team_manager", agentProfile: true });
    expect(l).toMatchObject({ kpis: "org", viewings: "org", attentionUnassigned: true, attentionTasks: "org" });
  });

  it("viewer: organization totals and AI usage; no board or lead lists (totals only, FBG-062 decision)", () => {
    expect(layoutFor({ account: "client", role: "viewer" })).toMatchObject({
      kpis: "org", attentionUnassigned: false, pipeline: null, viewings: null, myTasks: false, aiHealth: true,
    });
  });

  it("independent agent (/w/me): own leads, viewings; no pipeline or tasks (no organization)", () => {
    const l = layoutFor({ account: "agent", agentProfile: true }, "me");
    expect(l).toMatchObject({ kpis: "mine", viewings: "mine", pipeline: null, myTasks: false, attentionTasks: null });
  });
});

/* ── Rendered dashboard ─────────────────────────────────────────────────── */

const at = (dayOffset: number, hour: number) => {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + dayOffset);
  d.setUTCHours(hour, 30, 0, 0);
  return d.toISOString();
};

const appointment = (id: string, over: Record<string, unknown>) => ({
  id, lead: `lead-${id}`, lead_name: null, property: null, property_title: null, agent: 7, agent_name: "Sara Khan",
  scheduled_at: at(0, 15), duration_minutes: 60, status: "confirmed", location: "", meeting_url: "", timezone: "UTC", ...over,
});

function mockBackend(overrides: Parameters<typeof server.use> = []) {
  server.use(
    ...overrides,
    http.get(apiUrl("/whatsapp/config/"), () =>
      HttpResponse.json({ phone_number_id: "", display_phone: "", is_active: false, webhook_verified_at: null, ai_enabled: true }),
    ),
    http.get(apiUrl("/leads/stats/"), () => HttpResponse.json({ hot_leads: 12, unassigned: 3, avg_score: 54.25, new_today: 5 })),
    http.get(apiUrl("/leads/tasks/"), ({ request }) => {
      const q = new URL(request.url).searchParams;
      if (q.get("due") === "overdue") return HttpResponse.json(page([], { count: 2 }));
      return HttpResponse.json(
        page([{ id: "t1", lead: "l1", kind: "call", title: "Call back Ahmed", due_at: at(0, 11), assignee: 7, assignee_name: "Me", status: "open", overdue: false }]),
      );
    }),
    http.get(apiUrl("/leads/appointments/"), ({ request }) => {
      const q = new URL(request.url).searchParams;
      if (q.get("upcoming") === "true" && q.get("status") === "scheduled")
        return HttpResponse.json(page([appointment("a1", { status: "scheduled" })], { count: 1 }));
      // Today's viewings (FBG-008): one day in the display zone, by time; the server filters.
      if (q.get("start") && q.get("end")) {
        expect(q.get("ordering")).toBe("scheduled_at");
        expect(Date.parse(q.get("end")!) - Date.parse(q.get("start")!)).toBe(24 * 3_600_000);
        const start = Date.parse(q.get("start")!);
        return HttpResponse.json(
          page([
            // Earlier today, already done: shown too (KI-FE-027).
            appointment("a0", { lead_name: "Earlier Person", agent_name: "Omar Ali", scheduled_at: new Date(start + 3_600_000).toISOString(), status: "completed" }),
            appointment("a1", { lead_name: "Ayesha Malik", property_title: "3‑bed apartment, DHA Phase 6", status: "scheduled", scheduled_at: new Date(start + 15 * 3_600_000).toISOString() }),
          ]),
        );
      }
      return HttpResponse.json(page([]));
    }),
    http.get(apiUrl("/leads/pipeline/board/"), ({ request }) => {
      expect(new URL(request.url).searchParams.get("per_stage")).toBe("1");
      return HttpResponse.json({
        organization: TEST_ORG_ID,
        stages: [
          { id: "s2", key: "viewing", name: "Viewing", kind: "open", position: 2, count: 4, leads: [] },
          { id: "s1", key: "new", name: "New", kind: "open", position: 1, count: 9, leads: [] },
          { id: "s3", key: "won", name: "Won", kind: "won", position: 3, count: 1, leads: [] },
        ],
      });
    }),
    http.get(apiUrl("/organizations/me/ai-stats/"), () =>
      HttpResponse.json({
        summary: { total_leads: 40, hot_leads: 12, routing_queue: 2, agent_assigned: 30, qualified_leads: 8, new_this_week: 9, leads_with_convos: 25, chat_success_rate: 36.0 },
        recent_conversations: [],
      }),
    ),
    http.get(apiUrl("/ai/token-budget/"), () => HttpResponse.json({ used: 4200, limit: 10000, percent: 42, state: "ok" })),
  );
}

function renderHome(session: Session, orgId: string = TEST_ORG_ID) {
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(SESSION_QUERY_KEY, session);
  return renderWithProviders(<HomeDashboard orgId={orgId} />, { session, orgId, queryClient });
}

const owner = () => ({ ...makeSession({ account: "developer", role: "owner" }), timeZone: "UTC" });

describe("HomeDashboard", () => {
  it("owner: org name, KPI strip, attention items, today's viewings only, pipeline, AI health, WhatsApp banner", async () => {
    mockBackend();
    const { container } = renderHome(owner());

    expect(screen.getByRole("heading", { level: 1, name: "Acme Realty" })).toBeInTheDocument();

    const kpis = await screen.findByRole("region", { name: "Lead summary" });
    expect(await within(kpis).findByText("54.3")).toBeInTheDocument();
    expect(within(kpis).getByText("New leads today").nextSibling).toHaveTextContent("5");
    expect(within(kpis).getByText("Unassigned")).toBeInTheDocument();

    expect(await screen.findByText("3 leads have no agent")).toBeInTheDocument();
    expect(await screen.findByText("2 overdue tasks")).toBeInTheDocument();
    expect(await screen.findByText("1 upcoming viewing not confirmed")).toBeInTheDocument();

    const viewings = screen.getByRole("region", { name: "Today's viewings" });
    expect(await within(viewings).findByText("Ayesha Malik")).toBeInTheDocument();
    const detail = within(viewings).getByText("3‑bed apartment, DHA Phase 6").closest("p");
    expect(detail).toHaveTextContent("3‑bed apartment, DHA Phase 6 · with Sara Khan");
    // User-supplied text is bidi-isolated so Latin names don't reorder inside RTL lines.
    expect(within(viewings).getByText("Sara Khan").tagName).toBe("BDI");
    expect(within(viewings).getByText("Not confirmed")).toBeInTheDocument();
    expect(within(viewings).getByText("Earlier Person")).toBeInTheDocument();

    const pipeline = screen.getByRole("region", { name: "Pipeline" });
    const stages = await within(pipeline).findAllByRole("listitem");
    expect(stages.map((s) => s.getAttribute("aria-label"))).toEqual(["New: 9 leads", "Viewing: 4 leads", "Won: 1 lead"]);

    const ai = screen.getByRole("region", { name: "AI assistant" });
    expect(await within(ai).findByText("36%")).toBeInTheDocument();
    expect(await within(ai).findByRole("meter", { name: "AI usage this period" })).toHaveAttribute("aria-valuenow", "42");

    const banner = await screen.findByRole("alert");
    expect(banner).toHaveTextContent("WhatsApp isn't connected");
    expect(within(banner).getByRole("link", { name: "Open WhatsApp settings" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/settings/whatsapp`);

    // Owners without an agent profile get no "my tasks" card.
    expect(screen.queryByRole("region", { name: "My tasks due today" })).not.toBeInTheDocument();

    expect(await axe(container)).toHaveNoViolations();
  });

  it("agent: own scope, no unassigned KPI, no WhatsApp/AI calls, tasks due today", async () => {
    const refused: string[] = [];
    const record = (path: string) => http.get(apiUrl(path), () => (refused.push(path), apiError(403, "permission_denied", "Forbidden.")));
    mockBackend([record("/whatsapp/config/"), record("/organizations/me/ai-stats/"), record("/ai/token-budget/")]);
    renderHome({ ...makeSession({ account: "agent", role: "agent", agentProfile: true }), timeZone: "UTC" });

    const kpis = await screen.findByRole("region", { name: "Lead summary" });
    expect(within(kpis).queryByText("Unassigned")).not.toBeInTheDocument();
    expect(screen.queryByText(/have no agent/)).not.toBeInTheDocument();

    const tasks = screen.getByRole("region", { name: "My tasks due today" });
    expect(await within(tasks).findByText("Call back Ahmed")).toBeInTheDocument();
    expect(within(tasks).getByText("Call")).toBeInTheDocument();
    expect(screen.getAllByText("Assigned to you").length).toBeGreaterThan(0);
    expect(screen.queryByRole("region", { name: "AI assistant" })).not.toBeInTheDocument();
    expect(refused).toEqual([]);
  });

  it("hides a widget the server refuses, and offers retry when a widget fails", async () => {
    let aiAsked = false;
    mockBackend([
      http.get(apiUrl("/organizations/me/ai-stats/"), () => ((aiAsked = true), apiError(403, "permission_denied", "Forbidden."))),
      http.get(apiUrl("/leads/pipeline/board/"), () => apiError(503, "unavailable", "Service unavailable.", undefined, "req-board")),
    ]);
    renderHome(owner());

    const pipeline = await screen.findByRole("region", { name: "Pipeline" });
    expect(await within(pipeline).findByText("req-board")).toBeInTheDocument();
    expect(within(pipeline).getByRole("button", { name: "Try again" })).toBeInTheDocument();
    await waitFor(() => expect(aiAsked).toBe(true));
    await waitFor(() => expect(screen.queryByRole("region", { name: "AI assistant" })).not.toBeInTheDocument());
  });

  it("healthy WhatsApp shows no banner; empty days say so", async () => {
    mockBackend([
      http.get(apiUrl("/whatsapp/config/"), () =>
        HttpResponse.json({ phone_number_id: "123", display_phone: "+92300", is_active: true, webhook_verified_at: "2026-11-01T00:00:00Z", ai_enabled: true }),
      ),
      http.get(apiUrl("/leads/appointments/"), () => HttpResponse.json(page([]))),
      http.get(apiUrl("/leads/stats/"), () => HttpResponse.json({ hot_leads: 0, unassigned: 0, avg_score: null, new_today: 0 })),
      http.get(apiUrl("/leads/tasks/"), () => HttpResponse.json(page([]))),
    ]);
    renderHome(owner());

    expect(await screen.findByText("No viewings today.")).toBeInTheDocument();
    expect(await screen.findByText("All clear — nothing is waiting on you.")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("a role with no home widgets gets an explanation instead of a blank page", () => {
    // No role has an empty home today; a session without capabilities in this org stands in.
    renderHome(makeSession({ account: "client", role: "viewer" }), OTHER_ORG_ID);
    expect(screen.getByText("Nothing to show on your home yet")).toBeInTheDocument();
  });
});
