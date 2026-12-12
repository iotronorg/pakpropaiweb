/**
 * FE-AI-007 Live suggestions in a chat the person has taken over (ws/agent/copilot/session/{id}/, pakpropai@6b40a04).
 */
import { act, fireEvent, screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ToastProvider } from "@/components/ui/Toast";
import { WhatsAppReply, type ReplyLead } from "@/features/inbox";
import { readUpdate } from "@/features/inbox/copilot";
import { RealtimeProvider } from "@/lib/realtime/react";
import { renderWithProviders } from "@/test/render";
import { apiUrl, server, setupMswServer } from "@/test/server";
import { TEST_ORG_ID, makeSession } from "@/test/fixtures";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn() }),
  usePathname: () => "/w/org/inbox",
  useSearchParams: () => new URLSearchParams(),
}));

class FakeSocket {
  static all: FakeSocket[] = [];
  readyState = 0;
  closed = false;
  onopen: (() => void) | null = null;
  onclose: ((e: { code: number }) => void) | null = null;
  onmessage: ((e: { data: string }) => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(public url: string) {
    FakeSocket.all.push(this);
  }
  send() {}
  close() {
    this.closed = true;
  }
  open() {
    this.readyState = 1;
    this.onopen?.();
  }
  emit(data: unknown) {
    this.onmessage?.({ data: JSON.stringify(data) });
  }
  drop() {
    this.onclose?.({ code: 1006 });
  }
}
const copilots = () => FakeSocket.all.filter((s) => s.url.includes("/copilot/"));
const copilot = () => copilots().at(-1)!;

// The real check (an API call) is covered in session-expired.test.tsx; here it answers at once.
jest.mock("@/lib/realtime/session", () => ({ ensureSignedIn: jest.fn(() => Promise.resolve()) }));

setupMswServer();
const realWs = globalThis.WebSocket;
beforeEach(() => {
  FakeSocket.all = [];
  process.env.NEXT_PUBLIC_REALTIME = "on";
  (globalThis as { WebSocket: unknown }).WebSocket = FakeSocket;
});
afterEach(() => {
  jest.useRealTimers();
  process.env.NEXT_PUBLIC_REALTIME = "off";
  globalThis.WebSocket = realWs;
});

const lead = (mine = true): ReplyLead => ({
  id: "L1", wa_session_id: "S1", contact_withheld: false,
  conversation: {
    session_id: "S1", controller: mine ? "agent" : "ai", controlled_by: mine ? { id: "user-1", name: "Test User" } : null,
    window_expires_at: new Date(Date.now() + 3_600_000).toISOString(), window_open: true, opted_out: false, handoff_requested_at: null, handoff_reason: null,
  },
});
const mount = (l = lead()) =>
  renderWithProviders(
    <ToastProvider>
      <RealtimeProvider orgId={TEST_ORG_ID}>
        <WhatsAppReply orgId={TEST_ORG_ID} lead={l} messages={[]} hasOlder={false} loading={false} />
      </RealtimeProvider>
    </ToastProvider>,
    { session: makeSession({ account: "agent", role: "agent", agentProfile: true }), orgId: TEST_ORG_ID },
  );
const start = () => fireEvent.click(screen.getByRole("button", { name: "Live suggestions" }));
const panel = () => screen.getByRole("region", { name: "Live suggestions" });
const UPDATE = {
  type: "copilot_update",
  recommendations: [
    { id: "r1", type: "inventory_card", payload: { property_id: "p1", title: "Corner house", price: 1 } },
    { id: "r2", type: "ai_response", payload: { suggested_reply: "Yes, it is still available.", confidence: 0.8 } },
    { id: "r3", type: "tax_sheet", payload: { wht_amount: 750000, effective_rate: 0.03 } },
  ],
};

it("reads an update, leaving out what it doesn't know", () => {
  expect(readUpdate(JSON.stringify(UPDATE))).toEqual({ replies: ["Yes, it is still available."], listings: [{ id: "p1", title: "Corner house" }], matched: false });
  expect(readUpdate(JSON.stringify({ type: "copilot_update", recommendations: [null, 3, { type: "ai_response", payload: null }] }))).toEqual({ replies: [], listings: [], matched: false });
  // Backend s51 (FBG-153): alternatives are replies too; cards matching the chat's search say so.
  const s51 = {
    type: "copilot_update",
    recommendations: [
      { id: "r1", type: "ai_response", payload: { suggested_reply: "Yes, Saturday works.", alternatives: ["Would Sunday suit you?", "Yes, Saturday works.", ""], confidence: 0.8 } },
      { id: "r2", type: "inventory_card", payload: { property_id: "p9", title: "3-bed, DHA", basis: "conversation_search", reasons: ["Within budget"] } },
    ],
  };
  expect(readUpdate(JSON.stringify(s51))).toEqual({ replies: ["Yes, Saturday works.", "Would Sunday suit you?"], listings: [{ id: "p9", title: "3-bed, DHA" }], matched: true });
  for (const x of ["not json", "null", JSON.stringify({ type: "other" }), JSON.stringify({ type: "copilot_update" })]) expect(readUpdate(x)).toBeNull();
});

it("isn't offered until the chat is taken over, and connects only while the panel is open", () => {
  const first = mount(lead(false));
  expect(screen.queryByRole("button", { name: "Live suggestions" })).toBeNull();
  first.unmount();
  const { unmount } = mount();
  expect(copilots()).toHaveLength(0);
  start();
  expect(copilot().url).toMatch(/\/ws\/agent\/copilot\/session\/S1\/$/);
  fireEvent.click(screen.getByRole("button", { name: "Hide live suggestions" }));
  expect(copilot().closed).toBe(true);
  start();
  expect(copilots()).toHaveLength(2);
  unmount();
  expect(copilot().closed).toBe(true);
});

it("listens, prepares when they write, then shows suggestions; a reply goes to the composer, not to the client", async () => {
  let sent = 0;
  server.use(http.post(apiUrl("/leads/:id/send-message/"), () => ((sent += 1), HttpResponse.json({}, { status: 201 }))));
  const { container } = mount();
  start();
  expect(within(panel()).getByRole("status")).toHaveTextContent("Connecting");
  act(() => copilot().open());
  expect(within(panel()).getByRole("status")).toHaveTextContent("Listening");

  const room = FakeSocket.all.find((s) => s.url.includes("/ws/agent/org/"))!;
  act(() => {
    room.open();
    room.emit({ type: "message.inbound", org_id: TEST_ORG_ID, data: { session_id: "another", lead_id: "L2" } });
  });
  expect(within(panel()).getByRole("status")).toHaveTextContent("Listening");
  act(() => room.emit({ type: "message.inbound", org_id: TEST_ORG_ID, data: { session_id: "S1", lead_id: "L1" } }));
  expect(within(panel()).getByRole("status")).toHaveTextContent("Preparing suggestions");

  act(() => copilot().emit(UPDATE));
  expect(within(panel()).getByRole("status")).toHaveTextContent("Suggestions for their last message");
  expect(within(panel()).getByRole("link", { name: /Corner house/ })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/listings/p1`);
  expect(panel()).not.toHaveTextContent("750");
  expect(await axe(container)).toHaveNoViolations();

  fireEvent.click(within(panel()).getByRole("button", { name: "Put in the reply" }));
  const box = screen.getByRole("textbox", { name: "WhatsApp reply" });
  expect(box).toHaveValue("Yes, it is still available.");
  expect(box).toHaveFocus();
  expect(sent).toBe(0);

  // The next message's suggestions replace these; none is said so.
  act(() => copilot().emit({ type: "copilot_update", recommendations: [] }));
  expect(within(panel()).getByRole("status")).toHaveTextContent("Nothing to suggest");
  expect(within(panel()).queryByRole("button", { name: "Put in the reply" })).toBeNull();
});

it("stops waiting when nothing comes", () => {
  jest.useFakeTimers();
  mount();
  start();
  const room = FakeSocket.all.find((s) => s.url.includes("/ws/agent/org/"))!;
  act(() => {
    copilot().open();
    room.open();
    room.emit({ type: "message.inbound", org_id: TEST_ORG_ID, data: { session_id: "S1" } });
  });
  expect(within(panel()).getByRole("status")).toHaveTextContent("Preparing");
  act(() => void jest.advanceTimersByTime(30_000));
  expect(within(panel()).getByRole("status")).toHaveTextContent("Listening");
});

it("reconnects after a drop (checking the sign-in first), gives up when refused, and tries again when asked", async () => {
  jest.useFakeTimers();
  mount();
  start();
  act(() => copilot().open());
  act(() => void jest.advanceTimersByTime(11_000));
  act(() => copilot().drop());
  expect(within(panel()).getByRole("status")).toHaveTextContent("Reconnecting");
  // Three more refusals in a row.
  for (let n = 2; n <= 4; n++) {
    await act(async () => void jest.advanceTimersByTime(30_000));
    expect(copilots()).toHaveLength(n);
    act(() => copilot().drop());
  }
  expect(within(panel()).getByRole("status")).toHaveTextContent("aren't available");
  act(() => void jest.advanceTimersByTime(120_000));
  expect(copilots()).toHaveLength(4);
  fireEvent.click(within(panel()).getByRole("button", { name: "Try again" }));
  expect(copilots()).toHaveLength(5);
  act(() => copilot().open());
  expect(within(panel()).getByRole("status")).toHaveTextContent("Listening");
});
