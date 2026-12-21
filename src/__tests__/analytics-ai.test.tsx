/**
 * FE-ANL-004 AI assistant (SCR-ORG-120 + SCR-ORG-083), against the shapes of `pakpropai@38f8bf6`:
 * `ai/token-budget/` (owner, org admin, viewer), `ai/costs/` and `ai/token-usage/` (owner, org admin),
 * `organizations/me/ai-stats/` (viewers without conversations), `reports/wa-tokens/` (report readers).
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { AiAssistantPage, readBudgetState, tokenUsageParams, waMonths } from "@/features/analytics";
import { consoleNotificationHref, notificationHref } from "@/features/notifications/links";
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
const mockReplace = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn() }),
  usePathname: () => `/w/${TEST_ORG_ID}/ai`,
  useSearchParams: () => mockSearch,
}));
beforeEach(() => {
  mockReplace.mockReset();
  mockSearch = new URLSearchParams();
});

const as = (role: OrgRole) => ({ ...makeSession({ account: "developer", role }), timeZone: "Asia/Karachi" });

const COSTS = {
  start: "2026-11-11", end: "2026-12-10", timezone: "Asia/Karachi", turns: 40, model_turns: 30, conversations: 12, qualified_leads: 3,
  tokens_in: 90000, tokens_out: 20000, cached_tokens: 1000, unpriced_turns: 2, fallback_turns: 4, guard_blocked_turns: 1,
  grounding_blocked_turns: 2, failed_turns: 0,
  costs: [{ currency: "USD", total: "0.36000000", per_conversation: "0.03000000", per_qualified_lead: "0.12000000" }, { currency: "PKR", total: "15.50000000", per_conversation: "1.29166667", per_qualified_lead: "5.16666667" }],
  by_day: [{ date: "2026-12-09", currency: "USD", turns: 10, cost: "0.09" }, { date: "2026-12-09", currency: "", turns: 2, cost: null }, { date: "2026-12-10", currency: "USD", turns: 5, cost: "0.04" }],
};

function mocks({ budget = { used: 42000, limit: 50000, percent: 84, state: "warning" }, costStatus = 200, viewer = false, bot = false } = {}) {
  const asked: Array<{ path: string; q: Record<string, string> }> = [];
  const log = (path: string, request: Request) => asked.push({ path, q: Object.fromEntries(new URL(request.url).searchParams) });
  server.use(
    http.get(apiUrl("/ai/token-budget/"), ({ request }) => (log("budget", request), HttpResponse.json(budget))),
    http.get(apiUrl("/ai/costs/"), ({ request }) => {
      log("costs", request);
      return costStatus === 200 ? HttpResponse.json(COSTS) : apiError(costStatus, costStatus === 400 ? "validation_error" : "permission_denied", "No");
    }),
    http.get(apiUrl("/ai/token-usage/"), ({ request }) => {
      log("usage", request);
      return HttpResponse.json({ total_tokens_in: 90000, total_tokens_out: 20000, total_calls: 30, cache_hits: 6, cache_hit_rate: 16.67, estimated_usd_cost: null, estimated_savings_usd: null });
    }),
    http.get(apiUrl("/organizations/me/ai-stats/"), ({ request }) => {
      log("stats", request);
      return HttpResponse.json({
        summary: { total_leads: 50, hot_leads: 8, routing_queue: 5, agent_assigned: 30, qualified_leads: 9, new_this_week: 6, leads_with_convos: 20, chat_success_rate: 35 },
        recent_conversations: viewer ? [] : [{ lead_id: "00000000-0000-4000-8000-000000000042", lead_phone: "+92 300 ••• 4567", lead_name: null, lead_score: 72, lead_status: "warm", message_preview: "Is the DHA house still available?", channel: "whatsapp", created_at: "2026-12-10T09:30:00Z" }],
      });
    }),
    http.get(apiUrl("/reports/bot/"), ({ request }) => {
      log("bot", request);
      // A backend before session 51 keeps this report for the platform's staff (403).
      return bot ? HttpResponse.json({ organization_id: TEST_ORG_ID, period: { from: "2026-11-11", to: "2026-12-10", messages: 120, inbound: 70, outbound: 50, conversations: 18, handoffs_requested: 4, taken_over: 3, daily: [] } }) : apiError(403, "permission_denied", "No");
    }),
    http.get(apiUrl("/reports/wa-tokens/"), ({ request }) => {
      log("wa", request);
      return HttpResponse.json({ monthly: [{ period: "2026-07", tokens: 100 }, { period: "2026-08", tokens: 0 }, { period: "2026-08", tokens: 0 }, { period: "2026-10", tokens: 300 }, { period: "2026-11", tokens: 50 }, { period: "2026-12", tokens: 20 }], current_period: "2026-12", current_month: 20, total_6m: 470 });
    }),
  );
  return asked;
}

describe("helpers", () => {
  it("budget states, token-usage days, six months once each", () => {
    expect(readBudgetState("throttled")).toBe("throttled");
    expect(readBudgetState("paused")).toBe("ok");
    expect(tokenUsageParams({ from: "2026-12-01", to: "2026-12-10" })).toEqual({ start: "2026-12-01T00:00:00", end: "2026-12-10T23:59:59" });
    expect(waMonths({ monthly: [{ period: "2026-08", tokens: 1 }, { period: "2026-08", tokens: 1 }, { period: "bad", tokens: 9 }], current_period: "", current_month: 0, total_6m: 0 }).map((m) => m.period)).toEqual(["2026-08"]);
  });

  it("budget alerts open the AI assistant page of a member organization only", () => {
    const path = `/w/${TEST_ORG_ID}/ai`;
    expect(notificationHref({ path, organization_id: TEST_ORG_ID }, "other", [TEST_ORG_ID])).toBe(`/w/${TEST_ORG_ID}/ai`);
    expect(notificationHref({ path }, TEST_ORG_ID, ["someone-else"])).toBeNull();
    expect(notificationHref({ path: `/w/${TEST_ORG_ID}/ai/../admin` }, TEST_ORG_ID, [TEST_ORG_ID])).toBeNull();
    expect(consoleNotificationHref({ path, organization_id: TEST_ORG_ID }, [TEST_ORG_ID], false)).toBe(`/w/${TEST_ORG_ID}/ai`);
    expect(consoleNotificationHref({ path, organization_id: TEST_ORG_ID }, [], false)).toBeNull();
  });
});

describe("AI assistant page", () => {
  it("an owner reads the budget, the period's cost and tokens, leads now and WhatsApp tokens", async () => {
    const asked = mocks();
    const { container } = renderWithProviders(<AiAssistantPage orgId={TEST_ORG_ID} />, { session: as("owner"), orgId: TEST_ORG_ID });
    expect(screen.getByRole("heading", { level: 1, name: "AI assistant" })).toBeInTheDocument();
    const meter = await screen.findByRole("meter", { name: "Share of the 24-hour token limit used" });
    expect(meter).toHaveAttribute("aria-valuenow", "84");
    expect(screen.getByText("Near the limit")).toBeInTheDocument();
    expect(screen.getByText(/From 95 % the assistant answers with a short standard message/)).toBeInTheDocument();
    expect(screen.getByText("42,000 of 50,000 tokens")).toBeInTheDocument();

    // Per conversation and per qualified lead: the tiles show the first currency, the table every currency.
    expect(await screen.findAllByText("USD 0.03")).toHaveLength(2);
    expect(screen.getAllByText("USD 0.12")).toHaveLength(2);
    expect(screen.getByText("2 replies have no price, so the costs are incomplete.")).toBeInTheDocument();
    const byCurrency = screen.getByRole("table", { name: "Cost by currency" });
    expect(within(byCurrency).getByText("PKR 15.50")).toBeInTheDocument();
    // Local days, like every other tab (UX-AUD-086): no "UTC" left on the page.
    expect(screen.queryByText(/UTC/)).not.toBeInTheDocument();
    // Turns per day add every currency (12 on the 9th); tokens come from the cost report.
    fireEvent.click(screen.getAllByRole("button", { name: "Show as table" })[0]);
    expect(await screen.findByRole("region", { name: "Replies per day" })).toHaveTextContent("12");
    expect(screen.getByText("90,000")).toBeInTheDocument();
    expect(screen.getByText("16.7 % (6)")).toBeInTheDocument();

    expect(await screen.findByText("Waiting for a person")).toBeInTheDocument();
    const lead = screen.getByRole("link", { name: "+92 300 ••• 4567" });
    expect(lead).toHaveAttribute("href", `/w/${TEST_ORG_ID}/leads/00000000-0000-4000-8000-000000000042`);
    expect(await screen.findByRole("heading", { name: "WhatsApp AI tokens by month" })).toBeInTheDocument();
    expect(screen.getByText("20 this month · 470 over six months")).toBeInTheDocument();

    const costs = asked.find((a) => a.path === "costs")!;
    expect(costs.q.start).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const usage = asked.find((a) => a.path === "usage")!;
    expect(usage.q.end).toMatch(/T23:59:59$/);
    expect(within(screen.getByRole("navigation", { name: "Analytics" })).getByRole("link", { name: "AI assistant" })).toHaveAttribute("aria-current", "page");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("viewers see the budget, the period's figures (backend s51, FBG-139) and leads, not messages", async () => {
    const asked = mocks({ viewer: true, budget: { used: 50000, limit: 50000, percent: 100, state: "hard_limit" } });
    renderWithProviders(<AiAssistantPage orgId={TEST_ORG_ID} />, { session: as("viewer"), orgId: TEST_ORG_ID });
    expect(await screen.findByText("Limit reached")).toBeInTheDocument();
    expect(screen.getByText(/Your team can still reply in the inbox/)).toBeInTheDocument();
    expect(await screen.findByText("Waiting for a person")).toBeInTheDocument();
    await waitFor(() => expect(asked.map((a) => a.path)).toContain("costs"));
    expect(screen.queryByText("Conversations, costs and tokens for a period are shown to the organization's owners and admins.")).toBeNull();
    expect(screen.queryByRole("heading", { name: "Latest messages" })).toBeNull();
    expect(screen.queryByRole("link", { name: /Knowledge/ })).toBeNull();
  });

  it("the organization's chats in the period (backend s51, FBG-141); hidden when the backend refuses them", async () => {
    const asked = mocks({ bot: true });
    renderWithProviders(<AiAssistantPage orgId={TEST_ORG_ID} />, { session: as("viewer"), orgId: TEST_ORG_ID });
    expect(await screen.findByText("Asked for a person")).toBeInTheDocument();
    expect(screen.getByText("70 from clients · 50 sent")).toBeInTheDocument();
    expect(screen.getByText("Counted from 10 December 2026")).toBeInTheDocument();
    const q = asked.find((a) => a.path === "bot")!.q;
    expect(Object.keys(q).sort()).toEqual(["from", "to"]);
  });

  it("an older backend refusing a viewer the period (403) says who sees it, not an error", async () => {
    mocks({ viewer: true, costStatus: 403 });
    renderWithProviders(<AiAssistantPage orgId={TEST_ORG_ID} />, { session: as("viewer"), orgId: TEST_ORG_ID });
    expect(await screen.findByText("Conversations, costs and tokens for a period are shown to the organization's owners and admins.")).toBeInTheDocument();
  });

  it("says when the platform has stopped the assistant (backend s51, FBG-140)", async () => {
    mocks({ budget: { used: 100, limit: 50000, percent: 0.2, state: "ok", stopped: { scope: "market", since: "2026-12-10T08:00:00Z" } } as never });
    renderWithProviders(<AiAssistantPage orgId={TEST_ORG_ID} />, { session: as("owner"), orgId: TEST_ORG_ID });
    expect(await screen.findByText("The platform has stopped the assistant in your market")).toBeInTheDocument();
    expect(screen.getByText(/Contact support to ask why/)).toBeInTheDocument();
  });

  it("a refused period is explained; other roles are told", async () => {
    mocks({ costStatus: 400 });
    renderWithProviders(<AiAssistantPage orgId={TEST_ORG_ID} />, { session: as("org_admin"), orgId: TEST_ORG_ID });
    expect(await screen.findByText("That period can't be shown. Choose another one.")).toBeInTheDocument();
  });

  it("people without AI usage access are told", () => {
    renderWithProviders(<AiAssistantPage orgId={TEST_ORG_ID} />, { session: as("sales_manager"), orgId: TEST_ORG_ID });
    expect(screen.getByRole("heading", { level: 1, name: "The AI assistant's figures aren't available to you" })).toBeInTheDocument();
  });
});
