/**
 * FE-WA-002 replying (SCR-ORG-021/022) against backend shapes (pakpropai@b25ddb2:
 * LeadSerializer.conversation (FBG-016), LeadViewSet.send_message (Idempotency-Key, 409/502 —
 * FBG-060) / suggest_replies, whatsapp TakeControlView / ReleaseControlView,
 * enquiries ThreadMessagesView POST / ThreadCloseView).
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ToastProvider } from "@/components/ui/Toast";
import { fillBody, unsupported, type AgentTemplate } from "@/features/inbox/template-api";
import { InboxPage, whatsappWindow, type Message, type Thread } from "@/features/inbox";
import { orgKey } from "@/lib/api/query-keys";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";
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
  mockSearch = "wa=S1";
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

type Conv = { controller?: string; controlled_by?: { id: string; name: string | null } | null; window_hours?: number | null; opted_out?: boolean; handoff?: string | null };
type Opts = { messages?: Message[]; conversation?: Conv | null; withheld?: boolean };
function mockChat({ messages = [msg(2, "inbound", 1)], conversation = {}, withheld = false }: Opts = {}) {
  const calls: Array<[string, unknown]> = [];
  let state = conversation;
  const conv = () =>
    state === null
      ? null
      : {
          session_id: "S1",
          controller: state.controller ?? "ai",
          controlled_by: state.controlled_by ?? null,
          handoff_requested_at: state.handoff ? ago(0.5) : null,
          handoff_reason: state.handoff ?? null,
          window_expires_at: state.window_hours === null ? null : new Date(Date.now() + (state.window_hours ?? 20) * HOUR).toISOString(),
          window_open: (state.window_hours ?? 20) > 0,
          opted_out: state.opted_out ?? false,
        };
  server.use(
    http.get(apiUrl("/inbox/"), () =>
      HttpResponse.json({
        results: [{ kind: "whatsapp", id: "S1", lead_id: "L1", contact: { name: "Ali Khan", phone: "+923001112222", contact_withheld: withheld },
          assigned_agent: null, controller: "ai", controlled_by: null, needs_reply: true, handoff_requested_at: null,
          last_message: { direction: "in", preview: "hi", at: ago(1) }, unread_count: 0, window_expires_at: null, window_open: true, opted_out: false }],
        next_cursor: null,
      }),
    ),
    http.get(apiUrl("/leads/L1/messages/"), () => HttpResponse.json({ results: [...messages].reverse(), next: null })),
    http.get(apiUrl("/leads/L1/"), () => HttpResponse.json({ id: "L1", contact_withheld: withheld, wa_session_id: withheld ? null : "S1", conversation: withheld ? null : conv() })),
    http.post(apiUrl("/leads/:id/send-message/"), async ({ request }) => {
      const body = (await request.json()) as { body: string };
      calls.push(["send", { ...body, key: request.headers.get("Idempotency-Key") }]);
      if (body.body.includes("fail")) return apiError(502, "whatsapp.send_failed", "WhatsApp didn't accept the message. Nothing was sent; try again.");
      if (body.body.includes("late")) return apiError(409, "whatsapp.window_closed", "The 24-hour WhatsApp window is closed.");
      return HttpResponse.json({ id: "n1", direction: "outbound", channel: "whatsapp", body: body.body, sender_name: "Test User", wa_message_id: "wamid.1", created_at: ago(0) }, { status: 201 });
    }),
    http.post(apiUrl("/leads/:id/suggest-replies/"), () => HttpResponse.json({ suggestions: ["Yes, 5pm works.", "Shall I send the location?"] })),
    http.post(apiUrl("/whatsapp/sessions/:id/take-control/"), ({ params }) => {
      calls.push([`take ${params.id}`, null]);
      state = { ...state, controller: "agent", controlled_by: { id: "user-1", name: "Test User" }, handoff: null };
      return HttpResponse.json({ conversation_mode: "AGENT_MANAGED", lock_ttl: 180 });
    }),
    http.post(apiUrl("/whatsapp/sessions/:id/release-control/"), ({ params }) => {
      calls.push([`release ${params.id}`, null]);
      state = { ...state, controller: "ai", controlled_by: null };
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

describe("WhatsApp reply (FBG-016 conversation state)", () => {
  it("take over first; send with an Idempotency-Key; a refused send (502) keeps the text and retries with a new key; hand back; no axe violations", async () => {
    const calls = mockChat();
    const view = renderInbox();
    expect(await box()).toBeDisabled();
    expect(screen.getByText("The AI assistant answers this chat unless someone takes over.")).toBeInTheDocument();
    expect(screen.getByText(/WhatsApp allows replies until/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Take over" }));
    await waitFor(() => expect(screen.getByRole("textbox", { name: "WhatsApp reply" })).toBeEnabled());
    expect(calls[0]).toEqual(["take S1", null]);
    expect(await screen.findByText(/You're handling this chat/)).toBeInTheDocument();
    expect(await axe(view.container)).toHaveNoViolations();

    const input = screen.getByRole("textbox", { name: "WhatsApp reply" });
    fireEvent.change(input, { target: { value: "  See you at 5  " } });
    fireEvent.keyDown(input, { key: "Enter", ctrlKey: true });
    await waitFor(() => expect(calls.find((c) => c[0] === "send")?.[1]).toMatchObject({ body: "See you at 5", key: expect.any(String) }));
    await waitFor(() => expect(input).toHaveValue(""));

    fireEvent.change(input, { target: { value: "this will fail" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText("WhatsApp didn't accept the message")).toBeInTheDocument();
    expect(input).toHaveValue("this will fail");
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() => expect(calls.filter((c) => c[0] === "send")).toHaveLength(3));
    const keys = calls.filter((c) => c[0] === "send").map((c) => (c[1] as { key: string }).key);
    expect(new Set(keys).size).toBe(3);

    fireEvent.click(screen.getByRole("button", { name: "Hand back to assistant" }));
    expect(await screen.findByText("Handed back. The AI assistant answers this chat again.")).toBeInTheDocument();
    expect(calls).toContainEqual(["release S1", null]);
    expect(screen.getByRole("textbox", { name: "WhatsApp reply" })).toBeDisabled();
  });

  it("already mine on the server: write straight away; suggested replies fill the composer", async () => {
    mockChat({ conversation: { controller: "agent", controlled_by: { id: "user-1", name: "Test User" } } });
    renderInbox();
    await waitFor(async () => expect(await box()).toBeEnabled());
    expect(screen.getByRole("button", { name: "Hand back to assistant" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Suggest replies" }));
    const chips = await screen.findByRole("group", { name: /Suggested replies/ });
    fireEvent.click(within(chips).getByRole("button", { name: "Shall I send the location?" }));
    expect(screen.getByRole("textbox", { name: "WhatsApp reply" })).toHaveValue("Shall I send the location?");
  });

  it("a teammate handles it (named); a hand-off request is shown, its reason code in words", async () => {
    mockChat({ conversation: { controller: "agent", controlled_by: { id: "u9", name: "Bilal" } } });
    const view = renderInbox();
    expect(await screen.findByText("Bilal is handling this chat.")).toBeInTheDocument();
    expect(await box()).toBeDisabled();
    view.unmount();
    mockChat({ conversation: { handoff: "talk_to_agent" } });
    const again = renderInbox();
    expect(await screen.findByText("They asked for a person")).toBeInTheDocument();
    expect(screen.getByText("They asked to talk to someone from your team. Take over to answer.")).toBeInTheDocument();
    again.unmount();
    mockChat({ conversation: { handoff: "some_new_code" } });
    renderInbox();
    expect(await screen.findByText(/The assistant passed this conversation to your team/)).toBeInTheDocument();
    expect(screen.queryByText("some_new_code")).not.toBeInTheDocument();
  });

  it("held by a teammate on take over (409): says so; held by me already (409 with my id): mine", async () => {
    mockChat();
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
    const calls = mockChat({ conversation: { controller: "agent", controlled_by: { id: "user-1", name: "Test User" } } });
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
    fireEvent.click(await screen.findByRole("button", { name: "Hand back to assistant" }));
    expect(await screen.findByText("Handed back. The AI assistant answers this chat again.")).toBeInTheDocument();
    expect(calls.map((c) => c[0])).toEqual(["release", "take S1", "release"]);
  });

  it("window closed per the server: no free text; a 409 window_closed on send closes it too", async () => {
    mockChat({ conversation: { window_hours: -2 } });
    const view = renderInbox();
    expect(await box()).toBeDisabled();
    expect(await screen.findByText("The 24-hour WhatsApp window is closed")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Suggest replies" })).not.toBeInTheDocument();
    view.unmount();

    mockChat({ conversation: { controller: "agent", controlled_by: { id: "user-1", name: "Test User" } } });
    renderInbox();
    const input = await box();
    await waitFor(() => expect(input).toBeEnabled());
    fireEvent.change(input, { target: { value: "too late" } });
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    expect(await screen.findByText("The 24-hour WhatsApp window is closed")).toBeInTheDocument();
    expect(input).toBeDisabled();
  });

  it("no chat with our number, opted out, or withheld contact: no WhatsApp reply", async () => {
    const one = renderInbox.bind(null);
    mockChat({ conversation: null });
    let view = one();
    expect(await screen.findByText(/hasn't messaged your WhatsApp number yet/)).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "WhatsApp reply" })).not.toBeInTheDocument();
    view.unmount();
    mockChat({ conversation: { opted_out: true } });
    view = one();
    expect(await screen.findByText("This person asked not to receive WhatsApp messages.")).toBeInTheDocument();
    view.unmount();
    mockChat({ withheld: true });
    one();
    expect(await screen.findByText(/stopped sharing contact details/)).toBeInTheDocument();
    expect(screen.queryByRole("textbox", { name: "WhatsApp reply" })).not.toBeInTheDocument();
  });
});

const T = (extra: Partial<Thread> = {}): Thread => ({
  id: "T1", side: "responder", kind: "organization", status: "open", listing: "P1", subject: "Corner house",
  counterpart: { name: null, phone: null }, unread: false, sharing: false, contacts_shared: false, blocked: false,
  created_at: ago(5), last_message_at: ago(1), ...extra,
});

describe("UX-J7 hand-over", () => {
  it("after taking over, the reply box has the focus", async () => {
    mockChat({ conversation: { handoff: "talk_to_agent" } });
    renderInbox();
    await box();
    fireEvent.click(screen.getByRole("button", { name: "Take over" }));
    await waitFor(() => expect(screen.getByRole("textbox", { name: "WhatsApp reply" })).toHaveFocus());
  });

  it("the assistant takes back a chat this page took over (lock lapsed): says so, keeps the draft; taking over again sends it", async () => {
    const calls = mockChat();
    const view = renderInbox();
    await box();
    fireEvent.click(screen.getByRole("button", { name: "Take over" }));
    const input = await screen.findByRole("textbox", { name: "WhatsApp reply" });
    await waitFor(() => expect(input).toBeEnabled());
    fireEvent.change(input, { target: { value: "Let me check with the owner" } });

    // The backend hands the chat back to the assistant: the lead reads `ai` again.
    let lapsed = true;
    server.use(
      http.get(apiUrl("/leads/L1/"), () =>
        HttpResponse.json({ id: "L1", contact_withheld: false, wa_session_id: "S1", conversation: {
          session_id: "S1", controller: lapsed ? "ai" : "agent", controlled_by: lapsed ? null : { id: "user-1", name: "Test User" },
          handoff_requested_at: null, handoff_reason: null, window_expires_at: new Date(Date.now() + 20 * HOUR).toISOString(), window_open: true, opted_out: false } }),
      ),
      http.post(apiUrl("/whatsapp/sessions/:id/take-control/"), () => {
        lapsed = false;
        calls.push(["take again", null]);
        return HttpResponse.json({ conversation_mode: "AGENT_MANAGED", lock_ttl: 180 });
      }),
    );
    await view.queryClient.invalidateQueries({ queryKey: orgKey(TEST_ORG_ID, "leads", "detail", "L1") });
    expect(await screen.findByText("The assistant took this chat back")).toBeInTheDocument();
    expect(screen.queryByText(/You're handling this chat/)).not.toBeInTheDocument();
    expect(input).toBeDisabled();
    expect(input).toHaveValue("Let me check with the owner");
    expect(await axe(view.container)).toHaveNoViolations();

    fireEvent.click(screen.getByRole("button", { name: "Take over" }));
    await waitFor(() => expect(input).toBeEnabled());
    expect(screen.queryByText("The assistant took this chat back")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() => expect(calls.find((c) => c[0] === "send")?.[1]).toMatchObject({ body: "Let me check with the owner" }));
  });

  it("a manager takes over a chat this page held: says so, the draft stays", async () => {
    mockChat({ conversation: { controller: "agent", controlled_by: { id: "user-1", name: "Test User" } } });
    const view = renderInbox();
    const input = await box();
    await waitFor(() => expect(input).toBeEnabled());
    fireEvent.change(input, { target: { value: "draft" } });
    server.use(
      http.get(apiUrl("/leads/L1/"), () =>
        HttpResponse.json({ id: "L1", contact_withheld: false, wa_session_id: "S1", conversation: {
          session_id: "S1", controller: "agent", controlled_by: { id: "u9", name: "Bilal" }, handoff_requested_at: null, handoff_reason: null,
          window_expires_at: new Date(Date.now() + 20 * HOUR).toISOString(), window_open: true, opted_out: false } }),
      ),
    );
    await view.queryClient.invalidateQueries({ queryKey: orgKey(TEST_ORG_ID, "leads", "detail", "L1") });
    expect(await screen.findByText("Someone else took over this chat")).toBeInTheDocument();
    expect(screen.getByText("Bilal is handling this chat.")).toBeInTheDocument();
    expect(input).toHaveValue("draft");
  });

  it("UX-AUD-017: a manager takes a chat from the teammate handling it, after confirming (force); accessible", async () => {
    const calls = mockChat({ conversation: { controller: "agent", controlled_by: { id: "u9", name: "Bilal" } } });
    let body: unknown = null;
    server.use(
      http.post(apiUrl("/whatsapp/sessions/:id/take-control/"), async ({ request }) => {
        body = await request.json();
        calls.push(["take forced", null]);
        return HttpResponse.json({ conversation_mode: "AGENT_MANAGED", lock_ttl: 180 });
      }),
    );
    const view = renderInbox({ ...makeSession({ account: "developer", role: "team_manager" }), timeZone: "Asia/Karachi" });
    expect(await screen.findByText("Bilal is handling this chat.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Take over from Bilal" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Take over from Bilal?")).toBeInTheDocument();
    expect(within(dialog).getByText(/Their reply box locks/)).toBeInTheDocument();
    expect(await axe(view.container)).toHaveNoViolations();
    expect(calls).not.toContainEqual(["take forced", null]);
    fireEvent.click(within(dialog).getByRole("button", { name: "Take over" }));
    await waitFor(() => expect(body).toEqual({ force: true }));
    await waitFor(() => expect(screen.getByRole("textbox", { name: "WhatsApp reply" })).toBeEnabled());
  });

  it("UX-AUD-017: not for agents or sales managers: they can only try again", async () => {
    mockChat({ conversation: { controller: "agent", controlled_by: { id: "u9", name: "Bilal" } } });
    const view = renderInbox();
    expect(await screen.findByText("Bilal is handling this chat.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Take over from/ })).not.toBeInTheDocument();
    view.unmount();
    mockChat({ conversation: { controller: "agent", controlled_by: { id: "u9", name: "Bilal" } } });
    renderInbox({ ...makeSession({ account: "developer", role: "sales_manager" }), timeZone: "Asia/Karachi" });
    expect(await screen.findByText("Bilal is handling this chat.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Take over from/ })).not.toBeInTheDocument();
  });

  it("handing back is no loss: no warning, and it still says handed back", async () => {
    mockChat({ conversation: { controller: "agent", controlled_by: { id: "user-1", name: "Test User" } } });
    renderInbox();
    fireEvent.click(await screen.findByRole("button", { name: "Hand back to assistant" }));
    expect(await screen.findByText("Handed back. The AI assistant answers this chat again.")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", { name: "Take over" })).toBeInTheDocument());
    expect(screen.queryByText("The assistant took this chat back")).not.toBeInTheDocument();
  });

  it("a row whose person asked for someone says so instead of \"Needs reply\"", async () => {
    mockChat();
    server.use(
      http.get(apiUrl("/inbox/"), () =>
        HttpResponse.json({
          results: [{ kind: "whatsapp", id: "S1", lead_id: "L1", contact: { name: "Ali Khan", phone: "+923001112222", contact_withheld: false },
            assigned_agent: null, controller: "ai", controlled_by: null, needs_reply: true, handoff_requested_at: ago(0.2),
            last_message: { direction: "in", preview: "a person please", at: ago(0.2) }, unread_count: 0, window_expires_at: null, window_open: true, opted_out: false }],
          next_cursor: null,
        }),
      ),
    );
    renderInbox();
    const row = await screen.findByRole("button", { name: /Ali Khan/ });
    expect(within(row).getByText("Asked for a person")).toBeInTheDocument();
    expect(within(row).queryByText("Needs reply")).not.toBeInTheDocument();
  });
});

describe("Enquiry reply", () => {
  function mockThread(thread: Thread = T()) {
    const sent: Array<{ body: unknown; key: string | null }> = [];
    let current = thread;
    server.use(
      http.get(apiUrl("/inbox/"), () => HttpResponse.json({ results: [], next_cursor: null })),
      http.get(apiUrl("/threads/T1/"), () => HttpResponse.json(current)),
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
    mockSearch = "thread=T1";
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
    mockSearch = "thread=T1";
    renderInbox();
    expect(await screen.findByText("This conversation is blocked.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Close enquiry" })).toBeInTheDocument();
  });

  it("FE-WA-005: shares contact details after confirming; then the person's number shows and photos can be sent", async () => {
    let current = T();
    const posts: Array<{ type: string | null; key: string | null }> = [];
    const shares: unknown[] = [];
    mockThread();
    server.use(
      http.get(apiUrl("/threads/T1/"), () => HttpResponse.json(current)),
      http.post(apiUrl("/threads/T1/sharing/"), async ({ request }) => {
        const { share } = (await request.json()) as { share: boolean };
        shares.push(share);
        current = T({ sharing: share, contacts_shared: share, counterpart: share ? { name: "Ali Khan", phone: "+923001112222" } : { name: null, phone: null } });
        return HttpResponse.json(current);
      }),
      http.post(apiUrl("/threads/T1/messages/"), ({ request }) => {
        posts.push({ type: request.headers.get("content-type"), key: request.headers.get("Idempotency-Key") });
        return HttpResponse.json({ id: "t2", side: "responder", body: "[photo]", attachments: [], warnings: [], created_at: ago(0) }, { status: 201 });
      }),
    );
    mockSearch = "thread=T1";
    renderInbox();
    expect(await screen.findByText("Photos can be sent once you both share contact details.")).toBeInTheDocument();
    fireEvent.click(await screen.findByRole("button", { name: "Share contact details" }));
    const dialog = await screen.findByRole("dialog", { name: "Share your contact details?" });
    expect(shares).toEqual([]);
    fireEvent.click(within(dialog).getByRole("button", { name: "Share" }));
    expect(await screen.findByText("You both share contact details.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /300/ })).toHaveAttribute("href", "tel:+923001112222");

    const picker = document.querySelector<HTMLInputElement>('input[type="file"]')!;
    fireEvent.change(picker, { target: { files: [new File(["x"], "notes.pdf", { type: "application/pdf" })] } });
    expect(await screen.findByText("Only JPEG, PNG or WebP photos can be sent.")).toBeInTheDocument();
    fireEvent.change(picker, { target: { files: [new File(["x"], "plan.png", { type: "image/png" })] } });
    expect(await screen.findByText("plan.png")).toBeInTheDocument();
    // A photo alone is a message.
    fireEvent.click(screen.getByRole("button", { name: "Send" }));
    await waitFor(() => expect(screen.queryByText("plan.png")).not.toBeInTheDocument());
    expect(posts).toHaveLength(1);
    expect(posts[0]!.type).toMatch(/multipart\/form-data/);
    expect(posts[0]!.key).toBeTruthy();

    fireEvent.click(screen.getByRole("button", { name: "Stop sharing" }));
    expect(await screen.findByRole("button", { name: "Share contact details" })).toBeInTheDocument();
    expect(shares).toEqual([true, false]);
  });

  it("FE-WA-005: a photo hidden until both share says so; blocking closes, unblocking is offered; reporting asks why", async () => {
    let current = T();
    const calls: string[] = [];
    let reported: unknown;
    mockThread();
    server.use(
      http.get(apiUrl("/threads/T1/"), () => HttpResponse.json(current)),
      http.get(apiUrl("/threads/T1/messages/"), () => HttpResponse.json([{ id: "t1", side: "user", body: "[photo]", attachments: [], warnings: [], created_at: ago(1) }])),
      http.post(apiUrl("/threads/T1/block/"), () => {
        calls.push("block");
        current = T({ status: "closed", blocked: true });
        return HttpResponse.json(current);
      }),
      http.delete(apiUrl("/threads/T1/block/"), () => {
        calls.push("unblock");
        current = T({ status: "closed" });
        return HttpResponse.json(current);
      }),
      http.post(apiUrl("/threads/T1/report/"), async ({ request }) => {
        reported = await request.json();
        return new HttpResponse(null, { status: 202 });
      }),
    );
    mockSearch = "thread=T1";
    renderInbox();
    expect(await screen.findByText("Photo. It shows while you both share contact details.")).toBeInTheDocument();
    const menu = async (item: string) => {
      fireEvent.keyDown(await screen.findByRole("button", { name: "More actions" }), { key: "Enter" });
      fireEvent.click(await screen.findByRole("menuitem", { name: item }));
    };
    await menu("Report");
    let dialog = await screen.findByRole("dialog", { name: "Report this conversation" });
    expect(within(dialog).getByText(/The other person isn't told/)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Send report" }));
    expect(await within(dialog).findByText("Choose a reason.", { selector: "p" })).toBeInTheDocument();
    expect(reported).toBeUndefined();
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());

    await menu("Block person");
    dialog = await screen.findByRole("dialog", { name: "Block this person?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Block" }));
    expect(await screen.findByText("This conversation is blocked.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Share contact details" })).not.toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    await menu("Unblock");
    dialog = await screen.findByRole("dialog", { name: "Unblock this person?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Unblock" }));
    expect(await screen.findByText("This enquiry is closed. No more messages can be sent.")).toBeInTheDocument();
    expect(calls).toEqual(["block", "unblock"]);
  });
});

describe("templates (FE-WA-003, FE-CRM-014)", () => {
  const D = (text: string, extra: AgentTemplate["components"] = [], over: Partial<AgentTemplate> = {}): AgentTemplate => ({
    name: "follow_up",
    language: "en_US",
    category: "UTILITY",
    body: text,
    value_count: new Set([...text.matchAll(/\{\{\s*(\d+)\s*\}\}/g)].map((m) => m[1])).size,
    components: [{ type: "BODY", text }, ...extra],
    ...over,
  });
  const owner = () => ({ ...makeSession({ account: "developer", role: "owner" }), timeZone: "Asia/Karachi" });

  it("reads the blanks, fills the preview, refuses what can't be sent", () => {
    const d = D("Hi {{1}}, about {{2}}. Bye {{1}}");
    expect(fillBody(d, ["Ali", " "])).toBe("Hi Ali, about {{2}}. Bye Ali");
    expect(unsupported(d)).toBe(false);
    expect(unsupported(D("Hi {{name}}"))).toBe(true);
    expect(unsupported(D("Hi", [{ type: "HEADER", format: "IMAGE" }]))).toBe(true);
    expect(unsupported(D("Hi", [{ type: "BUTTONS", buttons: [{ url: "https://x/{{1}}" }] }]))).toBe(true);
    expect(unsupported(D("Hi", [], { value_count: 11 }))).toBe(true);
  });

  const LIST = [
    D("Hi {{1}}, still looking?"),
    D("Price changed: {{1}} now {{2}}", [], { name: "price_change", language: "en" }),
    D("السلام علیکم {{1}}", [], { name: "price_change", language: "ur" }),
  ];
  function mockTemplates(answer: () => Response = () => HttpResponse.json({ message_id: "m9", status: "queued" }, { status: 201 }), list: AgentTemplate[] = LIST) {
    const sent: Array<{ body: unknown; key: string | null }> = [];
    let reads = 0;
    server.use(
      http.get(apiUrl("/whatsapp/templates/"), () => ((reads += 1), HttpResponse.json({ results: list }))),
      http.post(apiUrl("/leads/L1/send-template/"), async ({ request }) => {
        sent.push({ body: await request.json(), key: request.headers.get("Idempotency-Key") });
        return answer();
      }),
    );
    return Object.assign(sent, { reads: () => reads });
  }
  const open = async () => {
    fireEvent.click(await screen.findByRole("button", { name: "Send a template" }));
    return screen.findByRole("dialog");
  };

  it("owner: preview, every blank needed; the same message keeps its key, a changed one gets a new key; accessible", async () => {
    mockChat({ conversation: { window_hours: -2 } });
    let fail = true;
    const sent = mockTemplates(() => (fail ? apiError(500, "server_error", "x") : HttpResponse.json({ message_id: "m9", status: "queued" }, { status: 201 })));
    renderInbox(owner());
    const dialog = await open();
    const button = await within(dialog).findByRole("button", { name: "Send template" });
    expect(within(dialog).getByText("Hi {{1}}, still looking?")).toBeInTheDocument();
    expect(button).toBeDisabled();
    expect(await axe(dialog)).toHaveNoViolations();
    const value = within(dialog).getByLabelText("Value 1");
    fireEvent.change(value, { target: { value: " Ali " } });
    expect(within(dialog).getByText("Hi Ali, still looking?")).toBeInTheDocument();
    fireEvent.click(button);
    expect(await within(dialog).findByText("Template not sent")).toBeInTheDocument();
    fireEvent.click(button);
    await waitFor(() => expect(sent).toHaveLength(2));
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.change(value, { target: { value: "Sara" } });
    fail = false;
    fireEvent.click(button);
    expect(await screen.findByText("Template waiting to send")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(sent[0]!.body).toEqual({ template_name: "follow_up", language: "en_US", variables: ["Ali"] });
    expect(sent[1]!.key).toBe(sent[0]!.key);
    expect(sent[2]!.key).not.toBe(sent[0]!.key);
  });

  it("agent: the same list and preview as owners (FBG-091); languages of one template; refusals in words", async () => {
    mockChat({ conversation: { window_hours: -2 } });
    const sent = mockTemplates(() => apiError(429, "whatsapp.rate_limited", "Too many templates this hour."));
    renderInbox();
    const dialog = await open();
    expect(await within(dialog).findByText("Hi {{1}}, still looking?")).toBeInTheDocument();
    expect(within(dialog).queryByRole("combobox", { name: "Language" })).not.toBeInTheDocument(); // one language
    fireEvent.click(within(dialog).getByRole("combobox", { name: "Template" }));
    fireEvent.click(await screen.findByRole("option", { name: "price change" }));
    expect(within(dialog).getByRole("combobox", { name: "Language" })).toBeInTheDocument();
    expect(within(dialog).getByText("Price changed: {{1}} now {{2}}")).toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText("Value 1"), { target: { value: "DHA house" } });
    expect(within(dialog).getByRole("button", { name: "Send template" })).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText("Value 2"), { target: { value: "PKR 3 crore" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Send template" }));
    expect(await within(dialog).findByText(/20 templates this hour/)).toBeInTheDocument();
    expect(sent[0]!.body).toEqual({ template_name: "price_change", language: "en", variables: ["DHA house", "PKR 3 crore"] });
  });

  it("a template that changed at Meta: says so and reads the list again", async () => {
    mockChat({ conversation: { window_hours: -2 } });
    const sent = mockTemplates(() => apiError(400, "whatsapp.template_values", "follow_up needs 2 value(s)."));
    renderInbox();
    const dialog = await open();
    fireEvent.change(await within(dialog).findByLabelText("Value 1"), { target: { value: "Ali" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Send template" }));
    expect(await within(dialog).findByText(/changed at Meta/)).toBeInTheDocument();
    await waitFor(() => expect(sent.reads()).toBe(2));
  });

  it("no templates set up: says so; offered with no chat, not after opting out or while the window is open", async () => {
    mockChat({ conversation: null });
    mockTemplates(undefined, []);
    const a = renderInbox();
    expect(await within(await open()).findByText(/No templates to send yet/)).toBeInTheDocument();
    a.unmount();
    mockChat({ conversation: { opted_out: true } });
    const b = renderInbox();
    await screen.findByText("This person asked not to receive WhatsApp messages.");
    expect(screen.queryByRole("button", { name: "Send a template" })).not.toBeInTheDocument();
    b.unmount();
    mockChat();
    renderInbox();
    await box();
    expect(screen.queryByRole("button", { name: "Send a template" })).not.toBeInTheDocument();
  });

  it("a sent template shows its name and values in the chat", async () => {
    mockChat({ messages: [msg(3, "outbound", 1, { author: "team", msg_type: "template", body: "[template] follow_up: Ali" })] });
    renderInbox();
    expect(await screen.findByText("follow_up: Ali")).toBeInTheDocument();
    expect(screen.getByText("Template")).toBeInTheDocument();
  });
});

describe("send a listing (FE-WA-004)", () => {
  const mine = { controller: "agent", controlled_by: { id: "user-1", name: "Test User" } };
  const row = (id: string, title: string, extra = {}) => ({ id, ref_no: `R-${id}`, title, city: "Lahore", location: "DHA", price: 5_000_000, currency: "PKR", price_type: "total", price_on_request: false, primary_image: null, status: "published", ...extra });
  function mockListings(answer: () => Response = () => HttpResponse.json({ message_id: "m9", status: "queued" }, { status: 201 })) {
    const sent: Array<{ body: unknown; key: string | null }> = [];
    const asked: string[] = [];
    server.use(
      http.get(apiUrl("/properties/"), ({ request }) => {
        const p = new URL(request.url).searchParams;
        asked.push(`${p.get("status")}|${p.get("search") ?? ""}`);
        const rows = [row("P1", "Corner house"), row("P2", "Quiet flat", { price_on_request: true })];
        return HttpResponse.json({ count: 2, next: null, previous: null, results: p.get("search") ? rows.slice(1) : rows });
      }),
      http.get(apiUrl("/leads/L1/listings/"), () =>
        HttpResponse.json([
          { id: "k1", property_id: "P1", note: "", added_by_name: null, created_at: ago(3), listing: row("P1", "Corner house"), status: "published" },
          { id: "k2", property_id: "P9", note: "", added_by_name: null, created_at: ago(3), listing: null, status: "archived" },
        ]),
      ),
      http.post(apiUrl("/leads/L1/send-listing/"), async ({ request }) => {
        sent.push({ body: await request.json(), key: request.headers.get("Idempotency-Key") });
        return answer();
      }),
    );
    return { sent, asked };
  }
  const open = async () => {
    fireEvent.click(await screen.findByRole("button", { name: "Send a listing" }));
    return screen.findByRole("dialog", { name: "Send a listing on WhatsApp" });
  };
  const choose = async (dialog: HTMLElement, name: RegExp) => {
    fireEvent.click(within(dialog).getByRole("combobox", { name: "Listing" }));
    fireEvent.click(await screen.findByRole("option", { name }));
  };

  it("kept listings first, live ones only, note above; a failed try keeps its key; accessible", async () => {
    mockChat({ conversation: mine });
    let fail = true;
    const { sent, asked } = mockListings(() => (fail ? apiError(500, "server_error", "x") : HttpResponse.json({ message_id: "m9", status: "queued" }, { status: 201 })));
    renderInbox();
    const dialog = await open();
    const button = within(dialog).getByRole("button", { name: "Send listing" });
    expect(button).toBeDisabled();
    fireEvent.click(within(dialog).getByRole("combobox", { name: "Listing" }));
    await screen.findByRole("option", { name: /Quiet flat/ });
    const options = screen.getAllByRole("option").map((o) => o.textContent);
    expect(options).toHaveLength(2); // the hidden kept listing isn't offered, the kept one isn't repeated
    expect(options[0]).toMatch(/Corner house.*Kept for this lead/);
    expect(asked[0]).toBe("published,under_offer|");
    fireEvent.click(screen.getByRole("option", { name: /Corner house/ }));
    expect(await axe(dialog)).toHaveNoViolations();
    fireEvent.change(within(dialog).getByLabelText(/Note/), { target: { value: " For Saturday " } });
    fireEvent.click(button);
    expect(await within(dialog).findByText("Listing not sent")).toBeInTheDocument();
    fail = false;
    fireEvent.click(button);
    expect(await screen.findByText("Listing waiting to send")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(sent[0]!.body).toEqual({ property_id: "P1", note: "For Saturday" });
    expect(sent[0]!.key).toBeTruthy();
    expect(sent[1]!.key).toBe(sent[0]!.key);
  });

  it("searches on the server; warns when the price is on request; refusals in words", async () => {
    mockChat({ conversation: mine });
    let answer = () => apiError(409, "whatsapp.window_closed", "x");
    const { sent, asked } = mockListings(() => answer());
    renderInbox();
    const dialog = await open();
    fireEvent.click(within(dialog).getByRole("combobox", { name: "Listing" }));
    fireEvent.change(await screen.findByPlaceholderText("Search by title or reference"), { target: { value: "quiet" } });
    await waitFor(() => expect(asked).toContain("published,under_offer|quiet"));
    await waitFor(() => expect(screen.getAllByRole("option")).toHaveLength(1));
    fireEvent.click(screen.getByRole("option", { name: /Quiet flat/ }));
    // FBG-169: the message says so too, and never the price.
    expect(within(dialog).getByText("Price on request")).toBeInTheDocument();
    expect(within(dialog).queryByText(/50,00,000|5,000,000/)).not.toBeInTheDocument();
    const button = within(dialog).getByRole("button", { name: "Send listing" });
    fireEvent.click(button);
    expect(await within(dialog).findByText(/24-hour WhatsApp window is closed/)).toBeInTheDocument();
    expect(sent[0]!.body).toEqual({ property_id: "P2" });
    answer = () => apiError(404, "not_found", "Listing not found or not live.");
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
    expect(await within(dialog).findByText(/isn't live any more/)).toBeInTheDocument();
    answer = () => apiError(409, "whatsapp.not_configured", "x");
    await waitFor(() => expect(button).toBeEnabled());
    fireEvent.click(button);
    expect(await within(dialog).findByText(/WhatsApp number isn't connected/)).toBeInTheDocument();
    await choose(dialog, /Corner house/);
    expect(within(dialog).queryByText("Listing not sent")).not.toBeInTheDocument();
  });

  it("offered only to the person who took the chat over, inside the window", async () => {
    mockListings();
    mockChat();
    const view = renderInbox();
    await screen.findByRole("button", { name: "Take over" });
    expect(screen.queryByRole("button", { name: "Send a listing" })).not.toBeInTheDocument();
    view.unmount();
    mockChat({ conversation: { ...mine, window_hours: -2 } });
    renderInbox();
    await screen.findByText("The 24-hour WhatsApp window is closed");
    expect(screen.queryByRole("button", { name: "Send a listing" })).not.toBeInTheDocument();
  });
});
