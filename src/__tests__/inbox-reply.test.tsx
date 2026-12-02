/**
 * FE-WA-002 replying (SCR-ORG-021/022) against backend shapes (pakpropai@0dc22d9:
 * LeadViewSet.send_message / suggest_replies, whatsapp TakeControlView / ReleaseControlView,
 * enquiries ThreadMessagesView POST / ThreadCloseView).
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ToastProvider } from "@/components/ui/Toast";
import { InboxPage, whatsappWindow, type Message, type Thread } from "@/features/inbox";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, page, server, setupMswServer } from "@/test/server";
import { TEST_ORG_ID, makeSession } from "@/test/fixtures";

let mockSearch = "";
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn() }),
  usePathname: () => "/w/org/inbox",
  useSearchParams: () => new URLSearchParams(mockSearch),
}));

setupMswServer();
beforeAll(() => {
  Element.prototype.scrollIntoView = jest.fn();
  Element.prototype.hasPointerCapture = jest.fn(() => false);
  Element.prototype.releasePointerCapture = jest.fn();
});
beforeEach(() => {
  mockSearch = "open=U1";
});

const HOUR = 3_600_000;
const ago = (h: number) => new Date(Date.now() - h * HOUR).toISOString();
const msg = (id: number, direction: "inbound" | "outbound", hoursAgo: number, extra: Partial<Message> = {}): Message => ({
  id, channel: "whatsapp", direction, author: direction === "inbound" ? "person" : "automated", sender_name: null,
  msg_type: "text", body: `m${id}`, has_media: false, lead_id: "L1", created_at: ago(hoursAgo), ...extra,
});

describe("whatsappWindow", () => {
  const now = Date.parse("2026-12-02T12:00:00Z");
  const at = (iso: string, direction: "inbound" | "outbound", channel = "whatsapp") =>
    ({ ...msg(1, direction, 0), created_at: iso, channel }) as Message;
  it("open for 24 h after the newest inbound WhatsApp message", () => {
    expect(whatsappWindow([at("2026-12-01T13:00:00Z", "inbound"), at("2026-12-02T11:00:00Z", "outbound")], false, now)).toEqual({
      state: "open",
      closesAt: "2026-12-02T13:00:00.000Z",
    });
  });
  it("closed after 24 h, or with no inbound WhatsApp message at all; web messages don't count", () => {
    expect(whatsappWindow([at("2026-12-01T11:00:00Z", "inbound")], false, now)).toEqual({ state: "closed" });
    expect(whatsappWindow([at("2026-12-02T11:00:00Z", "inbound", "web")], false, now)).toEqual({ state: "closed" });
    expect(whatsappWindow([], false, now)).toEqual({ state: "closed" });
  });
  it("unknown when only recent outbound messages are loaded and older pages exist; closed when the loaded ones are already old", () => {
    expect(whatsappWindow([at("2026-12-02T10:00:00Z", "outbound")], true, now)).toEqual({ state: "unknown" });
    expect(whatsappWindow([at("2026-11-30T10:00:00Z", "outbound")], true, now)).toEqual({ state: "closed" });
  });
});

type Opts = { messages?: Message[]; session?: string | null; withheld?: boolean; leads?: number };
function mockPerson({ messages = [msg(2, "inbound", 1)], session = "S1", withheld = false, leads = 1 }: Opts = {}) {
  const calls: Array<[string, unknown]> = [];
  const leadRows = Array.from({ length: leads }, (_, i) => ({
    id: `L${i + 1}`, status: "warm", stage: { name: i ? "Visit" : "New" }, score: 50, assigned_agent_name: null, intent: i ? "rent" : "buy",
  }));
  server.use(
    http.get(apiUrl("/leads/contacts/"), () =>
      HttpResponse.json({ organization: TEST_ORG_ID, count: 1, results: [{ id: "U1", name: "Ali Khan", phone: "+923001112222", contact_withheld: withheld, tags: [], leads, open_leads: leads, last_lead_at: ago(48), last_contacted_at: null }] }),
    ),
    http.get(apiUrl("/leads/contacts/U1/"), () =>
      HttpResponse.json({ id: "U1", name: "Ali Khan", phone: "+923001112222", contact_withheld: withheld, whatsapp: true, leads: leadRows }),
    ),
    http.get(apiUrl("/leads/contacts/U1/messages/"), () => HttpResponse.json({ results: [...messages].reverse(), next: null })),
    http.get(apiUrl("/leads/:id/"), ({ params }) =>
      HttpResponse.json({ id: params.id, contact_withheld: withheld, wa_session_id: withheld ? null : params.id === "L2" ? "S2" : session }),
    ),
    http.post(apiUrl("/leads/:id/send-message/"), async ({ params, request }) => {
      const body = (await request.json()) as { body: string };
      calls.push([`send ${params.id}`, body]);
      const delivered = !body.body.includes("fail");
      return HttpResponse.json({ id: "n1", direction: "outbound", channel: "whatsapp", body: body.body, sender_name: "Test User", wa_message_id: delivered ? "wamid.1" : "", created_at: ago(0) }, { status: 201 });
    }),
    http.post(apiUrl("/leads/:id/suggest-replies/"), () => HttpResponse.json({ suggestions: ["Yes, 5pm works.", "Shall I send the location?"] })),
    http.post(apiUrl("/whatsapp/sessions/:id/take-control/"), ({ params }) => {
      calls.push([`take ${params.id}`, null]);
      return HttpResponse.json({ conversation_mode: "AGENT_MANAGED", lock_ttl: 180 });
    }),
    http.post(apiUrl("/whatsapp/sessions/:id/release-control/"), ({ params }) => {
      calls.push([`release ${params.id}`, null]);
      return HttpResponse.json({ conversation_mode: "AI_MANAGED" });
    }),
  );
  return calls;
}

const agent = () => ({ ...makeSession({ account: "agent", role: "agent", agentProfile: true }), timeZone: "Asia/Karachi" });
const renderInbox = (s = agent()) =>
  renderWithProviders(
    <ToastProvider>
      <InboxPage orgId={TEST_ORG_ID} />
    </ToastProvider>,
    { session: s, orgId: TEST_ORG_ID },
  );
const box = () => screen.findByRole("textbox", { name: "WhatsApp reply" });

describe("WhatsApp reply", () => {
  it("take over first; send; a send WhatsApp refused is shown as not delivered; hand back; no axe violations", async () => {
    const calls = mockPerson();
    const view = renderInbox();
    expect(await box()).toBeDisabled();
    expect(screen.getByText("The AI assistant answers this chat unless someone takes over.")).toBeInTheDocument();
    expect(screen.getByText(/WhatsApp allows replies until/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Take over" }));
    await waitFor(() => expect(screen.getByRole("textbox", { name: "WhatsApp reply" })).toBeEnabled());
    expect(calls[0]).toEqual(["take S1", null]);
    expect(screen.getByText(/You're handling this chat/)).toBeInTheDocument();
    expect(await axe(view.container)).toHaveNoViolations();

    const input = screen.getByRole("textbox", { name: "WhatsApp reply" });
    fireEvent.change(input, { target: { value: "  See you at 5  " } });
    fireEvent.keyDown(input, { key: "Enter", ctrlKey: true });
    await waitFor(() => expect(calls).toContainEqual(["send L1", { body: "See you at 5" }]));
    await waitFor(() => expect(input).toHaveValue(""));
    expect(screen.queryByText("Saved, but WhatsApp didn't accept it")).not.toBeInTheDocument();

    fireEvent.change(input, { target: { value: "this will fail" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText("Saved, but WhatsApp didn't accept it")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Hand back to assistant" }));
    expect(await screen.findByText("Handed back. The AI assistant answers this chat again.")).toBeInTheDocument();
    expect(calls).toContainEqual(["release S1", null]);
    expect(screen.getByRole("textbox", { name: "WhatsApp reply" })).toBeDisabled();
  });

  it("suggested replies fill the composer for editing", async () => {
    mockPerson({ session: null });
    renderInbox();
    // No WhatsApp chat to take over: write straight away.
    expect(await box()).toBeEnabled();
    expect(screen.queryByRole("button", { name: "Take over" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Suggest replies" }));
    const chips = await screen.findByRole("group", { name: /Suggested replies/ });
    fireEvent.click(within(chips).getByRole("button", { name: "Shall I send the location?" }));
    expect(screen.getByRole("textbox", { name: "WhatsApp reply" })).toHaveValue("Shall I send the location?");
  });

  it("held by a teammate: says so; held by me already (409 with my id): mine", async () => {
    mockPerson();
    let holder = "someone-else";
    server.use(http.post(apiUrl("/whatsapp/sessions/:id/take-control/"), () => HttpResponse.json({ detail: "Session is held by another agent.", held_by: holder }, { status: 409 })));
    renderInbox();
    await box();
    fireEvent.click(screen.getByRole("button", { name: "Take over" }));
    expect(await screen.findByText("Someone else on your team is handling this chat.")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "WhatsApp reply" })).toBeDisabled();
    holder = "user-1";
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() => expect(screen.getByRole("textbox", { name: "WhatsApp reply" })).toBeEnabled());
  });

  it("hand back after the 180 s lock expired (403): takes the chat again, then releases", async () => {
    const calls = mockPerson();
    let refused = true;
    server.use(
      http.post(apiUrl("/whatsapp/sessions/:id/release-control/"), () => {
        calls.push(["release", null]);
        if (refused) {
          refused = false;
          return apiError(403, "permission_denied", "You do not hold the lock for this session.");
        }
        return HttpResponse.json({ conversation_mode: "AI_MANAGED" });
      }),
    );
    renderInbox();
    await box();
    fireEvent.click(screen.getByRole("button", { name: "Take over" }));
    fireEvent.click(await screen.findByRole("button", { name: "Hand back to assistant" }));
    expect(await screen.findByText("Handed back. The AI assistant answers this chat again.")).toBeInTheDocument();
    expect(calls.map((c) => c[0])).toEqual(["take S1", "release", "take S1", "release"]);
  });

  it("window closed (last message from them over 24 h ago): no free text", async () => {
    mockPerson({ messages: [msg(2, "inbound", 30), msg(3, "outbound", 29)], session: null });
    renderInbox();
    expect(await box()).toBeDisabled();
    expect(screen.getByText("The 24-hour WhatsApp window is closed")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Suggest replies" })).not.toBeInTheDocument();
  });

  it("several leads: pick which one the reply is for (its own WhatsApp session)", async () => {
    const calls = mockPerson({ leads: 2 });
    renderInbox();
    await box();
    const picker = screen.getByRole("combobox", { name: "Reply for lead" });
    expect(picker).toHaveTextContent("Buy · New");
    fireEvent.click(picker);
    fireEvent.click(await screen.findByRole("option", { name: "Rent · Visit" }));
    fireEvent.click(await screen.findByRole("button", { name: "Take over" }));
    await waitFor(() => expect(calls).toContainEqual(["take S2", null]));
  });

  it("withheld contact: no WhatsApp reply", async () => {
    mockPerson({ withheld: true });
    renderInbox();
    expect(await screen.findByText(/stopped sharing contact details/)).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "WhatsApp reply" })).not.toBeInTheDocument();
  });
});

const T = (extra: Partial<Thread> = {}): Thread => ({
  id: "T1", side: "responder", kind: "organization", status: "open", listing: "P1", subject: "Corner house",
  counterpart: { name: null, phone: null }, unread: false, contacts_shared: false, blocked: false,
  created_at: ago(5), last_message_at: ago(1), ...extra,
});

describe("Enquiry reply", () => {
  function mockThread(thread: Thread = T()) {
    const sent: Array<{ body: unknown; key: string | null }> = [];
    let current = thread;
    server.use(
      http.get(apiUrl("/threads/"), () => HttpResponse.json(page([current]))),
      http.get(apiUrl("/threads/T1/messages/"), () => HttpResponse.json([{ id: "t1", side: "user", body: "Is it available?", attachments: [], warnings: [], created_at: ago(1) }])),
      http.post(apiUrl("/threads/T1/messages/"), async ({ request }) => {
        sent.push({ body: await request.json(), key: request.headers.get("Idempotency-Key") });
        if (sent.length === 1) return apiError(429, "throttled", "Too many messages. Wait a moment.");
        return HttpResponse.json({ id: "t2", side: "responder", body: "Yes", attachments: [], warnings: [], created_at: ago(0) }, { status: 201 });
      }),
      http.post(apiUrl("/threads/T1/close/"), () => {
        current = { ...current, status: "closed" };
        return HttpResponse.json(current);
      }),
    );
    return sent;
  }

  it("replies with one idempotency key across a retry; closes after confirming", async () => {
    const sent = mockThread();
    mockSearch = "tab=enquiries&open=T1";
    renderInbox();
    const input = await screen.findByRole("textbox", { name: "Reply to enquiry" });
    fireEvent.change(input, { target: { value: "Yes, it is." } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText("Too many messages. Wait a moment.")).toBeInTheDocument();
    expect(input).toHaveValue("Yes, it is.");
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() => expect(input).toHaveValue(""));
    expect(sent).toHaveLength(2);
    expect(sent[0]!.body).toEqual({ body: "Yes, it is." });
    expect(sent[0]!.key).toBeTruthy();
    expect(sent[1]!.key).toBe(sent[0]!.key);

    fireEvent.click(screen.getByRole("button", { name: "Close enquiry" }));
    const dialog = await screen.findByRole("alertdialog").catch(() => screen.getAllByRole("dialog").at(-1)!);
    fireEvent.click(within(dialog).getByRole("button", { name: "Close enquiry" }));
    expect(await screen.findByText("This enquiry is closed. No more messages can be sent.")).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "Reply to enquiry" })).not.toBeInTheDocument();
  });

  it("closed or blocked threads are read-only", async () => {
    mockThread(T({ blocked: true }));
    mockSearch = "tab=enquiries&open=T1";
    renderInbox();
    expect(await screen.findByText("This conversation is blocked.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Close enquiry" })).toBeInTheDocument();
  });
});
