/**
 * FE-CRM-001: Leads list (SCR-ORG-010) — URL state, API params, staff vs
 * agent scope, the rendered screen against backend shapes, and assigning
 * (one lead, or the selected rows via `leads/bulk-assign/` — FE-CRM-008).
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import {
  LeadsPage,
  activeLeadFilters,
  invalidDateRange,
  leadApiParams,
  leadQueryToSearch,
  nextDay,
  parseLeadQuery,
  type LeadRow,
} from "@/features/leads";
import { ToastProvider } from "@/components/ui/Toast";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, page, server, setupMswServer } from "@/test/server";
import { TEST_ORG_ID, makeSession, type SessionOptions } from "@/test/fixtures";

let mockSearch = "";
const mockReplace = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn() }),
  usePathname: () => "/w/org/leads",
  useSearchParams: () => new URLSearchParams(mockSearch),
}));

setupMswServer();
beforeAll(() => {
  Element.prototype.scrollIntoView = jest.fn();
  Element.prototype.hasPointerCapture = jest.fn(() => false);
  Element.prototype.releasePointerCapture = jest.fn();
});
beforeEach(() => {
  mockSearch = "";
  mockReplace.mockReset();
});

const STAGE = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
const q = (s: string) => parseLeadQuery(new URLSearchParams(s));

describe("lead query ↔ URL ↔ API", () => {
  it("defaults: all leads, highest score first, page 1", () => {
    const query = q("");
    expect(query).toMatchObject({ view: "all", sort: { field: "score", desc: true }, page: 1 });
    expect(leadQueryToSearch(query)).toBe("");
    expect(leadApiParams(query, { orgWide: true })).toEqual({ ordering: "-score" });
  });

  it("round-trips every filter and maps them to backend names", () => {
    const s = `view=unassigned&q=ali&stage=${STAGE}&status=warm&intent=buy&source=whatsapp&agent=7&score_min=40&from=2026-11-01&to=2026-11-30&sort=-last_activity_at&page=2`;
    const query = q(s);
    expect(leadQueryToSearch(query)).toBe(s);
    expect(leadApiParams(query, { orgWide: true })).toEqual({
      ordering: "-last_activity_at", page: "2", q: "ali", stage: STAGE, status: "warm", intent: "buy", source: "whatsapp",
      score_min: "40", created_after: "2026-11-01", created_before: "2026-12-01", assigned_agent: "none",
    });
    expect(activeLeadFilters(query)).toBe(9);
  });

  it("drops malformed values instead of sending them (the backend answers 400)", () => {
    const query = q("view=x&stage=nope&status=hot&agent=-1&score_min=500&from=2026-02-30&sort=price&page=0");
    expect(query).toMatchObject({ view: "all", stage: null, status: null, agent: null, scoreMin: null, createdFrom: null, page: 1 });
    expect(query.sort).toEqual({ field: "score", desc: true });
  });

  it("agents: no agent or unassigned filter (the server already limits them to their own leads)", () => {
    expect(leadApiParams(q("view=unassigned&agent=me"), { orgWide: false })).toEqual({ ordering: "-score" });
    expect(leadApiParams(q("view=needs_reply"), { orgWide: false })).toEqual({ ordering: "-score", needs_reply: "true" });
    expect(leadApiParams(q("agent=me"), { orgWide: true }).assigned_agent).toBe("me");
  });

  it("date helpers", () => {
    expect(nextDay("2026-12-31")).toBe("2027-01-01");
    expect(invalidDateRange(q("from=2026-11-30&to=2026-11-01"))).toBe(true);
    expect(invalidDateRange(q("from=2026-11-01&to=2026-11-01"))).toBe(false);
  });
});

const ROWS: Partial<LeadRow>[] = [
  {
    id: "l1", name: "Ali Khan", phone: "+923001112222", contact_withheld: false, intent: "buy", intent_score: 82,
    stage: { id: STAGE, key: "new", name: "New", kind: "open" }, status: "warm", source: "whatsapp",
    assigned_agent_id: 7, assigned_agent_name: "Sara Agent", created_at: "2026-11-30T10:00:00Z",
    last_activity_at: "2026-12-01T09:00:00Z", last_message_preview: "Is it still available?", needs_reply: true,
  },
  {
    id: "l2", name: null, phone: null, contact_withheld: true, intent: "rent", intent_score: null, stage: null,
    status: "new", source: "web", assigned_agent_id: null, assigned_agent_name: null, created_at: "2026-11-29T10:00:00Z",
    last_activity_at: null, last_message_preview: null, needs_reply: false,
  },
];

function mockBackend(rows = ROWS, extra: { count?: number } = {}) {
  const seen: URLSearchParams[] = [];
  server.use(
    http.get(apiUrl("/leads/"), ({ request }) => {
      seen.push(new URL(request.url).searchParams);
      return HttpResponse.json(page(rows, extra));
    }),
    http.get(apiUrl("/leads/pipeline/stages/"), () =>
      HttpResponse.json({ organization: TEST_ORG_ID, results: [{ id: STAGE, key: "new", name: "New", kind: "open", position: 0, archived: false, count: 1 }] }),
    ),
    http.get(apiUrl("/leads/tasks/assignees/"), () => HttpResponse.json([{ id: 7, name: "Sara Agent" }, { id: 9, name: "Omar Agent" }])),
  );
  return seen;
}

function renderPage(opts: SessionOptions = { account: "developer", role: "owner" }) {
  return renderWithProviders(
    <ToastProvider>
      <LeadsPage orgId={TEST_ORG_ID} />
    </ToastProvider>,
    { session: makeSession(opts), orgId: TEST_ORG_ID },
  );
}

describe("LeadsPage", () => {
  it("staff: rows with phone or 'not shared', needs-reply, stage, agent, assign; no axe violations", async () => {
    const seen = mockBackend();
    const { container } = renderPage();
    const table = await screen.findByRole("table", { name: "Leads" });
    await within(table).findByText("Ali Khan");
    const rows = within(table).getAllByRole("row").slice(1);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent("+923001112222");
    expect(rows[0]).toHaveTextContent("Needs reply");
    expect(rows[0]).toHaveTextContent("Sara Agent");
    expect(rows[0]).toHaveTextContent("Is it still available?");
    // Source and Created start hidden (Columns menu) so the row fits beside the sidebar.
    expect(within(table).queryByRole("columnheader", { name: /Source/ })).not.toBeInTheDocument();
    expect(within(rows[0]).getByRole("link", { name: "Ali Khan" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/leads/l1`);
    expect(rows[1]).toHaveTextContent("Unnamed lead");
    expect(rows[1]).toHaveTextContent("Phone not shared");
    expect(rows[1]).toHaveTextContent("Not assigned");
    expect(within(rows[1]).getByRole("button", { name: "Assign an agent to Unnamed lead" })).toBeInTheDocument();
    expect(screen.getByText("Every lead in your organization.")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Unassigned" })).toBeInTheDocument();
    expect(seen[0]!.get("ordering")).toBe("-score");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("agent: own leads, no agent column, no Unassigned view, no assign", async () => {
    mockBackend([ROWS[0]!]);
    renderPage({ account: "agent", role: "agent", agentProfile: true });
    const table = await screen.findByRole("table", { name: "Leads" });
    await within(table).findByText("Ali Khan");
    expect(screen.getByText("The leads assigned to you.")).toBeInTheDocument();
    expect(within(table).queryByRole("columnheader", { name: /Agent/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "Unassigned" })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Assign an agent/ })).not.toBeInTheDocument();
  });

  it("a role without lead access (viewer) gets an explanation and no request", async () => {
    const seen = mockBackend();
    renderPage({ account: "client", role: "viewer" });
    expect(screen.getByText("You can't see leads")).toBeInTheDocument();
    await new Promise((r) => setTimeout(r, 20));
    expect(seen).toHaveLength(0);
  });

  it("view, sort, status and paging go to the URL (page resets)", async () => {
    mockSearch = "page=2";
    mockBackend(ROWS, { count: 60 });
    renderPage();
    await screen.findAllByText("Ali Khan");

    fireEvent.mouseDown(screen.getByRole("tab", { name: "Needs reply" }));
    expect(mockReplace).toHaveBeenLastCalledWith("/w/org/leads?view=needs_reply", { scroll: false });

    fireEvent.click(within(screen.getByRole("columnheader", { name: /Last activity/ })).getByRole("button"));
    expect(mockReplace.mock.calls.at(-1)![0]).toMatch(/sort=-?last_activity_at/);

    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(mockReplace).toHaveBeenLastCalledWith("/w/org/leads?page=3", { scroll: false });
    expect(screen.getByText("21–40 of 60")).toBeInTheDocument();
  });

  it("search is sent after typing pauses", async () => {
    mockBackend();
    renderPage();
    await screen.findByRole("table", { name: "Leads" });
    fireEvent.change(screen.getByRole("searchbox", { name: "Search leads" }), { target: { value: "ali" } });
    expect(mockReplace).not.toHaveBeenCalled();
    await waitFor(() => expect(mockReplace).toHaveBeenLastCalledWith("/w/org/leads?q=ali", { scroll: false }));
  });

  it("more filters: validates score and dates, then applies", async () => {
    mockBackend();
    renderPage();
    await screen.findByRole("table", { name: "Leads" });
    fireEvent.click(screen.getByRole("button", { name: "More filters" }));
    const panel = await screen.findByRole("dialog", { name: "More filters" });
    fireEvent.change(within(panel).getByLabelText("Minimum score (1–100)"), { target: { value: "150" } });
    expect(within(panel).getByText("Enter a whole number from 1 to 100.")).toBeInTheDocument();
    fireEvent.change(within(panel).getByLabelText("Minimum score (1–100)"), { target: { value: "40" } });
    fireEvent.change(within(panel).getByLabelText("Created from"), { target: { value: "2026-11-30" } });
    fireEvent.change(within(panel).getByLabelText("Created to"), { target: { value: "2026-11-01" } });
    expect(within(panel).getByRole("button", { name: "Apply" })).toBeDisabled();
    fireEvent.change(within(panel).getByLabelText("Created to"), { target: { value: "2026-12-01" } });
    fireEvent.click(within(panel).getByRole("button", { name: "Apply" }));
    expect(mockReplace).toHaveBeenLastCalledWith("/w/org/leads?score_min=40&from=2026-11-30&to=2026-12-01", { scroll: false });
  });

  it("empty: per-view message, or clear-filters when filtered", async () => {
    mockBackend([]);
    mockSearch = "view=unassigned";
    const first = renderPage();
    expect(await screen.findByText("Every lead has an agent")).toBeInTheDocument();
    first.unmount();

    mockSearch = "status=cold";
    renderPage();
    expect(await screen.findByText("No leads match these filters")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Clear filters" })[0]!);
    expect(mockReplace).toHaveBeenLastCalledWith("/w/org/leads", { scroll: false });
  });

  it("server error shows a retry", async () => {
    server.use(
      http.get(apiUrl("/leads/"), () => apiError(503, "service_unavailable", "Down")),
      http.get(apiUrl("/leads/pipeline/stages/"), () => HttpResponse.json({ results: [] })),
      http.get(apiUrl("/leads/tasks/assignees/"), () => HttpResponse.json([])),
    );
    renderPage();
    expect(await screen.findByRole("button", { name: /try again|retry/i })).toBeInTheDocument();
  });

  it("assign from a row: picks a suggested agent and refreshes the list", async () => {
    const seen = mockBackend();
    let body: unknown = null;
    server.use(
      http.get(apiUrl("/leads/l2/suggest-agents/"), () => HttpResponse.json([{ id: 9, name: "Omar Agent", assignment: { open_leads: 2 } }])),
      http.post(apiUrl("/leads/l2/assign/"), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ ...ROWS[1], assigned_agent_id: 9, assigned_agent_name: "Omar Agent" });
      }),
    );
    renderPage();
    const table = await screen.findByRole("table", { name: "Leads" });
    await within(table).findByText("Ali Khan");
    fireEvent.click(within(table).getByRole("button", { name: "Assign an agent to Unnamed lead" }));
    const dialog = await screen.findByRole("dialog", { name: "Assign an agent" });
    fireEvent.click(await within(dialog).findByRole("button", { name: "Assign" }));
    await waitFor(() => expect(body).toEqual({ agent_id: 9 }));
    expect(await screen.findByText("Assigned to Omar Agent")).toBeInTheDocument();
    await waitFor(() => expect(seen.length).toBeGreaterThan(1));
  });

  it("bulk assign: select rows, pick an agent (already-assigned noted), posts the ids, clears and refreshes", async () => {
    const seen = mockBackend();
    let body: unknown = null;
    server.use(
      http.post(apiUrl("/leads/bulk-assign/"), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ assigned: 1, agent_id: 7 });
      }),
    );
    const { container } = renderPage();
    const table = await screen.findByRole("table", { name: "Leads" });
    await within(table).findByText("Ali Khan");
    fireEvent.click(within(table).getByRole("checkbox", { name: "Select all leads on this page" }));
    expect(await screen.findByText("2 leads selected")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    fireEvent.click(screen.getByRole("button", { name: "Assign to agent" }));
    const dialog = await screen.findByRole("dialog", { name: "Assign 2 leads" });
    const submit = within(dialog).getByRole("button", { name: "Assign" });
    expect(submit).toBeDisabled();
    fireEvent.click(await within(dialog).findByRole("combobox", { name: "Agent" }));
    fireEvent.click(await screen.findByRole("option", { name: "Sara Agent" }));
    expect(await within(dialog).findByText("1 of these is already with this agent and stays as it is.")).toBeInTheDocument();
    fireEvent.click(submit);
    await waitFor(() => expect(body).toEqual({ lead_ids: ["l1", "l2"], agent_id: 7 }));
    expect(await screen.findByText("1 lead given to Sara Agent")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText("2 leads selected")).not.toBeInTheDocument());
    await waitFor(() => expect(seen.length).toBeGreaterThan(1));
  });

  it("bulk assign: a refusal stays in the dialog; agents can't select rows", async () => {
    mockBackend();
    server.use(http.post(apiUrl("/leads/bulk-assign/"), () => apiError(429, "throttled", "Too many bulk operations. Try again later.")));
    const view = renderPage();
    const table = await screen.findByRole("table", { name: "Leads" });
    await within(table).findByText("Ali Khan");
    fireEvent.click(within(table).getByRole("checkbox", { name: "Select: Ali Khan" }));
    fireEvent.click(await screen.findByRole("button", { name: "Assign to agent" }));
    const dialog = await screen.findByRole("dialog", { name: "Assign 1 lead" });
    fireEvent.click(await within(dialog).findByRole("combobox", { name: "Agent" }));
    fireEvent.click(await screen.findByRole("option", { name: "Omar Agent" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Assign" }));
    expect(await within(dialog).findByText("Too many bulk operations. Try again later.")).toBeInTheDocument();
    view.unmount();

    mockBackend([ROWS[0]!]);
    renderPage({ account: "agent", role: "agent", agentProfile: true });
    const own = await screen.findByRole("table", { name: "Leads" });
    await within(own).findByText("Ali Khan");
    expect(within(own).queryByRole("checkbox")).not.toBeInTheDocument();
  });
});
