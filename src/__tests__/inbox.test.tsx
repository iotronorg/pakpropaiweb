/**
 * FE-WA-001 Inbox two-tab fallback (SCR-ORG-020/021) against backend shapes
 * (pakpropai@0dc22d9: leads contact_views,
 * enquiries ThreadListView/ThreadMessagesView/ThreadReadView).
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ToastProvider } from "@/components/ui/Toast";
import { InboxPage, type Message, type Thread } from "@/features/inbox";
import { renderWithProviders } from "@/test/render";
import { apiUrl, page, server, setupMswServer } from "@/test/server";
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
const CONTACTS = [
  { id: "U1", name: "Ali Khan", phone: "+923001112222", contact_withheld: false, tags: [], leads: 1, open_leads: 1, last_lead_at: "2026-11-20T09:00:00Z", last_contacted_at: "2026-12-02T09:00:00Z" },
  { id: "U2", name: "Hina", phone: null, contact_withheld: true, tags: [], leads: 2, open_leads: 2, last_lead_at: "2026-12-01T09:00:00Z", last_contacted_at: null },
  { id: "U3", name: null, phone: "+923009998888", contact_withheld: false, tags: [], leads: 1, open_leads: 0, last_lead_at: "2026-11-30T09:00:00Z", last_contacted_at: null },
];
const msg = (id: number, author: Message["author"], body: string, at: string, extra: Partial<Message> = {}): Message => ({
  id, channel: "whatsapp", direction: author === "person" ? "inbound" : "outbound", author, sender_name: null,
  msg_type: "text", body, has_media: false, lead_id: "L1", created_at: at, ...extra,
});
const thread = (id: string, extra: Partial<Thread> = {}): Thread => ({
  id, side: "responder", kind: "agent", status: "open", listing: "P1", subject: "4 bed house, DHA Phase 5",
  counterpart: { name: null, phone: null }, unread: false, contacts_shared: false, blocked: false,
  created_at: "2026-12-01T08:00:00Z", last_message_at: "2026-12-01T09:00:00Z", ...extra,
});

function mockApi() {
  const calls: string[] = [];
  server.use(
    http.get(apiUrl("/leads/L1/"), () => HttpResponse.json({ id: "L1", contact_withheld: false, wa_session_id: "S1" })),
    http.get(apiUrl("/leads/contacts/:id/messages/"), ({ request }) => {
      const before = new URL(request.url).searchParams.get("before");
      calls.push(`messages ${before ?? "first"}`);
      if (before)
        return HttpResponse.json({ results: [msg(1, "person", "Hello, I saw your listing.", "2026-11-28T07:00:00Z")], next: null });
      return HttpResponse.json({
        results: [
          msg(4, "person", "Can I visit tomorrow?", "2026-12-02T09:00:00Z", { has_media: true }),
          msg(3, "team", "Sure, at 5pm?", "2026-12-01T10:05:00Z", { sender_name: "Sara Agent", channel: "web" }),
          msg(2, "automated", "Thanks! An agent will reply soon.", "2026-12-01T10:00:00Z"),
        ],
        next: "cursor-1",
      });
    }),
    http.get(apiUrl("/leads/contacts/:id/"), ({ params }) =>
      HttpResponse.json({ id: params.id, name: "Ali Khan", phone: "+923001112222", contact_withheld: false, whatsapp: true,
        leads: [{ id: "L1", status: "warm", stage: { name: "New" }, score: 70, assigned_agent_name: "Sara Agent", intent: "buy" }] }),
    ),
    http.get(apiUrl("/leads/contacts/"), ({ request }) => {
      const q = new URL(request.url).searchParams;
      calls.push(`contacts ${q.toString()}`);
      const term = q.get("search")?.toLowerCase();
      const rows = term ? CONTACTS.filter((c) => c.name?.toLowerCase().includes(term)) : CONTACTS;
      return HttpResponse.json({ organization: TEST_ORG_ID, count: rows.length, limit: 30, offset: 0, results: rows });
    }),
    http.get(apiUrl("/threads/:id/messages/"), () =>
      HttpResponse.json([
        { id: "t2", side: "responder", body: "Yes, available.", attachments: [], warnings: [], created_at: "2026-12-01T09:00:00Z" },
        { id: "t1", side: "user", body: "Pay advance at [link hidden]", attachments: [{}, {}], warnings: ["external_link", "payment_request"], created_at: "2026-12-01T08:30:00Z" },
      ]),
    ),
    http.post(apiUrl("/threads/:id/read/"), ({ params }) => {
      calls.push(`read ${params.id}`);
      return HttpResponse.json(thread(String(params.id)));
    }),
    http.get(apiUrl("/threads/"), () =>
      HttpResponse.json(page([thread("T1", { unread: true }), thread("T2", { counterpart: { name: "Bilal", phone: null }, status: "closed", contacts_shared: true })])),
    ),
  );
  return calls;
}

const agent = () => ({ ...makeSession({ account: "agent", role: "agent", agentProfile: true }), timeZone: ZONE });
const renderInbox = (s = agent()) =>
  renderWithProviders(
    <ToastProvider>
      <InboxPage orgId={TEST_ORG_ID} />
    </ToastProvider>,
    { session: s, orgId: TEST_ORG_ID },
  );

describe("Inbox — conversations", () => {
  it("lists the people among my leads; opening puts their id in the URL; no axe violations", async () => {
    mockApi();
    const view = renderInbox();
    const list = await screen.findByRole("region", { name: "Conversations" });
    const rows = await within(list).findAllByRole("button", { name: /lead/ });
    expect(rows.map((r) => r.textContent)).toEqual([
      expect.stringContaining("Ali Khan"),
      expect.stringContaining("Hina"),
      expect.stringContaining("+92 300 9998888"),
    ]);
    expect(rows[0]).toHaveTextContent("+92 300 1112222 · 1 open lead");
    expect(rows[1]).toHaveTextContent("phone not shared · 2 open leads");
    expect(rows[2]).toHaveTextContent("No open lead");
    expect(screen.getByText("Choose a conversation")).toBeInTheDocument();
    expect(await axe(view.container)).toHaveNoViolations();
    fireEvent.click(rows[0]!);
    expect(mockReplace).toHaveBeenCalledWith("/w/org/inbox?open=U1", { scroll: false });
  });

  it("shows the person's conversation oldest first, who wrote each message, and earlier pages", async () => {
    const calls = mockApi();
    mockSearch = "open=U1";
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
    fireEvent.click(within(log).getByRole("button", { name: "Show earlier messages" }));
    expect(await within(log).findByText("Hello, I saw your listing.")).toBeInTheDocument();
    expect(calls).toContain("messages cursor-1");
    expect(within(log).queryByRole("button", { name: "Show earlier messages" })).not.toBeInTheDocument();
  });

  it("searches by name from two characters", async () => {
    const calls = mockApi();
    renderInbox();
    const box = await screen.findByRole("searchbox", { name: "Search by name or phone" });
    fireEvent.change(box, { target: { value: "h" } });
    fireEvent.change(box, { target: { value: "hin" } });
    await waitFor(() => expect(calls).toContain("contacts limit=30&offset=0&search=hin"));
    expect(calls.some((c) => c.includes("search=h&") || c.endsWith("search=h"))).toBe(false);
    const list = screen.getByRole("region", { name: "Conversations" });
    await waitFor(() => expect(within(list).queryByText("Ali Khan")).not.toBeInTheDocument());
    expect(within(list).getByText("Hina")).toBeInTheDocument();
  });
});

describe("Inbox — enquiries", () => {
  it("lists enquiries with unread first-class; opening an unread one marks it read; warnings and photos shown", async () => {
    const calls = mockApi();
    mockSearch = "tab=enquiries&open=T1";
    renderInbox();
    const list = await screen.findByRole("region", { name: "Conversations" });
    expect(await within(list).findByText("Name not shared yet")).toBeInTheDocument();
    expect(within(list).getByText("Closed")).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: /Enquiries/ })).toHaveTextContent("1");
    await waitFor(() => expect(calls).toContain("read T1"));
    const log = await screen.findByRole("log", { name: "Conversation" });
    expect(within(log).getByText("Contains a link · Asks for payment")).toBeInTheDocument();
    expect(within(log).getByText("2 photos")).toBeInTheDocument();
    expect(screen.getByText("Contact details stay hidden until both sides share them.")).toBeInTheDocument();
    // The list refetch after marking still says unread here (mock): no second POST for the same message.
    await new Promise((r) => setTimeout(r, 50));
    expect(calls.filter((c) => c === "read T1")).toHaveLength(1);
  });

  it("a viewer has no inbox", () => {
    renderInbox({ ...makeSession({ account: "developer", role: "viewer" }), timeZone: ZONE });
    expect(screen.getByText("You can't see the inbox")).toBeInTheDocument();
  });
});
