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
      attentionReplies: "org",
      performance: "org",
      listings: "org",
      planUsage: true,
      insights: "org",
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
      attentionReplies: "mine",
      performance: "mine",
      listings: "mine",
      planUsage: false,
      insights: "mine",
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

const enquiries = (over: Record<string, unknown> = {}) => ({ received: 0, answered: 0, unanswered: 0, median_first_reply_minutes: null, answered_within_1h_pct: null, ...over });
const agentRow = (id: number, name: string, enq: Record<string, unknown> = {}, completed = 0) => ({
  agent_id: id, name, enquiries: enquiries(enq), viewings: { scheduled: 0, completed, no_show: 0, cancelled: 0 }, leads: { assigned: 0, qualified: 0, closed: 0 },
});
const report = (agents: ReturnType<typeof agentRow>[], totals: Record<string, unknown> = {}) => ({
  agents, totals: { enquiries: enquiries(totals), viewings: { scheduled: 0, completed: 0, no_show: 0, cancelled: 0 }, leads: { assigned: 0, qualified: 0, closed: 0 } },
});
const ago = (minutes: number) => new Date(Date.now() - minutes * 60_000).toISOString();
const inboxRow = (id: string, over: Record<string, unknown> = {}) => ({
  kind: "whatsapp", id, lead_id: null, needs_reply: true, window_open: null, window_expires_at: null,
  last_message: { direction: "in", preview: "", at: ago(5) }, ...over,
});

function mockBackend(overrides: Parameters<typeof server.use> = []) {
  server.use(
    ...overrides,
    http.get(apiUrl("/whatsapp/config/"), () =>
      HttpResponse.json({ phone_number_id: "", display_phone: "", is_active: false, webhook_verified_at: null, ai_enabled: true }),
    ),
    http.get(apiUrl("/inbox/"), ({ request }) => {
      expect(new URL(request.url).searchParams.get("filter")).toBe("needs_reply");
      return HttpResponse.json({ results: [], next_cursor: null });
    }),
    http.get(apiUrl("/leads/"), () => HttpResponse.json(page([]))),
    http.get(apiUrl("/reports/agent-performance/"), () => HttpResponse.json(report([]))),
    http.get(apiUrl("/properties/"), () => HttpResponse.json(page([], { count: 0 }))),
    http.get(apiUrl("/properties/mine/"), () => HttpResponse.json([])),
    http.get(apiUrl("/billing/usage/"), () => HttpResponse.json({ plan: "basic", limits: {}, usage: {} })),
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

  it("v2, owner: replies, insights, team ranking, listings and plan usage, each linked", async () => {
    mockBackend([
      http.get(apiUrl("/inbox/"), () =>
        HttpResponse.json({
          results: [
            inboxRow("s1", { lead_id: "hot-1", last_message: { direction: "in", preview: "", at: ago(180) } }),
            inboxRow("s2", { lead_id: "hot-2" }), // hot, but only 5 minutes ago
            inboxRow("s3", { window_open: true, window_expires_at: ago(-60) }),
          ],
          next_cursor: "more",
        }),
      ),
      http.get(apiUrl("/leads/"), ({ request }) => {
        const q = new URL(request.url).searchParams;
        expect([q.get("needs_reply"), q.get("score_min")]).toEqual(["true", "70"]);
        return HttpResponse.json(page([{ id: "hot-1" }, { id: "hot-2" }]));
      }),
      http.get(apiUrl("/reports/agent-performance/"), ({ request }) => {
        expect(new URL(request.url).searchParams.get("from")).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        return HttpResponse.json(
          report(
            [agentRow(1, "No Replies"), agentRow(2, "Slow Sam", { received: 4, answered: 2, median_first_reply_minutes: 90 }), agentRow(3, "Fast Fay", { received: 2, answered: 2, median_first_reply_minutes: 12 }, 3)],
            { unanswered: 2, median_first_reply_minutes: 45 },
          ),
        );
      }),
      http.get(apiUrl("/properties/"), ({ request }) => {
        const q = new URL(request.url).searchParams;
        const counts: Record<string, number> = { draft: 4, pending_review: 0, suspended: 1 };
        if (q.get("expires_before")) expect(q.get("status")).toBe("published,under_offer");
        return HttpResponse.json(page([], { count: q.get("expires_before") ? 2 : counts[q.get("status")!] }));
      }),
      http.get(apiUrl("/billing/usage/"), () =>
        HttpResponse.json({
          plan: "basic", limits: {},
          usage: { agents: { used: 8, limit: 10, remaining: 2 }, inventory: { used: 0, limit: null, remaining: null }, wa_tokens: { used: 5000, limit: 5000, remaining: 0 } },
        }),
      ),
    ]);
    const { container } = renderHome(owner());
    const link = (name: string) => screen.findByRole("link", { name });
    const base = `/w/${TEST_ORG_ID}`;

    expect(await link("3+ conversations need a reply")).toHaveAttribute("href", `${base}/inbox?filter=needs_reply`);
    expect(await link("3 leads have no agent")).toHaveAttribute("href", `${base}/leads?view=unassigned`);
    expect(await link("2 overdue tasks")).toHaveAttribute("href", `${base}/tasks?tab=overdue`);
    expect(await link("1 upcoming viewing not confirmed")).toHaveAttribute("href", `${base}/calendar`);
    expect(await link("1 hot lead has waited 2 hours or more")).toHaveAttribute("href", `${base}/leads?view=needs_reply&score_min=70`);
    expect(await link("1 WhatsApp chat closes for replies within 2 hours")).toBeInTheDocument();
    expect(await link("2 enquiries from the last 7 days have no reply")).toBeInTheDocument();
    expect(await link("1 listing is suspended")).toHaveAttribute("href", `${base}/listings?tab=suspended`);
    expect(await link("2 listings expire within 7 days")).toBeInTheDocument();
    expect(await link("4 drafts to finish")).toBeInTheDocument();
    expect(screen.queryByText(/waiting for review/)).not.toBeInTheDocument();

    const team = screen.getByRole("region", { name: "Team results" });
    expect((await within(team).findAllByRole("rowheader")).map((h) => h.textContent)).toEqual(["Fast Fay", "Slow Sam", "No Replies"]);
    expect(within(team).getByRole("row", { name: /Slow Sam/ })).toHaveTextContent("1.5 h2 of 4");
    expect(within(screen.getByRole("region", { name: "Lead summary" })).getByText("45 min")).toBeInTheDocument();

    const plan = screen.getByRole("region", { name: "Plan usage" });
    expect(await within(plan).findByRole("meter", { name: "AI replies this month" })).toHaveAttribute("aria-valuenow", "100");
    expect(within(plan).getByText("Limit reached")).toBeInTheDocument();
    // FBG-090 (s48): seats and listings are real counts, shown like the AI replies.
    expect(within(plan).getByRole("meter", { name: "Agents" })).toHaveAttribute("aria-valuenow", "80");
    expect(within(plan).getByText("8 of 10")).toBeInTheDocument();
    expect(within(plan).getByText("Close to the limit")).toBeInTheDocument();
    expect(within(plan).getByText("0 (no limit)")).toBeInTheDocument(); // listings without a limit: no meter
    expect(within(plan).getAllByRole("meter")).toHaveLength(2);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("v2, agent: own listings and reply time; never asks for billing or organization listings", async () => {
    const asked: string[] = [];
    const record = (path: string) => http.get(apiUrl(path), () => (asked.push(path), apiError(403, "permission_denied", "Forbidden.")));
    mockBackend([
      record("/billing/usage/"),
      record("/properties/"),
      http.get(apiUrl("/properties/mine/"), () =>
        HttpResponse.json([
          { status: "draft", expires_at: null },
          { status: "published", expires_at: ago(-60 * 24 * 3) },
          { status: "published", expires_at: ago(-60 * 24 * 30) },
          { status: "sold", expires_at: ago(60) },
        ]),
      ),
      http.get(apiUrl("/reports/agent-performance/"), () => HttpResponse.json(report([agentRow(7, "Me")], { median_first_reply_minutes: 30 }))),
    ]);
    renderHome({ ...makeSession({ account: "agent", role: "agent", agentProfile: true }), timeZone: "UTC" });

    expect(await screen.findByRole("link", { name: "1 draft to finish" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "1 listing expires within 7 days" })).toBeInTheDocument();
    expect(await screen.findByText("30 min")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Team results" })).not.toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Act now" })).not.toBeInTheDocument(); // nothing found
    expect(asked).toEqual([]);
  });

  it("people who asked for a person are counted apart from other replies (UX-AUD-014)", async () => {
    mockBackend([
      http.get(apiUrl("/inbox/"), () =>
        HttpResponse.json({
          results: [
            inboxRow("a", { handoff_requested_at: ago(3), controller: "ai" }),
            inboxRow("b", { handoff_requested_at: ago(9), controller: "agent" }), // a person already took it
            inboxRow("c", { handoff_requested_at: null, controller: "ai" }),
          ],
          next_cursor: null,
        }),
      ),
    ]);
    renderHome(owner());
    expect(await screen.findByRole("link", { name: "1 person asked to talk to a person" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/inbox?filter=needs_reply`);
    expect(screen.getByRole("link", { name: "2 conversations need a reply" })).toBeInTheDocument();
  });

  it("v2, viewer: team results only; no lead list, inbox, listings or billing calls", async () => {
    const asked: string[] = [];
    const record = (path: string) => http.get(apiUrl(path), () => (asked.push(path), apiError(403, "permission_denied", "Forbidden.")));
    mockBackend([record("/inbox/"), record("/leads/"), record("/properties/"), record("/properties/mine/"), record("/billing/usage/"), record("/leads/pipeline/board/")]);
    renderHome(makeSession({ account: "client", role: "viewer" }));
    expect(await screen.findByText("No agents in the team yet.")).toBeInTheDocument();
    expect(asked).toEqual([]);
  });

  it("a failed report keeps the other KPIs and offers retry on the team card", async () => {
    mockBackend([http.get(apiUrl("/reports/agent-performance/"), () => apiError(503, "unavailable", "Service unavailable."))]);
    renderHome(owner());
    const team = await screen.findByRole("region", { name: "Team results" });
    expect(await within(team).findByRole("button", { name: "Try again" })).toBeInTheDocument();
    const kpis = screen.getByRole("region", { name: "Lead summary" });
    expect(within(kpis).getByText("Hot leads")).toBeInTheDocument();
    expect(within(kpis).queryByText("First reply")).not.toBeInTheDocument();
  });

  it("a role with no home widgets gets an explanation instead of a blank page", () => {
    // No role has an empty home today; a session without capabilities in this org stands in.
    renderHome(makeSession({ account: "client", role: "viewer" }), OTHER_ORG_ID);
    expect(screen.getByText("Nothing to show on your home yet")).toBeInTheDocument();
  });
});
