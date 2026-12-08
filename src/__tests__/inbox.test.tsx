/**
 * FE-WA-001 Inbox on the unified list (FE-CRM-010; SCR-ORG-020/021/022) against backend shapes
 * (pakpropai@b25ddb2: apps/whatsapp inbox.listing / InboxReadView, LeadViewSet.messages,
 * enquiries ThreadDetailView/ThreadMessagesView/ThreadReadView).
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ToastProvider } from "@/components/ui/Toast";
import { InboxPage, type InboxRow, type Message, type Thread } from "@/features/inbox";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";
import { TEST_ORG_ID, makeSession } from "@/test/fixtures";

let mockSearch = "";
const mockReplace = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn() }),
  usePathname: () => "/w/org/inbox",
  useSearchParams: () => new URLSearchParams(mockSearch),
}));

setupMswServer();
beforeAll(() => {
  Element.prototype.scrollIntoView = jest.fn();
});
beforeEach(() => {
  mockSearch = "";
  mockReplace.mockReset();
});

const ZONE = "Asia/Karachi";
const row = (id: string, extra: Partial<InboxRow> = {}): InboxRow => ({
  kind: "whatsapp", id, lead_id: "L1", contact: { name: "Ali Khan", phone: "+923001112222", contact_withheld: false },
  // The backend sends the agent's numeric id; its schema says string (FBG-111). Nothing reads the id.
  assigned_agent: { id: 7 as unknown as string, name: "Sara Agent" }, controller: "ai", controlled_by: null, needs_reply: false,
  handoff_requested_at: null, last_message: { direction: "in", preview: "Can I visit tomorrow?", at: "2026-12-02T09:00:00Z" },
  unread_count: 0, window_expires_at: "2026-12-03T09:00:00Z", window_open: true, opted_out: false, ...extra,
});
const ROWS: InboxRow[] = [
  row("S1", { unread_count: 2, needs_reply: true, controller: "agent", controlled_by: { id: "u9", name: "Bilal" } }),
  row("T1", {
    kind: "thread", lead_id: null, subject: "4 bed house, DHA Phase 5", status: "open", contact: { name: null, phone: null, contact_withheld: false },
    assigned_agent: null, controller: "agent", unread_count: 1, needs_reply: true, window_expires_at: null, window_open: null,
    last_message: { direction: "in", preview: "Pay advance at [link hidden]", at: "2026-12-01T09:00:00Z" },
  }),
  row("S3", { contact: { name: null, phone: "+923009998888", contact_withheld: false }, assigned_agent: null, opted_out: true,
    last_message: { direction: "out", preview: "Thanks! An agent will reply soon.", at: "2026-11-30T09:00:00Z" } }),
];
const msg = (id: number, author: Message["author"], body: string, at: string, extra: Partial<Message> = {}): Message => ({
  id, channel: "whatsapp", direction: author === "person" ? "inbound" : "outbound", author, sender_name: null,
  msg_type: "text", body, has_media: false, lead_id: "L1", created_at: at, ...extra,
});
const thread = (id: string, extra: Partial<Thread> = {}): Thread => ({
  id, side: "responder", kind: "agent", status: "open", listing: "P1", subject: "4 bed house, DHA Phase 5",
  counterpart: { name: null, phone: null }, unread: true, contacts_shared: false, blocked: false,
  created_at: "2026-12-01T08:00:00Z", last_message_at: "2026-12-01T09:00:00Z", ...extra,
});

function mockApi(rows = ROWS) {
  const calls: string[] = [];
  server.use(
    http.get(apiUrl("/inbox/"), ({ request }) => {
      const q = new URL(request.url).searchParams;
      calls.push(`inbox ${q.toString()}`);
      if (q.get("cursor")) return HttpResponse.json({ results: [row("S9", { contact: { name: "Older Person", phone: null, contact_withheld: true } })], next_cursor: null });
      const f = q.get("filter");
      const term = q.get("q")?.toLowerCase();
      let out = f === "needs_reply" ? rows.filter((r) => r.needs_reply) : f === "threads" ? rows.filter((r) => r.kind === "thread") : rows;
      if (term) out = out.filter((r) => r.contact.name?.toLowerCase().startsWith(term));
      return HttpResponse.json({ results: out, next_cursor: f || term ? null : "c1" });
    }),
    http.post(apiUrl("/inbox/whatsapp/:id/read/"), ({ params }) => {
      calls.push(`read wa ${params.id}`);
      return new HttpResponse(null, { status: 204 });
    }),
    http.get(apiUrl("/leads/L1/"), () =>
      HttpResponse.json({ id: "L1", contact_withheld: false, wa_session_id: "S1",
        conversation: { session_id: "S1", controller: "ai", controlled_by: null, window_expires_at: "2099-01-01T00:00:00Z", window_open: true, opted_out: false } }),
    ),
    http.get(apiUrl("/leads/L1/messages/"), ({ request }) => {
      const before = new URL(request.url).searchParams.get("before");
      calls.push(`messages ${before ?? "first"}`);
      if (before) return HttpResponse.json({ results: [msg(1, "person", "Hello, I saw your listing.", "2026-11-28T07:00:00Z")], next: null });
      return HttpResponse.json({
        results: [
          msg(4, "person", "Can I visit tomorrow?", "2026-12-02T09:00:00Z", { has_media: true }),
          msg(3, "team", "Sure, at 5pm?", "2026-12-01T10:05:00Z", { sender_name: "Sara Agent", channel: "web" }),
          msg(2, "automated", "Thanks! An agent will reply soon.", "2026-12-01T10:00:00Z"),
        ],
        next: "cursor-1",
      });
    }),
    http.get(apiUrl("/threads/:id/messages/"), () =>
      HttpResponse.json([
        { id: "t2", side: "responder", body: "Yes, available.", attachments: [], warnings: [], created_at: "2026-12-01T09:00:00Z" },
        { id: "t1", side: "user", body: "Pay advance at [link hidden]", attachments: [{}, {}], warnings: ["external_link", "payment_request"], created_at: "2026-12-01T08:30:00Z" },
      ]),
    ),
    http.post(apiUrl("/threads/:id/read/"), ({ params }) => {
      calls.push(`read ${params.id}`);
      return HttpResponse.json(thread(String(params.id), { unread: false }));
    }),
    http.get(apiUrl("/threads/:id/"), ({ params }) => HttpResponse.json(thread(String(params.id)))),
  );
  return calls;
}

const agent = () => ({ ...makeSession({ account: "agent", role: "agent", agentProfile: true }), timeZone: ZONE });
const owner = () => ({ ...makeSession({ account: "developer", role: "owner" }), timeZone: ZONE });
const renderInbox = (s = agent()) =>
  renderWithProviders(
    <ToastProvider>
      <InboxPage orgId={TEST_ORG_ID} />
    </ToastProvider>,
    { session: s, orgId: TEST_ORG_ID },
  );
const listRows = async () => {
  const list = await screen.findByRole("region", { name: "Conversations" });
  await within(list).findByText("Ali Khan");
  return within(list).getAllByRole("listitem").map((li) => within(li).getByRole("button"));
};

describe("Inbox — unified list", () => {
  it("lists WhatsApp conversations and enquiries with unread, needs reply, who handles it; no axe violations", async () => {
    const calls = mockApi();
    const view = renderInbox();
    const rows = await listRows();
    expect(calls[0]).toBe("inbox limit=30");
    expect(rows).toHaveLength(3);
    expect(rows[0]).toHaveTextContent("Ali Khan");
    expect(rows[0]).toHaveTextContent("2 unread messages");
    expect(rows[0]).toHaveTextContent("Needs reply");
    expect(rows[0]).toHaveTextContent("Bilal is handling");
    expect(rows[0]).toHaveTextContent("Agent: Sara Agent");
    expect(rows[1]).toHaveTextContent("Name not shared yet");
    expect(rows[1]).toHaveTextContent("4 bed house, DHA Phase 5");
    expect(rows[1]).toHaveTextContent("Enquiry");
    expect(rows[1]).toHaveTextContent("No agent");
    expect(rows[2]).toHaveTextContent("+92 300 9998888");
    expect(rows[2]).toHaveTextContent("Sent: Thanks! An agent will reply soon.");
    expect(rows[2]).toHaveTextContent("Opted out");
    expect(rows[2]).toHaveTextContent("AI assistant");
    expect(screen.getByText("Choose a conversation")).toBeInTheDocument();
    expect(await axe(view.container)).toHaveNoViolations();
    fireEvent.click(rows[0]!);
    expect(mockReplace).toHaveBeenCalledWith("/w/org/inbox?wa=S1", { scroll: false });
    fireEvent.click(rows[1]!);
    expect(mockReplace).toHaveBeenLastCalledWith("/w/org/inbox?thread=T1", { scroll: false });
    // Next page by cursor.
    fireEvent.click(screen.getByRole("button", { name: "Show more" }));
    expect(await screen.findByText("Older Person")).toBeInTheDocument();
    expect(calls).toContain("inbox limit=30&cursor=c1");
  });

  it("filters: agents get no Unassigned; picking one asks the server and puts it in the URL", async () => {
    const calls = mockApi();
    mockSearch = "filter=needs_reply";
    renderInbox();
    const group = await screen.findByRole("group", { name: "Show" });
    expect(within(group).getAllByRole("button").map((b) => b.textContent)).toEqual(["All", "Needs reply", "Mine", "AI handling", "Enquiries"]);
    expect(within(group).getByRole("button", { name: "Needs reply" })).toHaveAttribute("aria-pressed", "true");
    await waitFor(() => expect(calls).toContain("inbox limit=30&filter=needs_reply"));
    fireEvent.click(within(group).getByRole("button", { name: "Enquiries" }));
    expect(mockReplace).toHaveBeenCalledWith("/w/org/inbox?filter=threads", { scroll: false });
  });

  it("staff see Unassigned; an empty filter says so", async () => {
    mockApi([]);
    mockSearch = "filter=unassigned";
    renderInbox(owner());
    const group = await screen.findByRole("group", { name: "Show" });
    expect(within(group).getByRole("button", { name: "Unassigned" })).toHaveAttribute("aria-pressed", "true");
    expect(await screen.findByText("Every conversation has an agent.")).toBeInTheDocument();
  });

  it("searches by name from two characters (q=)", async () => {
    const calls = mockApi();
    renderInbox();
    await listRows();
    const box = screen.getByRole("searchbox", { name: "Search by name or phone" });
    fireEvent.change(box, { target: { value: "a" } });
    fireEvent.change(box, { target: { value: "ali" } });
    await waitFor(() => expect(calls).toContain("inbox limit=30&q=ali"));
    expect(calls.some((c) => c.endsWith("q=a"))).toBe(false);
    const list = screen.getByRole("region", { name: "Conversations" });
    await waitFor(() => expect(within(list).getAllByRole("listitem")).toHaveLength(1));
  });
});

describe("Inbox — open a WhatsApp conversation", () => {
  it("shows the lead's log oldest first and earlier pages; marks it read once; links to the lead", async () => {
    const calls = mockApi();
    mockSearch = "wa=S1";
    renderInbox();
    const log = await screen.findByRole("log", { name: "Conversation" });
    await within(log).findByText("Can I visit tomorrow?");
    const bodies = within(log).getAllByText(/\?|!/).map((e) => e.textContent);
    expect(bodies).toEqual(["Thanks! An agent will reply soon.", "Sure, at 5pm?", "Can I visit tomorrow?"]);
    expect(within(log).getByText("Assistant")).toBeInTheDocument();
    expect(within(log).getByText("Sara Agent")).toBeInTheDocument();
    expect(within(log).getByText(/^Web ·/)).toBeInTheDocument();
    expect(within(log).getByText("Photo or file (open in WhatsApp)")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open lead" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/leads/L1`);
    await waitFor(() => expect(calls).toContain("read wa S1"));
    fireEvent.click(within(log).getByRole("button", { name: "Show earlier messages" }));
    expect(await within(log).findByText("Hello, I saw your listing.")).toBeInTheDocument();
    expect(calls).toContain("messages cursor-1");
    await new Promise((r) => setTimeout(r, 50));
    expect(calls.filter((c) => c === "read wa S1")).toHaveLength(1);
  });

  it("a conversation that isn't on the list says so", async () => {
    mockApi();
    server.use(http.get(apiUrl("/inbox/whatsapp/S404/"), () => apiError(404, "not_found", "Conversation not found.")));
    mockSearch = "wa=S404";
    renderInbox();
    expect(await screen.findAllByText("Conversation not found")).not.toHaveLength(0);
  });

  it("a link opens a conversation that isn't on the loaded list, and marks it read (FBG-064)", async () => {
    const calls = mockApi();
    server.use(http.get(apiUrl("/inbox/whatsapp/S77/"), () => HttpResponse.json(row("S77", { unread_count: 1, contact: { name: "Far Away", phone: null, contact_withheld: true } }))));
    mockSearch = "wa=S77";
    renderInbox();
    expect(await screen.findByRole("heading", { name: "Far Away" })).toBeInTheDocument();
    await waitFor(() => expect(calls).toContain("read wa S77"));
  });

  it("a failed read offers retry instead of 'not found'", async () => {
    mockApi();
    server.use(http.get(apiUrl("/inbox/whatsapp/S77/"), () => apiError(503, "unavailable", "Down")));
    mockSearch = "wa=S77";
    renderInbox();
    expect(await screen.findByRole("button", { name: "Try again" })).toBeInTheDocument();
    expect(screen.queryByText("Conversation not found")).not.toBeInTheDocument();
  });

  it("shows where our WhatsApp messages got to (FBG-063); nothing when unknown", async () => {
    mockApi();
    server.use(
      http.get(apiUrl("/leads/L1/messages/"), () =>
        HttpResponse.json({
          results: [
            msg(3, "team", "Third", "2026-12-01T10:03:00Z", { delivery_status: "failed" }),
            msg(2, "team", "Second", "2026-12-01T10:02:00Z", { delivery_status: "read" }),
            msg(1, "team", "First", "2026-12-01T10:01:00Z", { delivery_status: null }),
          ],
          next: null,
        }),
      ),
    );
    mockSearch = "wa=S1";
    renderInbox();
    const log = await screen.findByRole("log", { name: "Conversation" });
    const items = await within(log).findAllByRole("listitem");
    expect(items[0]).not.toHaveTextContent(/Sent|Delivered|Read/);
    expect(items[1]).toHaveTextContent("Read");
    expect(items[2]).toHaveTextContent("Not delivered");
  });

  it("a conversation without a lead has no reply area", async () => {
    mockApi([row("S5", { lead_id: null })]);
    mockSearch = "wa=S5";
    renderInbox();
    expect(await screen.findByText("No lead for this person")).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "WhatsApp reply" })).not.toBeInTheDocument();
  });
});

describe("Inbox — enquiries", () => {
  it("old ?tab=enquiries&open= links open the thread; an unread one is marked read once; warnings and photos shown", async () => {
    const calls = mockApi();
    mockSearch = "tab=enquiries&open=T1";
    renderInbox();
    await waitFor(() => expect(calls).toContain("read T1"));
    const log = await screen.findByRole("log", { name: "Conversation" });
    expect(await within(log).findByText("Contains a link · Asks for payment")).toBeInTheDocument();
    expect(within(log).getByText("2 photos")).toBeInTheDocument();
    expect(screen.getByText("Contact details stay hidden until both sides share them.")).toBeInTheDocument();
    await new Promise((r) => setTimeout(r, 50));
    expect(calls.filter((c) => c === "read T1")).toHaveLength(1);
  });

  it("a viewer has no inbox", () => {
    renderInbox({ ...makeSession({ account: "developer", role: "viewer" }), timeZone: ZONE });
    expect(screen.getByText("You can't see the inbox")).toBeInTheDocument();
  });
});
