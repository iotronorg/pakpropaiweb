/**
 * FE-ORG-008 Agent profile & stats (SCR-ORG-085) against `pakpropai@f07cff4`: `leads/assignment/team/`
 * (+ PATCH `team/{id}/`), `leads/assignment/rules/`, `organizations/me/members/`,
 * `reports/agent-performance/?agent=`.
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ToastProvider } from "@/components/ui/Toast";
import { AgentPage } from "@/features/team-agent";
import type { TeamAgent } from "@/features/routing";
import type { OrgRole } from "@/lib/session/types";
import { TEST_ORG_ID, makeSession } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";

setupMswServer();
beforeAll(() => {
  window.scrollTo = jest.fn() as unknown as typeof window.scrollTo;
  Element.prototype.hasPointerCapture = jest.fn(() => false);
  Element.prototype.releasePointerCapture = jest.fn();
  Element.prototype.scrollIntoView = jest.fn();
});

let mockSearch = new URLSearchParams();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn() }),
  usePathname: () => `/w/${TEST_ORG_ID}/team/agents/7`,
  useSearchParams: () => mockSearch,
}));
beforeEach(() => {
  mockSearch = new URLSearchParams();
});

const agent = (id: string, extra: Partial<TeamAgent> = {}): TeamAgent => ({
  agent_id: id, name: `Agent ${id}`, employment_type: "internal", is_active: true, availability_status: "available",
  cities: ["Lahore"], areas: ["DHA Phase 6"], languages: ["Urdu"], specializations: ["plots"], accepts_leads: true,
  max_open_leads: null, cap: 10, open_leads: 4, receives_leads: true, ...extra,
});
const figures = (received: number) => ({
  enquiries: { received, answered: received - 1, unanswered: 1, median_first_reply_minutes: 30, answered_within_1h_pct: 70 },
  viewings: { scheduled: 3, completed: 2, no_show: 0, cancelled: 1, no_show_pct: 0, feedback_count: 1, feedback_avg: 4.5 },
  leads: { assigned: 9, qualified: 4, closed: 2, conversion_pct: 22.2 },
});

function mockApi({ team = [agent("7", { name: "Sara Ahmed" }), agent("9", { name: "Omar", employment_type: "freelance" })], perfStatus = 200 } = {}) {
  const sent: Array<[string, unknown]> = [];
  const perf: Array<Record<string, string>> = [];
  let rows = team.map((r) => ({ ...r }));
  server.use(
    http.get(apiUrl("/leads/assignment/rules/"), () => HttpResponse.json({ organization: TEST_ORG_ID, strategy: "best_match", match_city: "off", match_area: "off", match_language: "off", match_specialization: "off", only_available: false, max_open_leads: 10, saved: true })),
    http.get(apiUrl("/leads/assignment/team/"), () => HttpResponse.json({ organization: TEST_ORG_ID, results: rows })),
    http.patch(apiUrl("/leads/assignment/team/:id/"), async ({ params, request }) => {
      const body = (await request.json()) as Partial<TeamAgent>;
      sent.push([String(params.id), body]);
      rows = rows.map((r) => (r.agent_id === params.id ? { ...r, ...body, receives_leads: body.accepts_leads ?? r.receives_leads } : r));
      return HttpResponse.json(rows.find((r) => r.agent_id === params.id));
    }),
    http.get(apiUrl("/organizations/me/members/"), () =>
      HttpResponse.json([{ id: "m1", user_id: "u7", user_phone: null, user_name: "Sara Ahmed", agent_id: 7, role: "agent", employment_type: "internal", is_active: true, joined_at: "2026-03-02T10:00:00Z" }]),
    ),
    http.get(apiUrl("/reports/agent-performance/"), ({ request }) => {
      const q = Object.fromEntries(new URL(request.url).searchParams);
      perf.push(q);
      if (perfStatus !== 200) return apiError(perfStatus, "permission_denied", "No");
      const agents = q.agent === "7" ? [{ agent_id: 7, name: "Sara Ahmed", ...figures(12) }] : [];
      return HttpResponse.json({ organization: TEST_ORG_ID, from: q.from, to: q.to, timezone: "Asia/Karachi", agents, totals: figures(agents.length ? 12 : 0), interval: q.interval, series: [{ period: "2026-12-01", enquiries: 5, viewings_scheduled: 1, viewings_completed: 1, leads_assigned: 2, leads_closed: 0 }] });
    }),
  );
  return { sent, perf };
}

const as = (role: OrgRole) => ({ ...makeSession({ account: "developer", role }), timeZone: "Asia/Karachi" });
const renderPage = (agentId = "7", session = as("owner")) =>
  renderWithProviders(
    <ToastProvider>
      <AgentPage orgId={TEST_ORG_ID} agentId={agentId} />
    </ToastProvider>,
    { session, orgId: TEST_ORG_ID },
  );

describe("FE-ORG-008 agent page", () => {
  it("shows the agent's routing, matching, leads and figures for the period, asked for this agent only", async () => {
    const { perf } = mockApi();
    const { container } = renderPage();
    expect(await screen.findByRole("heading", { level: 1, name: "Sara Ahmed" })).toBeInTheDocument();
    expect(screen.getByText("Gets new leads")).toBeInTheDocument();
    expect(await screen.findByText(/Member since/)).toBeInTheDocument();
    expect(screen.getByText("Team limit: 10")).toBeInTheDocument();
    expect(screen.getByText("DHA Phase 6")).toBeInTheDocument();
    expect(screen.getByText("Plots and land")).toBeInTheDocument();
    expect(screen.getByText("4 of 10 open leads")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Their leads/ })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/leads?agent=7`);
    expect(screen.getByRole("link", { name: /Compare on Performance/ })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/analytics?agent=7`);
    expect(await screen.findByText("12")).toBeInTheDocument();
    expect(perf.length).toBeGreaterThan(0);
    expect(perf.every((q) => q.agent === "7")).toBe(true);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("a manager pauses the agent from the page", async () => {
    const { sent } = mockApi();
    renderPage("7", as("team_manager"));
    fireEvent.click(await screen.findByRole("switch", { name: "Accepts new leads" }));
    await waitFor(() => expect(sent).toEqual([["7", { accepts_leads: false }]]));
    expect(await screen.findByText("Sara Ahmed is paused")).toBeInTheDocument();
  });

  it("a manager sets the agent's own limit", async () => {
    const { sent } = mockApi();
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Lead limit for Sara Ahmed" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText(/Open leads at most/), { target: { value: "6" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save limit" }));
    await waitFor(() => expect(sent).toEqual([["7", { max_open_leads: 6 }]]));
  });

  it("a CRM operator sees routing read-only and no figures", async () => {
    const { perf } = mockApi();
    renderPage("7", as("crm_operator"));
    expect(await screen.findByRole("heading", { level: 1, name: "Sara Ahmed" })).toBeInTheDocument();
    expect(screen.queryByRole("switch")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Matching for/ })).not.toBeInTheDocument();
    expect(screen.getByText("Owners, admins and team managers change routing.")).toBeInTheDocument();
    expect(screen.getByText("Your role doesn't include agents' figures.")).toBeInTheDocument();
    expect(perf).toHaveLength(0);
  });

  it("an outside freelancer: no membership, no figures — said so", async () => {
    mockApi();
    renderPage("9");
    expect(await screen.findByRole("heading", { level: 1, name: "Omar" })).toBeInTheDocument();
    expect(await screen.findByText(/Not a member of this organization/)).toBeInTheDocument();
    expect(await screen.findByText("No figures for this agent")).toBeInTheDocument();
  });

  it("an agent who isn't in the team list, or a bad id, is not found", async () => {
    mockApi();
    const { unmount } = renderPage("42");
    expect(await screen.findByRole("heading", { level: 1, name: "Agent not found" })).toBeInTheDocument();
    unmount();
    renderPage("abc");
    expect(screen.getByRole("heading", { level: 1, name: "Agent not found" })).toBeInTheDocument();
  });

  it("agents and viewers can't open it", () => {
    mockApi();
    for (const role of ["agent", "viewer"] as const) {
      const { unmount } = renderPage("7", as(role));
      expect(screen.getByRole("heading", { level: 1, name: "You can't open agents' pages" })).toBeInTheDocument();
      unmount();
    }
  });

  it("figures refused by the backend are said, the rest stays", async () => {
    mockApi({ perfStatus: 403 });
    renderPage();
    expect(await screen.findByRole("heading", { level: 1, name: "Sara Ahmed" })).toBeInTheDocument();
    expect(await screen.findByText("You can't see these figures")).toBeInTheDocument();
    expect(screen.getByText("Team limit: 10")).toBeInTheDocument();
  });
});
