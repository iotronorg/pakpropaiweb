/**
 * FE-CRM-002 lead detail (SCR-ORG-011) against backend shapes
 * (pakpropai@0dc22d9, LeadViewSet + pipeline/stages, activities, score-history,
 * suggest-agents/assign, summarize).
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ToastProvider } from "@/components/ui/Toast";
import { LeadDetailPage, type Lead } from "@/features/leads";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, page, server, setupMswServer } from "@/test/server";
import { TEST_ORG_ID, makeSession } from "@/test/fixtures";

let mockSearch = "";
const mockReplace = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn() }),
  usePathname: () => "/w/org/leads/L1",
  useSearchParams: () => new URLSearchParams(mockSearch),
}));

setupMswServer();
beforeAll(() => {
  Element.prototype.hasPointerCapture = jest.fn(() => false);
  Element.prototype.releasePointerCapture = jest.fn();
  Element.prototype.scrollIntoView = jest.fn();
});
beforeEach(() => {
  mockSearch = "";
  mockReplace.mockReset();
});

const ZONE = "Asia/Karachi";
const STAGES = [
  { id: "s2", key: "contacted", name: "Contacted", kind: "open", position: 2, archived: false, count: 1 },
  { id: "s1", key: "new", name: "New", kind: "open", position: 1, archived: false, count: 3 },
  { id: "s9", key: "old", name: "Old", kind: "open", position: 3, archived: true, count: 0 },
];
const LEAD: Lead = {
  id: "L1", phone: "+923001234567", name: "Ali Khan", intent: "buy", intent_score: 72,
  location_interest: "DHA Lahore", budget_min: "20000000", budget_max: "35000000", budget_currency: "PKR",
  status: "warm", stage: { id: "s1", key: "new", name: "New", kind: "open" }, stage_changed_at: null,
  priority: "normal", routing_state: "agent_assigned", notes: "Prefers corner plots.", source: "whatsapp",
  score_factors: { intent: 25, budget: 20, location: 15, engagement: 9, recency: 3, total: 72 },
  organization: TEST_ORG_ID, assigned_agent_id: 7, assigned_agent_name: "Sara Agent",
  last_contacted_at: "2026-11-30T10:00:00Z", created_at: "2026-11-01T10:00:00Z", contact_withheld: false,
};

const owner = () => ({ ...makeSession({ account: "developer", role: "owner" }), timeZone: ZONE });
const agent = () => ({ ...makeSession({ account: "agent", role: "agent", agentProfile: true }), timeZone: ZONE });

type Sent = { method: string; path: string; body: unknown };
function mockApi(lead: Lead = LEAD) {
  const sent: Sent[] = [];
  let current = { ...lead };
  const record = async (method: string, path: string, request: Request) => {
    const body = await request.json().catch(() => null);
    sent.push({ method, path, body });
    return body as Record<string, unknown>;
  };
  server.use(
    http.get(apiUrl("/leads/pipeline/stages/"), () => HttpResponse.json({ organization: TEST_ORG_ID, results: STAGES })),
    http.get(apiUrl("/leads/tasks/"), () =>
      HttpResponse.json(page([{ id: "t1", lead: "L1", kind: "call", title: "Call about plot", notes: "", due_at: "2026-12-03T06:00:00Z", remind_at: null, assignee: 7, assignee_name: "Sara Agent", status: "open", overdue: false, completed_at: null, created_at: "", updated_at: "" }])),
    ),
    http.get(apiUrl("/leads/L1/activities/"), () =>
      HttpResponse.json([
        { id: "a2", action: "stage", notes: "New → Contacted", meta: null, actor_name: "Test User", actor_phone: null, created_at: "2026-12-01T10:00:00Z" },
        { id: "a1", action: "created", notes: "", meta: null, actor_name: null, actor_phone: null, created_at: "2026-11-01T10:00:00Z" },
      ]),
    ),
    http.get(apiUrl("/leads/L1/score-history/"), () =>
      HttpResponse.json([{ id: "h1", old_score: 60, new_score: 72, reason: "Shared budget", changed_by_phone: null, created_at: "2026-11-20T10:00:00Z" }]),
    ),
    http.get(apiUrl("/leads/L1/suggest-agents/"), () =>
      HttpResponse.json([
        { id: 7, name: "Sara Agent", assignment: { open_leads: 4 } },
        { id: 8, name: "Omar", assignment: { open_leads: 1 } },
      ]),
    ),
    http.post(apiUrl("/leads/L1/move-stage/"), async ({ request }) => {
      const b = await record("POST", "move-stage", request);
      const s = STAGES.find((x) => x.id === b.stage)!;
      current = { ...current, stage: { id: s.id, key: s.key, name: s.name, kind: s.kind } };
      return HttpResponse.json(current);
    }),
    http.post(apiUrl("/leads/L1/assign/"), async ({ request }) => {
      const b = await record("POST", "assign", request);
      current = { ...current, assigned_agent_id: b.agent_id as number, assigned_agent_name: "Omar" };
      return HttpResponse.json(current);
    }),
    http.post(apiUrl("/leads/L1/summarize/"), () => HttpResponse.json({ summary: "Wants a 1 kanal plot in DHA.", message_count: 12 })),
    http.patch(apiUrl("/leads/L1/"), async ({ request }) => {
      const b = await record("PATCH", "lead", request);
      current = { ...current, ...b };
      return HttpResponse.json(current);
    }),
    http.get(apiUrl("/leads/L1/"), () => HttpResponse.json(current)),
  );
  return sent;
}

function renderLead(session = owner(), id = "L1") {
  return renderWithProviders(
    <ToastProvider>
      <LeadDetailPage orgId={TEST_ORG_ID} leadId={id} />
    </ToastProvider>,
    { session, orgId: TEST_ORG_ID },
  );
}

describe("Lead detail", () => {
  it("shows the lead; moves stage, changes status and saves notes; no axe violations", async () => {
    const sent = mockApi();
    const view = renderLead();
    expect(await screen.findByRole("heading", { name: "Ali Khan", level: 1 })).toBeInTheDocument();
    expect(screen.getByText("Score 72")).toBeInTheDocument();
    expect(screen.getByText("DHA Lahore")).toBeInTheDocument();
    expect(screen.getByText("Sara Agent")).toBeInTheDocument();
    expect(screen.getByText("9 of 25")).toBeInTheDocument(); // messages factor
    expect(await axe(view.container)).toHaveNoViolations();

    // Stage: archived stages are not offered; options in pipeline order.
    fireEvent.click(await screen.findByRole("combobox", { name: "Stage" }));
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["New", "Contacted"]);
    fireEvent.click(screen.getByRole("option", { name: "Contacted" }));
    expect(await screen.findByText("Moved to Contacted")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("combobox", { name: "Status" }));
    fireEvent.click(await screen.findByRole("option", { name: "Qualified" }));
    expect(await screen.findByText("Status updated")).toBeInTheDocument();

    const notes = screen.getByRole("textbox", { name: "Notes" });
    expect(screen.getByRole("button", { name: "Save notes" })).toBeDisabled();
    fireEvent.change(notes, { target: { value: "Prefers corner plots. Call after 6pm.  " } });
    fireEvent.click(screen.getByRole("button", { name: "Save notes" }));
    expect(await screen.findByText("Notes saved")).toBeInTheDocument();

    expect(sent).toEqual([
      { method: "POST", path: "move-stage", body: { stage: "s2" } },
      { method: "PATCH", path: "lead", body: { status: "qualified" } },
      { method: "PATCH", path: "lead", body: { notes: "Prefers corner plots. Call after 6pm." } },
    ]);
  });

  it("summarizes on request, and says so when the model is unavailable (503)", async () => {
    mockApi();
    renderLead();
    fireEvent.click(await screen.findByRole("button", { name: "Summarize" }));
    expect(await screen.findByText("Wants a 1 kanal plot in DHA.")).toBeInTheDocument();
    expect(screen.getByText(/Based on the last 12 messages\./)).toBeInTheDocument();

    server.use(http.post(apiUrl("/leads/L1/summarize/"), () => apiError(503, "unavailable", "AI summarization unavailable.")));
    fireEvent.click(screen.getByRole("button", { name: "Summarize again" }));
    expect(await screen.findByText("Summaries are unavailable right now")).toBeInTheDocument();
  });

  it("assigns from the suggested agents", async () => {
    const sent = mockApi();
    renderLead();
    fireEvent.click(await screen.findByRole("button", { name: "Reassign" }));
    const dialog = await screen.findByRole("dialog", { name: "Assign an agent" });
    expect(await within(dialog).findByText("4 open leads")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Current" })).toBeDisabled();
    fireEvent.click(within(dialog).getByRole("button", { name: "Assign" }));
    expect(await screen.findByText("Assigned to Omar")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(sent).toEqual([{ method: "POST", path: "assign", body: { agent_id: 8 } }]);
  });

  it("agent: no assign; tabs for tasks, activity and score history", async () => {
    mockApi();
    mockSearch = "tab=tasks";
    const first = renderLead(agent());
    expect(await screen.findByText("Call about plot")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /assign/i })).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Manage in Tasks" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/tasks?tab=upcoming&lead=L1`);
    first.unmount();

    mockSearch = "tab=activity";
    const second = renderLead(agent());
    expect(await screen.findByText("Stage changed")).toBeInTheDocument();
    expect(screen.getByText("Lead added")).toBeInTheDocument();
    expect(screen.getByText("Automatic")).toBeInTheDocument();
    second.unmount();

    mockSearch = "tab=score";
    renderLead(agent());
    expect(await screen.findByText("60 → 72")).toBeInTheDocument();
    expect(screen.getByText("Shared budget")).toBeInTheDocument();
  });

  it("withheld phone, not found and no access", async () => {
    mockApi({ ...LEAD, phone: null, contact_withheld: true, name: null, score_factors: {} });
    const first = renderLead();
    expect(await screen.findByRole("heading", { name: "Unnamed lead" })).toBeInTheDocument();
    expect(screen.getByText("Phone not shared")).toBeInTheDocument();
    expect(screen.queryByText("What makes up the score")).not.toBeInTheDocument();
    first.unmount();

    server.use(http.get(apiUrl("/leads/L2/"), () => apiError(404, "not_found", "Not found.")));
    const second = renderLead(owner(), "L2");
    expect(await screen.findByText("Lead not found")).toBeInTheDocument();
    second.unmount();

    renderLead({ ...makeSession({ account: "developer", role: "viewer" }), timeZone: ZONE });
    expect(screen.getByText("You can't see leads")).toBeInTheDocument();
  });
});

it("no messages yet: plain note instead of an AI summary", async () => {
  mockApi();
  server.use(http.post(apiUrl("/leads/L1/summarize/"), () => HttpResponse.json({ summary: "No conversation history yet." })));
  renderLead();
  fireEvent.click(await screen.findByRole("button", { name: "Summarize" }));
  expect(await screen.findByText("No messages with this lead yet, so there's nothing to summarize.")).toBeInTheDocument();
  expect(screen.queryByText(/AI can make mistakes/)).not.toBeInTheDocument();
});

it("links to the legacy lead page for replying, per account type", async () => {
  mockApi();
  const first = renderLead(agent());
  expect(await screen.findByRole("link", { name: "Reply (old version)" })).toHaveAttribute("href", "/agent/leads/L1");
  first.unmount();
  renderLead(owner());
  expect(await screen.findByRole("link", { name: "Reply (old version)" })).toHaveAttribute("href", "/organization/leads/L1");
});

it("Conversation tab: the lead's messages oldest first (read-only), earlier pages, link to reply in the old version; fetched only when open", async () => {
  mockApi();
  const calls: string[] = [];
  server.use(
    http.get(apiUrl("/leads/L1/messages/"), ({ request }) => {
      const before = new URL(request.url).searchParams.get("before");
      calls.push(before ?? "first");
      if (before === "c1") {
        return HttpResponse.json({ results: [
          { id: 1, channel: "whatsapp", direction: "inbound", author: "person", sender_name: null, msg_type: "text", body: "Hello, is the plot available?", has_media: false, lead_id: "L1", created_at: "2026-11-30T08:00:00Z" },
        ], next: null });
      }
      return HttpResponse.json({ results: [
        { id: 3, channel: "web", direction: "outbound", author: "team", sender_name: "Sara Agent", msg_type: "text", body: "Visit at 5pm works.", has_media: false, lead_id: "L1", created_at: "2026-12-01T10:05:00Z" },
        { id: 2, channel: "whatsapp", direction: "outbound", author: "automated", sender_name: null, msg_type: "text", body: "Yes, it is available.", has_media: false, lead_id: "L1", created_at: "2026-12-01T10:00:00Z" },
      ], next: "c1" });
    }),
  );
  const first = renderLead(agent());
  await screen.findByRole("heading", { name: "Ali Khan" });
  expect(calls).toEqual([]);
  first.unmount();

  mockSearch = "tab=conversation";
  const view = renderLead(agent());
  const log = await screen.findByRole("log", { name: "Conversation" });
  await within(log).findByText("Visit at 5pm works.");
  expect(within(log).getAllByText(/\.$/).map((e) => e.textContent)).toEqual(["Yes, it is available.", "Visit at 5pm works."]);
  expect(within(log).getByText("Assistant")).toBeInTheDocument();
  expect(within(log).getByText("Sara Agent")).toBeInTheDocument();
  expect(screen.getByText(/Replying from here comes next/)).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Reply in the old version" })).toHaveAttribute("href", "/agent/leads/L1");
  expect(screen.queryByRole("textbox", { name: /message/i })).not.toBeInTheDocument();
  expect(await axe(view.container)).toHaveNoViolations();

  fireEvent.click(within(log).getByRole("button", { name: "Show earlier messages" }));
  expect(await within(log).findByText("Hello, is the plot available?")).toBeInTheDocument();
  expect(calls).toEqual(["first", "c1"]);
});
