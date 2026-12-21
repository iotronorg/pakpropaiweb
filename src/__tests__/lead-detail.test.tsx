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
        { id: "a3", action: "stage", notes: "Offer recorded", meta: { from: "contacted", to: "offer", kind: "open" }, actor_name: "Test User", actor_phone: null, created_at: "2026-12-02T10:00:00Z" },
        { id: "a2", action: "stage", notes: "Wants to see more", meta: { from: "new", to: "contacted", kind: "open" }, actor_name: "Test User", actor_phone: null, created_at: "2026-12-01T10:00:00Z" },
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

    const notes = screen.getByRole("textbox", { name: "Pinned note" });
    expect(screen.getByRole("button", { name: "Save pinned note" })).toBeDisabled();
    fireEvent.change(notes, { target: { value: "Prefers corner plots. Call after 6pm.  " } });
    fireEvent.click(screen.getByRole("button", { name: "Save pinned note" }));
    expect(await screen.findByText("Pinned note saved")).toBeInTheDocument();

    expect(sent).toEqual([
      { method: "POST", path: "move-stage", body: { stage: "s2" } },
      { method: "PATCH", path: "lead", body: { status: "qualified" } },
      { method: "PATCH", path: "lead", body: { notes: "Prefers corner plots. Call after 6pm." } },
    ]);
  });

  it("no pinned note yet: a button, not a second empty box; Discard folds it back (UX-AUD-111)", async () => {
    const sent = mockApi({ ...LEAD, notes: "" });
    renderLead();
    const add = await screen.findByRole("button", { name: "Add a pinned note" });
    expect(screen.queryByRole("textbox", { name: "Pinned note" })).not.toBeInTheDocument();
    fireEvent.click(add);
    expect(screen.getByRole("textbox", { name: "Pinned note" })).toHaveFocus();
    fireEvent.click(screen.getByRole("button", { name: "Discard" }));
    expect(screen.getByRole("button", { name: "Add a pinned note" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add a pinned note" }));
    fireEvent.change(screen.getByRole("textbox", { name: "Pinned note" }), { target: { value: "Gate code 4411" } });
    fireEvent.click(screen.getByRole("button", { name: "Save pinned note" }));
    expect(await screen.findByText("Pinned note saved")).toBeInTheDocument();
    expect(sent).toContainEqual({ method: "PATCH", path: "lead", body: { notes: "Gate code 4411" } });
  });

  it("a lost stage asks why first; the reason goes with the move (UX-AUD-079)", async () => {
    const sent = mockApi();
    server.use(
      http.get(apiUrl("/leads/pipeline/stages/"), () =>
        HttpResponse.json({ organization: TEST_ORG_ID, results: [...STAGES, { id: "s8", key: "lost", name: "Lost", kind: "lost", position: 8, archived: false, count: 0 }] }),
      ),
    );
    renderLead();
    fireEvent.click(await screen.findByRole("combobox", { name: "Stage" }));
    fireEvent.click(await screen.findByRole("option", { name: "Lost" }));
    let dialog = await screen.findByRole("dialog", { name: "Move Ali Khan to Lost?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Keep it open" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(sent).toEqual([]);

    fireEvent.click(screen.getByRole("combobox", { name: "Stage" }));
    fireEvent.click(await screen.findByRole("option", { name: "Lost" }));
    dialog = await screen.findByRole("dialog", { name: "Move Ali Khan to Lost?" });
    fireEvent.change(within(dialog).getByLabelText("Reason (optional)"), { target: { value: "Budget too low" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Move to Lost" }));
    await waitFor(() => expect(sent).toEqual([{ method: "POST", path: "move-stage", body: { stage: "s8", note: "Budget too low" } }]));
  });

  it("links to the person's page when the backend names them (s51, FBG-155)", async () => {
    mockApi({ ...LEAD, contact_id: "u-77" });
    renderLead();
    expect(await screen.findByRole("link", { name: "All about this person" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/contacts/u-77`);
  });

  it("lists the listings kept for the lead and removes one (backend s51, FBG-148)", async () => {
    mockApi();
    let kept = [
      { id: "k1", property_id: "p1", note: "", added_by_name: "Sara Agent", created_at: "2026-12-11T10:00:00Z", status: "published",
        listing: { id: "p1", title: "Corner house", city: "Lahore", location: "DHA", price: 45000000, currency: "PKR", price_type: "total", image: null } },
      { id: "k2", property_id: "p2", note: "", added_by_name: null, created_at: "2026-12-10T10:00:00Z", status: "archived", listing: null },
    ];
    const removed: string[] = [];
    server.use(
      http.get(apiUrl("/leads/L1/listings/"), () => HttpResponse.json(kept)),
      http.delete(apiUrl("/leads/L1/listings/:pid/"), ({ params }) => {
        removed.push(String(params.pid));
        kept = kept.filter((k) => k.property_id !== params.pid);
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderLead();
    expect(await screen.findByRole("heading", { name: "Kept listings" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Corner house" })).toHaveAttribute("href", "/listings/p1");
    expect(screen.getByText("Kept by Sara Agent")).toBeInTheDocument();
    expect(screen.getByText("A listing that isn't shown any more")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /^Remove\s?: Corner house$/ }));
    await waitFor(() => expect(screen.queryByRole("link", { name: "Corner house" })).toBeNull());
    expect(removed).toEqual(["p1"]);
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
    expect(await screen.findByText("New → Contacted")).toBeInTheDocument();
    expect(screen.getAllByText("Stage changed")).toHaveLength(2);
    expect(screen.getByText("Wants to see more")).not.toHaveAttribute("lang"); // typed by a person
    // An archived or unknown stage key still reads as a stage name; the backend's own note is in our words.
    expect(screen.getByText("Contacted → Offer")).toBeInTheDocument();
    expect(screen.getByText("An offer was recorded")).toBeInTheDocument();
    expect(screen.getByText("Lead added")).toBeInTheDocument();
    expect(screen.getByText("Automatic")).toBeInTheDocument();
    second.unmount();

    mockSearch = "tab=score";
    renderLead(agent());
    expect(await screen.findByText("60 → 72")).toBeInTheDocument();
    expect(screen.getByText("Shared budget")).toBeInTheDocument();
  });

  it("says what to do next: reply, the next viewing or book one; links back to the list (UX-AUD-098)", async () => {
    mockApi({ ...LEAD, needs_reply: true });
    const appt = (id: string, at: string, status: string) => ({
      id, lead: "L1", property: "p1", property_title: "5 Marla House", agent: 7, agent_name: "Sara Agent",
      scheduled_at: at, timezone: ZONE, status, location: "", notes: "",
    });
    server.use(
      http.get(apiUrl("/leads/appointments/"), () =>
        HttpResponse.json(page([
          appt("v1", "2020-01-01T06:00:00Z", "confirmed"), // past
          appt("v3", "2099-02-01T06:00:00Z", "scheduled"),
          appt("v2", "2099-01-15T06:00:00Z", "confirmed"), // the next one
          appt("v4", "2099-01-10T06:00:00Z", "cancelled"),
        ])),
      ),
    );
    const view = renderLead(agent());
    const next = await screen.findByRole("region", { name: "Next step" });
    expect(screen.getByRole("link", { name: "All leads" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/leads`);
    const viewing = await within(next).findByRole("link", { name: /Viewing .*2099.*5 Marla House/ });
    expect(viewing).toHaveAttribute("href", `/w/${TEST_ORG_ID}/calendar?open=v2`);
    expect(within(next).queryByRole("link", { name: "Book a viewing" })).not.toBeInTheDocument();
    fireEvent.click(within(next).getByRole("button", { name: "Reply: they’re waiting" }));
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith(expect.stringContaining("tab=conversation"), expect.anything()));
    expect(await axe(view.container)).toHaveNoViolations();
    view.unmount();

    // Nothing booked and no reply owed: one way to book.
    mockApi({ ...LEAD, needs_reply: false });
    server.use(http.get(apiUrl("/leads/appointments/"), () => HttpResponse.json(page([appt("v1", "2020-01-01T06:00:00Z", "completed")]))));
    renderLead(agent());
    const book = await screen.findByRole("link", { name: "Book a viewing" });
    expect(book).toHaveAttribute("href", `/w/${TEST_ORG_ID}/calendar?book=L1`);
    expect(screen.queryByRole("button", { name: /Reply:/ })).not.toBeInTheDocument();
  });

  it("no next step for a closed lead, or for someone who can't book", async () => {
    mockApi({ ...LEAD, routing_state: "closed" });
    const closed = renderLead(agent());
    await screen.findByRole("heading", { name: "Ali Khan" });
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByRole("region", { name: "Next step" })).not.toBeInTheDocument();
    closed.unmount();
    // The owner sees viewings but books none (calendar.manage_own is the agent's).
    mockApi();
    server.use(http.get(apiUrl("/leads/appointments/"), () => HttpResponse.json(page([]))));
    renderLead(owner());
    await screen.findByRole("heading", { name: "Ali Khan" });
    await new Promise((r) => setTimeout(r, 50));
    expect(screen.queryByRole("link", { name: "Book a viewing" })).not.toBeInTheDocument();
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


it("Conversation tab: the lead's messages oldest first, earlier pages, a reply area; fetched only when open", async () => {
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
  // A reply area under the log (window and take-over rules: inbox-reply.test.tsx); no legacy link any more.
  expect(screen.getByRole("textbox", { name: "WhatsApp reply" })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Take over" })).not.toBeInTheDocument();
  expect(screen.queryByRole("link", { name: /old version/ })).not.toBeInTheDocument();
  expect(await axe(view.container)).toHaveNoViolations();

  fireEvent.click(within(log).getByRole("button", { name: "Show earlier messages" }));
  expect(await within(log).findByText("Hello, is the plot available?")).toBeInTheDocument();
  expect(calls).toEqual(["first", "c1"]);
});

describe("notes timeline (FE-CRM-005)", () => {
  type Row = { id: string; action: string; notes: string; meta: Record<string, unknown> | null; actor_name: string | null; actor_phone: null; created_at: string };
  const note = (id: string, notes: string, meta: Record<string, unknown> | null = { internal: true }): Row => ({
    id, action: "note", notes, meta, actor_name: "Sara Agent", actor_phone: null, created_at: "2026-12-01T10:00:00Z",
  });
  function mockNotes(start: Row[]) {
    mockApi();
    let rows = start;
    const sent: unknown[] = [];
    server.use(
      http.get(apiUrl("/leads/L1/activities/"), () => HttpResponse.json(rows)),
      http.post(apiUrl("/leads/L1/activities/"), async ({ request }) => {
        const b = (await request.json()) as { notes: string };
        sent.push(b);
        rows = [note(`n${rows.length + 1}`, b.notes), ...rows];
        return HttpResponse.json(rows[0], { status: 201 });
      }),
    );
    return { sent, save: (r: Row) => (rows = [r, ...rows]) };
  }
  const list = () => screen.findByRole("list", { name: "Notes" });

  it("adds a trimmed note on top; automatic notes stay out; accessible", async () => {
    const { sent } = mockNotes([note("a1", "Task done: call", { task: "t1" }), note("a2", "Pinned text", { field: "notes", edited: true }), note("a3", "Likes corner plots")]);
    const view = renderLead(agent());
    expect(within(await list()).getAllByRole("listitem")).toHaveLength(1);
    expect(screen.getByRole("button", { name: "Add note" })).toBeDisabled();
    fireEvent.change(screen.getByRole("textbox", { name: "New note" }), { target: { value: "  Call after 6pm \n" } });
    fireEvent.click(screen.getByRole("button", { name: "Add note" }));
    expect(await screen.findByText("Note added")).toBeInTheDocument();
    const items = within(await list()).getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent("Call after 6pm");
    expect(items[0]).toHaveTextContent("Sara Agent");
    expect(screen.getByRole("textbox", { name: "New note" })).toHaveValue("");
    expect(sent).toEqual([{ notes: "Call after 6pm" }]);
    expect(await axe(view.container)).toHaveNoViolations();
  });

  it("a refused note keeps the text; no answer says to check the list, which reloads", async () => {
    const { save } = mockNotes([]);
    server.use(http.post(apiUrl("/leads/L1/activities/"), () => apiError(403, "permission_denied", "Not allowed here.")));
    renderLead();
    const box = await screen.findByRole("textbox", { name: "New note" });
    fireEvent.change(box, { target: { value: "Keep me" } });
    fireEvent.click(screen.getByRole("button", { name: "Add note" }));
    expect(await screen.findByText("The note wasn't added")).toBeInTheDocument();
    expect(box).toHaveValue("Keep me");

    server.use(
      http.post(apiUrl("/leads/L1/activities/"), () => {
        save(note("late", "Keep me"));
        return HttpResponse.error();
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Add note" }));
    expect(await screen.findByText("No answer from the server")).toBeInTheDocument();
    expect(within(await list()).getByText("Keep me")).toBeInTheDocument();
  });

  it("shows ten, then all; a removed author is named neutrally; the limit counts down", async () => {
    mockNotes([{ ...note("x", "Old one"), actor_name: null }, ...Array.from({ length: 11 }, (_, i) => note(`n${i}`, `Note ${i}`))]);
    renderLead();
    expect(within(await list()).getAllByRole("listitem")).toHaveLength(10);
    expect(screen.getByText("Former team member")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show all 12 notes" }));
    expect(within(await list()).getAllByRole("listitem")).toHaveLength(12);
    fireEvent.change(screen.getByRole("textbox", { name: "New note" }), { target: { value: "x".repeat(1999) } });
    expect(screen.getByText("1 character left")).toBeInTheDocument();
  });

  it("a failed list offers retry", async () => {
    mockApi();
    server.use(http.get(apiUrl("/leads/L1/activities/"), () => apiError(500, "server_error", "x")));
    renderLead();
    expect(await screen.findByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "New note" })).toBeInTheDocument();
  });
});

it("an archived stage is named but can't be chosen; the source is in words (KI-FE-049)", async () => {
  mockApi({ ...LEAD, stage: { id: "s9", key: "old", name: "Old", kind: "open" }, source: "manual" });
  renderLead();
  const stage = await screen.findByRole("combobox", { name: "Stage" });
  expect(stage).toHaveTextContent("Old");
  expect(screen.getByText("Added by hand")).toBeInTheDocument();
  fireEvent.click(stage);
  expect(screen.getByRole("option", { name: "Old" })).toHaveAttribute("aria-disabled", "true");
  expect(screen.getByRole("option", { name: "Contacted" })).not.toHaveAttribute("aria-disabled");
});
