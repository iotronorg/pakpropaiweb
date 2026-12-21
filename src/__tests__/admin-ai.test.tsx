/**
 * FE-ADMIN-005 AI console (SCR-ADM-020 overview, 021 traces, 026 costs, 027 kill switches): figures and
 * breakdowns that open the matching traces, trace filters kept in the address, one turn without message
 * text, real costs per day with gaps filled, and stopping/restarting the assistant after confirming.
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { AdminShell, AiCostsPage, AiKillSwitchesPage, AiOverviewPage, AiTraceDetailPage, AiTracesPage } from "@/features/admin";
import { costDays, formatCost, readDays, readTrace, readTraceFilters, traceFilterQuery, type AiTrace } from "@/features/admin/ai-api";
import type { AIOpsOverview } from "@/lib/api/generated/model/aIOpsOverview";
import type { AIOpsTrace } from "@/lib/api/generated/model/aIOpsTrace";
import type { AICostReport } from "@/lib/api/generated/model/aICostReport";
import type { PlatformRole } from "@/lib/session/types";
import { makeSession } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";

setupMswServer();
beforeAll(() => {
  Element.prototype.hasPointerCapture = jest.fn(() => false);
  Element.prototype.releasePointerCapture = jest.fn();
  Element.prototype.scrollIntoView = jest.fn();
});

let mockPath = "/admin/ai";
let mockSearch = new URLSearchParams();
const mockReplace = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn() }),
  usePathname: () => mockPath,
  useSearchParams: () => mockSearch,
}));
beforeEach(() => {
  mockReplace.mockReset();
  mockSearch = new URLSearchParams();
});

const staff = (role: PlatformRole) => makeSession({ account: "admin", platformRole: role });
const TID = "0b9f5e2a-1c3d-4e5f-8a7b-9c0d1e2f3a4b";
const ORG = "11111111-2222-4333-8444-555555555555";
const LISTING = "f16837f3-bc6c-475d-84a7-755b4c584067";

const trace = (over: Partial<AiTrace> = {}): AiTrace => ({
  id: TID, created_at: "2026-12-08T09:00:00Z", organization_id: ORG, organization_name: "Acme Realty", conversation_ref: "c0ffee12ab", interactive: true,
  route: "llm", intent: "search", prompt_name: "faq", prompt_version: 3, prompt_digest: "abc123def456", provider: "openai",
  model: "gpt-x-mini", llm_calls: 2, tokens_in: 1200, tokens_out: 300, cached_tokens: 100, pricing: "priced", cost: 0.001234,
  currency: "USD", latency_ms: 1450, tool_calls: [{ name: "search_listings", step: 1, status: "ok", side_effect: "read", ms: 220 }],
  guard_results: [], grounding_result: "passed", grounding_codes: [], citations: [LISTING], fallback_used: false, error: "", ...over,
});

const overview: AIOpsOverview = {
  from: "2026-12-02", to: "2026-12-08", turns: 200, model_turns: 150, tokens_in: 90000, tokens_out: 10000, fallback_turns: 4,
  failed_turns: 10, unpriced_turns: 3, by_route: { llm: 150, direct: 40, stopped: 10 }, by_model: { "gpt-x-mini": 150, "": 50 },
  by_prompt: { faq: 120, "": 80 }, grounding: { passed: 140, fallback: 10, "": 50 }, errors: { "": 190, provider_timeout: 10 },
  latency_ms: { p50: 850, p95: 2400, max: 9000 }, cost: [{ currency: "USD", total: 1.25 }],
  active_kill_switches: [{ id: "k1", scope: "market", market_id: "AE", organization_id: null, organization_name: null, reason: "Model misbehaving", created_at: "2026-12-08T08:00:00Z" }],
};

const report = (over: Partial<AICostReport> = {}): AICostReport => ({
  start: "2026-12-06", end: "2026-12-08", timezone: "UTC", turns: 30, model_turns: 25, conversations: 10, qualified_leads: 2, tokens_in: 5000,
  tokens_out: 1000, cached_tokens: 200, unpriced_turns: 0, fallback_turns: 1, guard_blocked_turns: 2, grounding_blocked_turns: 1,
  failed_turns: 3, costs: [{ currency: "USD", total: "0.50000000", per_conversation: "0.05000000", per_qualified_lead: "0.25000000" }],
  by_day: [
    { date: "2026-12-06", currency: "USD", turns: 20, cost: "0.40000000" },
    { date: "2026-12-08", currency: "USD", turns: 10, cost: "0.10000000" },
  ],
  ...over,
});

describe("helpers", () => {
  it("reads the trace's free-form lists field by field", () => {
    const t = readTrace({ ...trace(), tool_calls: [{ name: "search", step: 1, ms: "fast" }, "junk"], guard_results: [{ stage: "input", reason: "pii" }, null], citations: ["L1", 7, { id: 1 }] } as unknown as AIOpsTrace);
    expect(t.tool_calls).toEqual([
      { name: "search", step: 1, status: undefined, reason: undefined, side_effect: undefined, ms: undefined, pending_action: undefined },
    ]);
    expect(t.guard_results).toEqual([{ stage: "input", reason: "pii" }]);
    expect(t.citations).toEqual(["L1", 7]);
  });

  it("trace filters: only known routes and periods; defaults stay out of the address", () => {
    const f = readTraceFilters(new URLSearchParams("days=30&route=llm&grounding=nope&model=gpt&fallback=true&page=3"));
    expect(f).toMatchObject({ days: 30, route: "llm", grounding: "", model: "gpt", fallback: true, page: 3 });
    expect(readTraceFilters(new URLSearchParams("days=5&route=x")).days).toBe(7);
    expect(traceFilterQuery({ ...f, page: 1 })).toBe("?days=30&route=llm&model=gpt&fallback=true");
    expect(traceFilterQuery({ days: 7 })).toBe("");
    expect(readDays("365", [7, 30, 90, 365], 30)).toBe(365);
    expect(readDays("12", [7, 30, 90, 365], 30)).toBe(30);
  });

  it("costs keep fractions of a cent; every day of the range is listed", () => {
    expect(formatCost("0.00123400", "USD", "en")).toBe("USD 0.00123");
    expect(formatCost(12.5, "USD", "en")).toBe("USD 12.50");
    expect(formatCost(null, "USD", "en")).toBe("—");
    expect(costDays(report(), "USD")).toEqual([
      { date: "2026-12-06", turns: 20, cost: 0.4 },
      { date: "2026-12-07", turns: 0, cost: null },
      { date: "2026-12-08", turns: 10, cost: 0.1 },
    ]);
  });
});

describe("overview", () => {
  it("AI admins see figures, the stops in force and breakdowns that open the matching traces", async () => {
    const asked: URLSearchParams[] = [];
    server.use(http.get(apiUrl("/ai/ops/overview/"), ({ request }) => (asked.push(new URL(request.url).searchParams), HttpResponse.json(overview))));
    const { container } = renderWithProviders(<AiOverviewPage />, { session: staff("ai_admin") });
    expect(await screen.findByText("200")).toBeInTheDocument();
    expect(asked[0].get("from")).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(screen.getByText("150 used a model")).toBeInTheDocument();
    expect(screen.getByText(/5% of turns/)).toBeInTheDocument(); // failed 10 of 200
    expect(screen.getByRole("link", { name: "See them: Failed turns" })).toHaveAttribute("href", "/admin/ai/traces?failed=true");
    expect(screen.getByRole("link", { name: "See them: Fallback turns" })).toHaveAttribute("href", "/admin/ai/traces?fallback=true");
    expect(screen.getByText("850 ms")).toBeInTheDocument();
    expect(screen.getByText("95th percentile 2.4 s · slowest 9 s")).toBeInTheDocument();
    expect(screen.getByText("USD 1.25")).toBeInTheDocument();
    expect(screen.getByText("3 turns have no price, so the cost is incomplete")).toBeInTheDocument();

    const stop = screen.getByRole("alert");
    expect(stop).toHaveTextContent("The assistant is stopped in 1 place");
    expect(stop).toHaveTextContent("Market AE — Model misbehaving");
    expect(within(stop).getByRole("link", { name: "Manage kill switches" })).toHaveAttribute("href", "/admin/ai/kill-switches");

    expect(screen.getByRole("link", { name: /Kill switch\s*10 · 5%/ })).toHaveAttribute("href", "/admin/ai/traces?route=stopped");
    expect(screen.getByRole("link", { name: /provider_timeout/ })).toHaveAttribute("href", "/admin/ai/traces?error=provider_timeout");
    // Turns without a model or prompt are counted but can't be filtered on.
    expect(screen.getByText("No model")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /No model/ })).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("a longer period is kept in the address", async () => {
    server.use(http.get(apiUrl("/ai/ops/overview/"), () => HttpResponse.json({ ...overview, active_kill_switches: [] })));
    renderWithProviders(<AiOverviewPage />, { session: staff("super_admin") });
    await screen.findByText("200");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("combobox", { name: "Period" }));
    fireEvent.click(await screen.findByRole("option", { name: "Last 30 days" }));
    expect(mockReplace).toHaveBeenCalledWith("/admin/ai?days=30");
  });
});

describe("traces", () => {
  beforeEach(() => (mockPath = "/admin/ai/traces"));

  it("lists turns with their checks and pages through them", async () => {
    mockSearch = new URLSearchParams("route=llm&page=2");
    const asked: URLSearchParams[] = [];
    server.use(
      http.get(apiUrl("/ai/ops/traces/"), ({ request }) => {
        asked.push(new URL(request.url).searchParams);
        return HttpResponse.json({ from: "x", to: "y", count: 120, results: [trace(), trace({ id: "t2", route: "direct", model: "", pricing: "no_calls", error: "provider_timeout", fallback_used: true })] });
      }),
    );
    const { container } = renderWithProviders(<AiTracesPage />, { session: staff("ai_admin") });
    expect(await screen.findByText("120 turns")).toBeInTheDocument();
    expect(asked[0].get("route")).toBe("llm");
    expect(asked[0].get("limit")).toBe("50");
    expect(asked[0].get("offset")).toBe("50");
    expect(screen.getAllByText("gpt-x-mini").length).toBeGreaterThan(0);
    expect(screen.getAllByText("USD 0.00123").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Failed").length).toBeGreaterThan(0);
    expect(screen.getAllByRole("link").some((a) => a.getAttribute("href") === `/admin/ai/traces/${TID}?route=llm&page=2`)).toBe(true);
    expect(screen.getByText("Page 2 of 3")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(mockReplace).toHaveBeenLastCalledWith("/admin/ai/traces?route=llm&page=3");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("text filters apply together and start again at page 1", async () => {
    mockSearch = new URLSearchParams("page=4");
    server.use(http.get(apiUrl("/ai/ops/traces/"), () => HttpResponse.json({ from: "x", to: "y", count: 0, results: [] })));
    renderWithProviders(<AiTracesPage />, { session: staff("ai_admin") });
    expect(await screen.findByText("No turns match")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Model"), { target: { value: " gpt-x " } });
    fireEvent.change(screen.getByLabelText("Error code"), { target: { value: "provider_timeout" } });
    fireEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(mockReplace).toHaveBeenLastCalledWith("/admin/ai/traces?model=gpt-x&error=provider_timeout");
    fireEvent.click(screen.getByRole("checkbox", { name: "Fallback turns only" }));
    expect(mockReplace).toHaveBeenLastCalledWith("/admin/ai/traces?fallback=true");
  });
});

describe("trace detail", () => {
  it("shows the turn without message text; listings open only for roles that may", async () => {
    server.use(http.get(apiUrl(`/ai/ops/traces/${TID}/`), () => HttpResponse.json(trace({ guard_results: [{ stage: "input", reason: "prompt_injection" }] }))));
    const { container } = renderWithProviders(<AiTraceDetailPage id={TID} />, { session: staff("ai_admin") });
    expect(await screen.findByRole("heading", { name: "AI turn" })).toBeInTheDocument();
    expect(screen.getByText(/No message text is stored/)).toBeInTheDocument();
    expect(screen.getByText("faq v3 · abc123def456")).toBeInTheDocument();
    expect(screen.getByText("1,200 in · 300 out · 100 cached")).toBeInTheDocument();
    expect(screen.getByText("input: prompt_injection")).toBeInTheDocument();
    expect(within(screen.getByRole("table", { name: "Tool calls" })).getByText("search_listings")).toBeInTheDocument();
    // AI admins don't manage listings or read organizations: identifiers only.
    expect(screen.getByText(LISTING).closest("a")).toBeNull();
    expect(screen.getByText("Acme Realty").closest("a")).toBeNull();
    expect(screen.getByRole("link", { name: "This organization's turns" })).toHaveAttribute("href", `/admin/ai/traces?days=30&organization=${ORG}`);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("Back returns to the same filtered list (UX-AUD-074)", async () => {
    mockSearch = new URLSearchParams("failed=true&days=30&page=2");
    server.use(http.get(apiUrl(`/ai/ops/traces/${TID}/`), () => HttpResponse.json(trace())));
    renderWithProviders(<AiTraceDetailPage id={TID} />, { session: staff("ai_admin") });
    expect(await screen.findByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to traces" })).toHaveAttribute("href", "/admin/ai/traces?days=30&failed=true&page=2");
  });

  it("super admins open the cited listing and the organization; an unknown turn says so", async () => {
    server.use(http.get(apiUrl(`/ai/ops/traces/${TID}/`), () => HttpResponse.json(trace())));
    const { unmount } = renderWithProviders(<AiTraceDetailPage id={TID} />, { session: staff("super_admin") });
    expect(await screen.findByRole("link", { name: LISTING })).toHaveAttribute("href", `/admin/properties/${LISTING}`);
    expect(screen.getByRole("link", { name: "Acme Realty" })).toHaveAttribute("href", `/admin/organizations/${ORG}`);
    unmount();
    server.use(http.get(apiUrl(`/ai/ops/traces/${TID}/`), () => apiError(404, "not_found", "Trace not found.")));
    renderWithProviders(<AiTraceDetailPage id={TID} />, { session: staff("super_admin") });
    expect(await screen.findByRole("link", { name: "Back to traces" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /try again/i })).not.toBeInTheDocument();
  });
});

describe("costs", () => {
  beforeEach(() => (mockPath = "/admin/ai/costs"));

  it("billing admins see real costs, per conversation and lead, and every day", async () => {
    const asked: URLSearchParams[] = [];
    server.use(http.get(apiUrl("/ai/costs/"), ({ request }) => (asked.push(new URL(request.url).searchParams), HttpResponse.json(report()))));
    const { container } = renderWithProviders(<AiCostsPage />, { session: staff("billing_admin") });
    expect(await screen.findByText("USD 0.50")).toBeInTheDocument();
    expect(asked[0].get("start")).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(asked[0].get("org")).toBeNull();
    expect(screen.getByText("USD 0.05")).toBeInTheDocument();
    expect(screen.getByText("USD 0.25")).toBeInTheDocument();
    expect(screen.getByText("10 conversations")).toBeInTheDocument();
    const table = screen.getByRole("table", { name: "Cost per day (USD)" });
    expect(within(table).getAllByRole("row")).toHaveLength(4); // header + 3 days, the empty one included
    expect(within(table).getAllByRole("rowheader")[0]).toHaveTextContent("8 Dec 2026");
    // Billing admins don't see the ops overview link.
    expect(screen.queryByRole("link", { name: "See the AI overview" })).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("one organization, and a warning when some turns had no price", async () => {
    mockSearch = new URLSearchParams(`org=${ORG}&days=7`);
    const asked: URLSearchParams[] = [];
    server.use(
      http.get(apiUrl("/ai/costs/"), ({ request }) => (asked.push(new URL(request.url).searchParams), HttpResponse.json(report({ unpriced_turns: 4, timezone: "Asia/Karachi" })))),
      http.get(apiUrl("/ai/ops/organizations/"), ({ request }) =>
        HttpResponse.json(new URL(request.url).searchParams.get("id") === ORG ? [{ id: ORG, name: "Crescent Homes" }] : []),
      ),
    );
    renderWithProviders(<AiCostsPage />, { session: staff("ai_admin") });
    expect(await screen.findByText("4 turns have no price")).toBeInTheDocument();
    expect(asked[0].get("org")).toBe(ORG);
    // One organization's report is in its local days (UX-AUD-086).
    expect(screen.getByText(/\(Pakistan Standard Time\)$/)).toBeInTheDocument();
    // AI admins pick organizations by name (UX-AUD-076); the one in the address is shown by its name.
    await waitFor(() => expect(screen.getByRole("combobox", { name: "Organization" })).toHaveTextContent("Crescent Homes"));
  });
});

describe("kill switches", () => {
  beforeEach(() => (mockPath = "/admin/ai/kill-switches"));
  const stops = (results: unknown[]) => ({ count: results.length, next: null, previous: null, results });
  const inForce = { id: "k1", scope: "market", market: "AE", organization: null, reason: "Model misbehaving", created_by: "u1", created_at: "2026-12-08T08:00:00Z", released_by: null, released_at: null };

  function backend(onPost?: (body: unknown) => Response, onRelease?: () => Response) {
    const posted: unknown[] = [];
    server.use(
      http.get(apiUrl("/ai/kill-switches/"), () => HttpResponse.json(stops([inForce]))),
      http.get(apiUrl("/markets/"), () => HttpResponse.json({ count: 2, results: [{ code: "PK", name: "Pakistan" }, { code: "AE", name: "United Arab Emirates" }] })),
      http.post(apiUrl("/ai/kill-switches/"), async ({ request }) => {
        const body = await request.json();
        posted.push(body);
        return onPost ? onPost(body) : HttpResponse.json({ ...inForce, id: "k2", scope: "platform", market: null }, { status: 201 });
      }),
      http.post(apiUrl("/ai/kill-switches/k1/release/"), () => (onRelease ? onRelease() : HttpResponse.json({ ...inForce, released_at: "2026-12-08T10:00:00Z" }))),
    );
    return posted;
  }

  it("a stop needs a reason and is confirmed before it is sent", async () => {
    const posted = backend();
    const { container } = renderWithProviders(<AiKillSwitchesPage />, { session: staff("ops_admin") });
    expect((await screen.findAllByText("Model misbehaving")).length).toBeGreaterThan(0);
    expect(screen.getAllByText("Market AE").length).toBeGreaterThan(0);
    expect(await axe(container)).toHaveNoViolations();

    fireEvent.click(screen.getByRole("button", { name: "Stop the assistant" }));
    expect(await screen.findByText("Give a reason.")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/^Reason/), { target: { value: "Provider outage" } });
    fireEvent.click(screen.getByRole("button", { name: "Stop the assistant" }));
    const dialog = await screen.findByRole("dialog", { name: "Stop the assistant: Everywhere?" });
    expect(posted).toHaveLength(0);
    fireEvent.click(within(dialog).getByRole("button", { name: "Stop the assistant" }));
    expect(await screen.findByText("Stopped: Everywhere.")).toBeInTheDocument();
    expect(posted).toEqual([{ scope: "platform", reason: "Provider outage" }]);
  });

  it("a market stop names the market; one already in force is said in words", async () => {
    const posted = backend(() => apiError(409, "kill_switch_conflict", "The assistant is already stopped there."));
    renderWithProviders(<AiKillSwitchesPage />, { session: staff("ai_admin") });
    await screen.findAllByText("Model misbehaving");
    fireEvent.click(screen.getByRole("radio", { name: /One market/ }));
    fireEvent.change(screen.getByLabelText(/^Reason/), { target: { value: "Bad answers" } });
    fireEvent.click(screen.getByRole("button", { name: "Stop the assistant" }));
    expect(await screen.findByText("Choose a market.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("combobox", { name: /^Market/ }));
    fireEvent.click(await screen.findByRole("option", { name: "United Arab Emirates (AE)" }));
    fireEvent.click(screen.getByRole("button", { name: "Stop the assistant" }));
    const dialog = await screen.findByRole("dialog", { name: "Stop the assistant: Market United Arab Emirates?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Stop the assistant" }));
    expect(await screen.findByText("The assistant was already stopped there: Market United Arab Emirates.")).toBeInTheDocument();
    expect(posted).toEqual([{ scope: "market", market: "AE", reason: "Bad answers" }]);
  });

  it("an organization stop asks for an organization; AI admins find it by name (UX-AUD-076)", async () => {
    const posted = backend();
    const searched: string[] = [];
    server.use(
      http.get(apiUrl("/ai/ops/organizations/"), ({ request }) => {
        searched.push(new URL(request.url).searchParams.get("q") ?? "");
        return HttpResponse.json([{ id: ORG, name: "Crescent Homes" }]);
      }),
    );
    renderWithProviders(<AiKillSwitchesPage />, { session: staff("ai_admin") });
    await screen.findAllByText("Model misbehaving");
    fireEvent.click(screen.getByRole("radio", { name: /One organization/ }));
    fireEvent.change(screen.getByLabelText(/^Reason/), { target: { value: "Abuse" } });
    fireEvent.click(screen.getByRole("button", { name: "Stop the assistant" }));
    expect(await screen.findByText("Choose an organization.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("combobox", { name: /^Organization/ }));
    const box = await screen.findByPlaceholderText("Type 2 or more letters of the name");
    fireEvent.change(box, { target: { value: "c" } });
    expect(searched).toEqual([]); // one letter: no request
    fireEvent.change(box, { target: { value: "cres" } });
    fireEvent.click(await screen.findByRole("option", { name: /Crescent Homes/ }));
    expect(searched).toContain("cres");
    expect(screen.getByRole("combobox", { name: /^Organization/ })).toHaveTextContent("Crescent Homes");
    fireEvent.click(screen.getByRole("button", { name: "Stop the assistant" }));
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Stop the assistant" }));
    await waitFor(() => expect(posted).toEqual([{ scope: "organization", organization: ORG, reason: "Abuse" }]));
  });

  it("restarting is confirmed; a stop released elsewhere is not an error", async () => {
    backend(undefined, () => apiError(409, "kill_switch_conflict", "This stop was already released."));
    renderWithProviders(<AiKillSwitchesPage />, { session: staff("super_admin") });
    fireEvent.click((await screen.findAllByRole("button", { name: "Restart the assistant: Market AE" }))[0]);
    const dialog = await screen.findByRole("dialog", { name: "Restart the assistant: Market AE?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Restart" }));
    expect(await screen.findByText("That stop was already released.")).toBeInTheDocument();
  });
});

describe("console sections", () => {
  const items = (role: PlatformRole) => {
    const { unmount } = renderWithProviders(<AdminShell>content</AdminShell>, { session: staff(role) });
    const names = ["AI overview", "AI traces", "AI costs", "Kill switches"].filter((n) => screen.queryAllByRole("link", { name: n }).length > 0);
    unmount();
    return names;
  };

  it("each platform role sees only its AI pages", () => {
    mockPath = "/admin";
    expect(items("ai_admin")).toEqual(["AI overview", "AI traces", "AI costs", "Kill switches"]);
    expect(items("ops_admin")).toEqual(["AI costs", "Kill switches"]);
    expect(items("billing_admin")).toEqual(["AI costs"]);
    expect(items("compliance_admin")).toEqual([]);
  });
});
