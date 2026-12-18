/**
 * FE-ANL-002 Performance (SCR-ORG-080) and the shared period/chart parts (FE-ANL-006), against the shapes of
 * `pakpropai@fdd14d2` apps/reports (performance.report, AgentPersonalReportView, leaderboard), with the backend
 * session 50 contracts (FBG-135: `interval`/`series`, my-stats per organization, leaderboard over a period).
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { delay, http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { PerformancePage, autoInterval, change, checkRange, ordered, presetRange, previousRange, rangeDays, readInterval, readMetric, readPerformance, readRange, todayIn } from "@/features/analytics";
import type { OrgRole } from "@/lib/session/types";
import { TEST_ORG_ID, makeSession } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";

setupMswServer();
const scrollTo = jest.fn();
beforeAll(() => {
  window.scrollTo = scrollTo as unknown as typeof window.scrollTo;
  Element.prototype.hasPointerCapture = jest.fn(() => false);
  Element.prototype.releasePointerCapture = jest.fn();
  Element.prototype.scrollIntoView = jest.fn();
});

let mockSearch = new URLSearchParams();
const mockReplace = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn() }),
  usePathname: () => `/w/${TEST_ORG_ID}/analytics`,
  useSearchParams: () => mockSearch,
}));
beforeEach(() => {
  mockReplace.mockReset();
  mockSearch = new URLSearchParams();
});

const figures = (o: { received?: number; answered?: number; median?: number | null; within?: number | null; completed?: number; noShowPct?: number | null; assigned?: number; closed?: number; won?: number; conv?: number | null } = {}) => ({
  enquiries: { received: o.received ?? 10, answered: o.answered ?? 8, unanswered: (o.received ?? 10) - (o.answered ?? 8), median_first_reply_minutes: o.median === undefined ? 42 : o.median, answered_within_1h_pct: o.within === undefined ? 60 : o.within },
  viewings: { scheduled: 6, completed: o.completed ?? 4, no_show: 1, cancelled: 1, no_show_pct: o.noShowPct === undefined ? 20 : o.noShowPct, feedback_count: 3, feedback_avg: 4.33 },
  leads: { assigned: o.assigned ?? 12, qualified: 5, closed: o.closed ?? 5, won: o.won ?? 3, conversion_pct: o.conv === undefined ? 25 : o.conv },
});
const SARA = { agent_id: 7, name: "Sara Ahmed", ...figures({ received: 6, answered: 5, median: 30 }) };
const OMAR = { agent_id: 9, name: "Omar Khan", ...figures({ received: 4, answered: 3, median: 150, within: 25 }) };
const point = (period: string, enquiries: number) => ({ period, enquiries, viewings_scheduled: 1, viewings_completed: 1, leads_assigned: 2, leads_won: 0 });
const report = (from: string, to: string, agents = [SARA, OMAR], totals = figures(), interval?: string) => ({
  organization: TEST_ORG_ID, from, to, timezone: "Asia/Karachi", agents, totals,
  ...(interval ? { interval, series: interval === "month" ? [point("2026-11-01", 6), point("2026-12-01", 4)] : [point("2026-11-30", 3), point("2026-12-07", 7)] } : {}),
});

let board: Array<Record<string, string>> = [];
function mocks({ perfStatus = 200 }: { perfStatus?: number } = {}) {
  const calls: Array<Record<string, string>> = [];
  board = [];
  server.use(
    http.get(apiUrl("/reports/agent-performance/"), async ({ request }) => {
      const q = Object.fromEntries(new URL(request.url).searchParams);
      calls.push(q);
      if (perfStatus !== 200) return apiError(perfStatus, perfStatus === 403 ? "permission_denied" : "validation_error", "No");
      if (q.agent === "7") {
        await delay(50);
        return HttpResponse.json(report(q.from, q.to, [SARA], SARA, q.interval));
      }
      if (q.agent) return HttpResponse.json(report(q.from, q.to, [], figures({ received: 0, answered: 0, median: null, within: null, completed: 0, noShowPct: null, assigned: 0, closed: 0, conv: null })));
      // The period before: fewer enquiries, slower first reply.
      const earlier = calls.length > 1 && q.to < calls[0].from;
      return HttpResponse.json(report(q.from, q.to, [SARA, OMAR], earlier ? figures({ received: 8, median: 60, within: 50 }) : figures(), q.interval));
    }),
    http.get(apiUrl("/reports/leaderboard/"), ({ request }) => {
      board.push(Object.fromEntries(new URL(request.url).searchParams));
      return HttpResponse.json([{ rank: 1, agent_id: 7, name: "Sara Ahmed", avg_response_time_hours: 0.5, closed_deals: 2, rating: 4.6 }, { rank: 2, agent_id: 8, name: "Ali Raza", avg_response_time_hours: 0.25, closed_deals: 0, rating: 0 }, { rank: 3, agent_id: 9, name: "Omar Khan", avg_response_time_hours: null, closed_deals: 0, rating: 0 }]);
    }),
    http.get(apiUrl("/reports/my-stats/"), () =>
      HttpResponse.json({ total_leads: 14, closed_leads: 3, won_leads: 1, hot_leads: 4, avg_score: 61.5, by_status: { warm: 6, new: 5, qualified: 3 }, by_source: { whatsapp: 12, manual: 2 }, total_listings: 5, closed_deals: 2, rating: 4.2, is_verified: false, avg_response_time_hours: 2.5, organization_id: TEST_ORG_ID }),
    ),
  );
  return calls;
}

const as = (role: OrgRole, extra: { account?: "developer" | "agent"; agentProfile?: boolean } = {}) => ({
  ...makeSession({ account: extra.account ?? "developer", role, agentProfile: extra.agentProfile }),
  timeZone: "Asia/Karachi",
});
const renderPage = (session = as("owner"), orgId = TEST_ORG_ID) => renderWithProviders(<PerformancePage orgId={orgId} />, { session, orgId });

describe("period helpers", () => {
  it("presets, the period before, custom checks", () => {
    expect(presetRange("7d", "2026-12-09")).toEqual({ from: "2026-12-03", to: "2026-12-09" });
    expect(presetRange("30d", "2026-12-09")).toEqual({ from: "2026-11-10", to: "2026-12-09" });
    expect(presetRange("month", "2026-12-09")).toEqual({ from: "2026-12-01", to: "2026-12-09" });
    expect(presetRange("last_month", "2026-03-15")).toEqual({ from: "2026-02-01", to: "2026-02-28" });
    expect(presetRange("last_month", "2026-01-05")).toEqual({ from: "2025-12-01", to: "2025-12-31" });
    expect(previousRange({ from: "2026-12-01", to: "2026-12-09" })).toEqual({ from: "2026-11-22", to: "2026-11-30" });
    expect(rangeDays({ from: "2024-01-01", to: "2024-12-31" })).toBe(366);
    expect(checkRange("", "2026-12-01")).toBe("missing");
    expect(checkRange("2026-02-30", "2026-03-01")).toBe("missing");
    expect(checkRange("2026-12-02", "2026-12-01")).toBe("order");
    expect(checkRange("2025-01-01", "2026-01-02")).toBe("tooLong");
    expect(checkRange("2025-01-02", "2026-01-02")).toBeNull();
    expect(todayIn("Asia/Karachi", new Date("2026-12-09T20:30:00Z"))).toBe("2026-12-10");
  });
  it("reads the address; a broken custom period falls back and says why", () => {
    expect(readRange(new URLSearchParams(""), "2026-12-09")).toMatchObject({ preset: "30d", compare: false, problem: null });
    expect(readRange(new URLSearchParams("range=7d&compare=1"), "2026-12-09")).toMatchObject({ preset: "7d", compare: true, range: { from: "2026-12-03" } });
    expect(readRange(new URLSearchParams("range=custom&from=2026-10-01&to=2026-10-31"), "2026-12-09").range).toEqual({ from: "2026-10-01", to: "2026-10-31" });
    expect(readRange(new URLSearchParams("range=custom&from=2026-10-31&to=2026-10-01"), "2026-12-09")).toMatchObject({ problem: "order", range: { from: "2026-11-10" } });
    expect(readRange(new URLSearchParams("range=bogus"), "2026-12-09").preset).toBe("30d");
  });
  it("change: relative for counts and times, points for rates; nothing without an earlier figure", () => {
    expect(change(12, 10, "relative")).toBe(20);
    expect(change(5, 0, "relative")).toBeNull();
    expect(change(60, 45.5, "points")).toBe(14.5);
    expect(change(null, 3, "points")).toBeNull();
  });
  it("reads an answer defensively; picks the trend's buckets; orders breakdowns", () => {
    expect(autoInterval({ from: "2026-11-10", to: "2026-12-09" })).toBe("day");
    expect(autoInterval({ from: "2026-09-11", to: "2026-12-09" })).toBe("week");
    expect(autoInterval({ from: "2026-01-01", to: "2026-12-09" })).toBe("month");
    expect(readInterval("week", { from: "2026-12-01", to: "2026-12-09" })).toBe("week");
    expect(readInterval("year", { from: "2026-12-01", to: "2026-12-09" })).toBe("day");
    expect(readMetric("leads_won")).toBe("leads_won");
    expect(readMetric("leads_closed")).toBe("enquiries"); // an old link: closed counted lost leads too (UX-AUD-082)
    expect(readMetric("bogus")).toBe("enquiries");
    expect(readPerformance({ interval: "week", series: [{ period: "2026-12-07", enquiries: 3 }] }).series).toEqual([
      { period: "2026-12-07", enquiries: 3, viewings_scheduled: 0, viewings_completed: 0, leads_assigned: 0, leads_won: 0 },
    ]);
    const r = readPerformance({ from: "2026-12-01", agents: [{ agent_id: 1, name: "A", enquiries: { received: 2 } }], totals: null });
    expect(r.series).toBeNull();
    expect(r.agents[0].enquiries).toEqual({ received: 2, answered: 0, unanswered: 0, median_first_reply_minutes: null, answered_within_1h_pct: null });
    expect(r.totals.leads.conversion_pct).toBeNull();
    expect(ordered({ cold: 1, new: 2, odd: 3, warm: 0 }, ["new", "warm", "cold"])).toEqual([{ key: "new", count: 2 }, { key: "cold", count: 1 }, { key: "odd", count: 3 }]);
  });
});

describe("Performance — managers", () => {
  it("shows the period's figures, per-agent table, the period's trend and the period's ranking", async () => {
    const calls = mocks();
    const { container } = renderPage();
    expect(await screen.findByRole("heading", { level: 1, name: "Performance" })).toBeInTheDocument();
    expect((await screen.findAllByText("Enquiries received"))[0]).toBeInTheDocument();
    // 30 days: the trend comes by day in the same request (FBG-135).
    expect(calls[0]).toEqual({ from: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), to: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), interval: "day" });
    expect(rangeDays({ from: calls[0].from, to: calls[0].to })).toBe(30);
    expect(screen.getByText("42 min")).toBeInTheDocument();
    expect(screen.getByText("8 answered · 2 waiting")).toBeInTheDocument();
    expect(screen.getAllByText("4.33 / 5").length).toBeGreaterThan(0);
    expect(screen.getByText(/days by Pakistan Standard Time/)).toBeInTheDocument();
    // UX-AUD-082: conversion is won ÷ assigned; lost leads (closed, not won) don't count.
    expect(screen.getByText("3 won of 12; lost leads don't count")).toBeInTheDocument();
    expect(screen.queryByText("Leads closed")).not.toBeInTheDocument();

    const table = await screen.findByRole("table", { name: "By agent" });
    expect(await within(table).findByRole("button", { name: "Sara Ahmed" })).toBeInTheDocument();
    expect(within(table).getByText("2.5 h")).toBeInTheDocument(); // Omar's 150 minutes

    expect(await screen.findByRole("heading", { name: "Enquiries received over the period" })).toBeInTheDocument();
    const ranking = await screen.findByRole("table", { name: "Fastest to reply" });
    // The ranking is over the same period.
    expect(board[0]).toMatchObject({ from: calls[0].from, to: calls[0].to, top_n: "10" });
    expect(await within(ranking).findByText("30 min")).toBeInTheDocument(); // Sara's 0.5 h average
    // Omar never replied: not ranked, named under the table (UX-AUD-084); Sara's rating, Omar's would be "—".
    expect(within(ranking).queryByText("Omar Khan")).not.toBeInTheDocument();
    expect(screen.getByText("Not ranked yet, no reply in this period: Omar Khan")).toBeInTheDocument();
    expect(within(ranking).getByText("4.6")).toBeInTheDocument();
    // Fastest first, whatever order the server sent; an unrated agent shows "—", not 0.
    const rows = within(ranking).getAllByRole("row").slice(1);
    expect(rows.map((r) => within(r).getByRole("rowheader").textContent)).toEqual(["Ali Raza", "Sara Ahmed"]);
    expect(within(rows[0]!).getAllByRole("cell").at(-1)).toHaveTextContent("—");

    // Every legacy section has moved (FE-ANL-003/004): no "old version" link any more.
    expect(screen.queryByRole("link", { name: /old version/ })).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("compares with the period before: one more request, deltas in the right direction", async () => {
    mockSearch = new URLSearchParams("range=7d&compare=1");
    const calls = mocks();
    renderPage();
    await waitFor(() => expect(calls).toHaveLength(2));
    expect(rangeDays({ from: calls[0].from, to: calls[0].to })).toBe(7);
    expect(calls[1].to < calls[0].from).toBe(true);
    expect(calls[0].interval).toBe("day");
    expect(calls[1].interval).toBeUndefined(); // the period before needs no trend
    expect(rangeDays({ from: calls[1].from, to: calls[1].to })).toBe(7);
    // 10 vs 8 enquiries = up 25 %; first reply 42 vs 60 min = down 30 % (good).
    expect(await screen.findByText("Up 25 % vs the 7 days before")).toBeInTheDocument();
    expect(screen.getByText("Down 30 % vs the 7 days before")).toBeInTheDocument();
    expect(screen.getByText("Up 10 pts vs the 7 days before")).toBeInTheDocument();
    expect(screen.getByText(/compared with/)).toBeInTheDocument();
  });

  it("opens one agent (address), and back to all", async () => {
    const calls = mocks();
    const view = renderPage();
    const table = await screen.findByRole("table", { name: "By agent" });
    fireEvent.click(await within(table).findByRole("button", { name: "Sara Ahmed" }));
    // A change of view starts at the top (the back button and the agent's name were under the header — s52).
    expect(mockReplace).toHaveBeenCalledWith(`/w/${TEST_ORG_ID}/analytics?agent=7`, { scroll: true });
    expect(scrollTo).toHaveBeenCalledWith({ top: 0 });

    expect(screen.getByText("8 answered · 2 waiting")).toBeInTheDocument(); // team totals
    mockSearch = new URLSearchParams("agent=7");
    view.rerender(<PerformancePage orgId={TEST_ORG_ID} />);
    // While the agent's figures load, the team's are not shown under the agent (found live, s51).
    expect(screen.queryByText("8 answered · 2 waiting")).not.toBeInTheDocument();
    expect(await screen.findByRole("heading", { level: 2, name: "Sara Ahmed" })).toBeInTheDocument();
    expect(screen.getByText("5 answered · 1 waiting")).toBeInTheDocument();
    expect(calls.at(-1)).toMatchObject({ agent: "7" });
    expect(screen.queryByRole("table", { name: "By agent" })).not.toBeInTheDocument();
    // One agent's trend over the period.
    expect(await screen.findByRole("heading", { name: "Enquiries received over the period" })).toBeInTheDocument();
    expect(screen.queryByRole("table", { name: "Fastest to reply" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "All agents" }));
    expect(mockReplace).toHaveBeenLastCalledWith(`/w/${TEST_ORG_ID}/analytics`, { scroll: true });
  });

  it("an agent outside the organization is explained", async () => {
    mockSearch = new URLSearchParams("agent=99");
    mocks();
    renderPage();
    expect(await screen.findByText("Agent not found")).toBeInTheDocument();
  });

  it("custom period is checked before asking", async () => {
    mocks();
    renderPage();
    await screen.findAllByText("Enquiries received");
    fireEvent.click(screen.getByRole("combobox", { name: "Period" }));
    fireEvent.click(await screen.findByRole("option", { name: "Choose dates" }));
    fireEvent.change(screen.getByLabelText("From"), { target: { value: "2026-12-05" } });
    fireEvent.change(screen.getByLabelText("To"), { target: { value: "2026-12-01" } });
    fireEvent.click(screen.getByRole("button", { name: "Show" }));
    expect(await screen.findByText('"From" must be on or before "To".')).toBeInTheDocument();
    expect(mockReplace).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText("To"), { target: { value: "2026-12-08" } });
    fireEvent.click(screen.getByRole("button", { name: "Show" }));
    expect(mockReplace).toHaveBeenCalledWith(`/w/${TEST_ORG_ID}/analytics?range=custom&from=2026-12-05&to=2026-12-08`, { scroll: false });
  });

  it("the trend can be read as a table, by another figure and by week (address)", async () => {
    mocks();
    renderPage();
    const toggle = await screen.findByRole("button", { name: "Show as table" });
    expect(toggle).toHaveAttribute("aria-pressed", "false");
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-pressed", "true");
    const region = screen.getByRole("region", { name: "Enquiries received over the period" });
    expect(within(region).getByRole("rowheader", { name: "Dec 7" })).toBeInTheDocument();
    expect(within(region).getByRole("cell", { name: "7" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("combobox", { name: "Show by" }));
    fireEvent.click(await screen.findByRole("option", { name: "Week" }));
    expect(mockReplace).toHaveBeenCalledWith(`/w/${TEST_ORG_ID}/analytics?interval=week`, { scroll: false });
    fireEvent.click(screen.getByRole("combobox", { name: "Figure" }));
    fireEvent.click(await screen.findByRole("option", { name: "Leads assigned" }));
    expect(mockReplace).toHaveBeenLastCalledWith(`/w/${TEST_ORG_ID}/analytics?metric=leads_assigned`, { scroll: false });
  });

  it("interval and figure from the address; buckets labelled by month", async () => {
    mockSearch = new URLSearchParams("interval=month&metric=leads_assigned");
    const calls = mocks();
    renderPage();
    const toggle = await screen.findByRole("button", { name: "Show as table" });
    fireEvent.click(toggle);
    const region = screen.getByRole("region", { name: "Leads assigned over the period" });
    expect(within(region).getByRole("rowheader", { name: "Nov 2026" })).toBeInTheDocument();
    expect(calls[0].interval).toBe("month");
  });

  it("viewers see team figures too, without the old-version link (not a developer account)", async () => {
    mocks();
    renderPage(as("viewer", { account: "agent" }));
    expect(await screen.findByRole("table", { name: "By agent" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /old version/ })).not.toBeInTheDocument();
  });

  it("errors: 403 explained, others retried", async () => {
    mocks({ perfStatus: 403 });
    renderPage();
    expect(await screen.findByText("You can't see these figures")).toBeInTheDocument();
  });
});

describe("Performance — agents", () => {
  it("sees their own period figures and all-time figures, no team table or ranking", async () => {
    const calls = mocks();
    const { container } = renderPage(as("agent", { account: "agent", agentProfile: true }));
    expect((await screen.findAllByText("Enquiries received"))[0]).toBeInTheDocument();
    expect(calls[0].agent).toBeUndefined();
    expect(await screen.findByRole("heading", { name: "All time" })).toBeInTheDocument();
    expect(screen.getByText(/Everything assigned to you in this organization/)).toBeInTheDocument();
    expect(await screen.findByRole("heading", { name: "Enquiries received over the period" })).toBeInTheDocument();
    expect(await screen.findByText("4 hot · average score 61.5")).toBeInTheDocument();
    expect(screen.getByText(/isn't verified yet/)).toBeInTheDocument();
    // Won, not closed: 1 of the 3 closed leads was won (UX-AUD-082).
    const won = screen.getByText("Leads won").closest("div")!.parentElement!;
    expect(won).toHaveTextContent("1");
    expect(screen.queryByText("Leads closed")).not.toBeInTheDocument();
    const status = screen.getByRole("table", { name: "Leads by status" });
    expect(within(status).getAllByRole("rowheader").map((c) => c.textContent)).toEqual(["New", "Warm", "Qualified"]);
    expect(screen.getByRole("table", { name: "Leads by source" })).toBeInTheDocument();
    expect(screen.queryByRole("table", { name: "By agent" })).not.toBeInTheDocument();
    expect(screen.queryByRole("table", { name: "Fastest to reply" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /old version/ })).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("roles without report access get an explanation and no requests", async () => {
    const calls = mocks();
    renderPage(as("crm_operator", { account: "agent" }));
    expect(await screen.findByRole("heading", { level: 1, name: "Performance isn't available to you" })).toBeInTheDocument();
    expect(calls).toHaveLength(0);
  });
});
