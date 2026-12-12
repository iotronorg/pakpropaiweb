/**
 * FE-FOUND-017: RealtimeManager (backoff, heartbeat, close codes, offline, event bus), the event → query
 * routing, and the workspace provider + header indicator.
 */
import { act, screen } from "@testing-library/react";
import { axe } from "jest-axe";
import { TooltipProvider } from "@/components/ui/Tooltip";
import { RealtimeIndicator } from "@/features/workspace/RealtimeIndicator";
import { orgKey } from "@/lib/api/query-keys";
import { backoffDelay, orgRoomUrl, RealtimeManager, realtimeBase, type RealtimeStatus } from "@/lib/realtime/manager";
import { RealtimeProvider, useRealtimeEvent } from "@/lib/realtime/react";
import { keysForEvent, liveKeys } from "@/lib/realtime/routes";
import { renderWithProviders } from "@/test/render";

// The real check (an API call) is covered in session-expired.test.tsx; here it answers at once.
jest.mock("@/lib/realtime/session", () => ({ ensureSignedIn: jest.fn(() => Promise.resolve()) }));

const ORG = "11111111-1111-4111-8111-111111111111";

class FakeSocket {
  static all: FakeSocket[] = [];
  readyState = 0;
  sent: string[] = [];
  closedWith: number | undefined;
  onopen: ((ev: unknown) => void) | null = null;
  onclose: ((ev: { code: number }) => void) | null = null;
  onerror: ((ev: unknown) => void) | null = null;
  onmessage: ((ev: { data: unknown }) => void) | null = null;
  constructor(public url: string) {
    FakeSocket.all.push(this);
  }
  send(data: string) {
    this.sent.push(data);
  }
  close(code?: number) {
    this.closedWith = code;
    this.readyState = 3;
  }
  // server side
  /** The transport opens; the backend has not said anything yet (a refused room looks like this too). */
  openOnly() {
    this.readyState = 1;
    this.onopen?.({});
  }
  /** The backend admits the person: accept, then `connected` (apps/whatsapp/consumers.py). */
  open() {
    this.openOnly();
    this.emit({ type: "connected", active_sessions: [] });
  }
  emit(obj: unknown) {
    this.onmessage?.({ data: typeof obj === "string" ? obj : JSON.stringify(obj) });
  }
  drop(code = 1006) {
    this.readyState = 3;
    this.onclose?.({ code });
  }
}

const last = () => FakeSocket.all.at(-1)!;

function makeManager(extra: Partial<ConstructorParameters<typeof RealtimeManager>[0]> = {}) {
  const target = new EventTarget();
  let online = true;
  const m = new RealtimeManager({
    url: orgRoomUrl(ORG, "ws://api.test"),
    createSocket: (url) => new FakeSocket(url),
    random: () => 0.5,
    target: target as unknown as Window,
    isOnline: () => online,
    ...extra,
  });
  const statuses: RealtimeStatus[] = [];
  m.subscribeStatus(() => statuses.push(m.status));
  return { m, statuses, goOffline: () => ((online = false), target.dispatchEvent(new Event("offline"))), goOnline: () => ((online = true), target.dispatchEvent(new Event("online"))) };
}

beforeEach(() => {
  FakeSocket.all = [];
  jest.useFakeTimers();
});
afterEach(() => {
  jest.useRealTimers();
});

describe("URLs and backoff", () => {
  it("uses NEXT_PUBLIC_WS_URL, else the API origin with a ws scheme; no token in the URL", () => {
    expect(realtimeBase({ NEXT_PUBLIC_WS_URL: "wss://ws.example.com/" })).toBe("wss://ws.example.com");
    expect(realtimeBase({ NEXT_PUBLIC_API_URL: "https://api.example.com/api/v1" })).toBe("wss://api.example.com");
    expect(realtimeBase({ NEXT_PUBLIC_API_URL: "http://localhost:8000/api/v1" })).toBe("ws://localhost:8000");
    expect(orgRoomUrl(ORG, "wss://api.example.com")).toBe(`wss://api.example.com/ws/agent/org/${ORG}/`);
  });

  it("grows 1 s → 30 s with jitter between half and the full step", () => {
    expect(backoffDelay(0, () => 0)).toBe(500);
    expect(backoffDelay(0, () => 1)).toBe(1000);
    expect(backoffDelay(3, () => 0.5)).toBe(6000);
    expect(backoffDelay(10, () => 1)).toBe(30_000);
    expect(backoffDelay(10, () => 0)).toBe(15_000);
  });
});

describe("RealtimeManager", () => {
  it("connects, dispatches events by type and to '*', ignores pong and junk", () => {
    const { m, statuses } = makeManager();
    const typed = jest.fn();
    const all = jest.fn();
    m.on("lead.created", typed);
    m.on("*", all);
    m.start();
    expect(last().url).toBe(`ws://api.test/ws/agent/org/${ORG}/`);
    last().open();
    expect(statuses).toEqual(["connecting", "open"]);

    last().emit({ type: "lead.created", org_id: ORG, at: "x", data: { lead_id: "L1" } });
    last().emit({ type: "pong" });
    last().emit("not json");
    last().emit({ no: "type" });
    expect(typed).toHaveBeenCalledTimes(1);
    expect(typed.mock.calls[0][0].data).toEqual({ lead_id: "L1" });
    expect(all.mock.calls.map((c) => c[0].type)).toEqual(["connected", "lead.created"]);
    m.stop();
  });

  it("pings every 25 s and reconnects when the server goes silent for two beats", () => {
    const { m } = makeManager();
    m.start();
    const first = last();
    first.open();
    expect(first.sent).toEqual([JSON.stringify({ type: "ping" })]); // on open, so a silent accept still confirms
    jest.advanceTimersByTime(25_000);
    expect(first.sent).toEqual([JSON.stringify({ type: "ping" }), JSON.stringify({ type: "ping" })]);
    first.emit({ type: "pong" }); // heard: still alive
    jest.advanceTimersByTime(25_000);
    expect(first.sent).toHaveLength(3);
    // silence from here
    jest.advanceTimersByTime(50_000);
    expect(first.readyState).toBe(3);
    expect(m.status).toBe("reconnecting");
    jest.advanceTimersByTime(1000);
    expect(FakeSocket.all).toHaveLength(2);
    m.stop();
  });

  it("backs off after drops, resets after a good connection, and reports reconnects", () => {
    const { m, statuses } = makeManager();
    const reconnected = jest.fn();
    m.onReconnect(reconnected);
    m.start();
    last().open();
    last().drop();
    expect(m.status).toBe("reconnecting");
    jest.advanceTimersByTime(749);
    expect(FakeSocket.all).toHaveLength(1);
    jest.advanceTimersByTime(1); // 0.75 s (jitter 0.5 of 1 s)
    expect(FakeSocket.all).toHaveLength(2);
    last().drop(); // failed again before opening → 1.5 s
    jest.advanceTimersByTime(1499);
    expect(FakeSocket.all).toHaveLength(2);
    jest.advanceTimersByTime(1);
    expect(FakeSocket.all).toHaveLength(3);
    expect(reconnected).not.toHaveBeenCalled();
    last().open();
    expect(reconnected).toHaveBeenCalledTimes(1);
    expect(statuses.at(-1)).toBe("open");
    last().drop(); // attempt counter was reset by the open
    jest.advanceTimersByTime(750);
    expect(FakeSocket.all).toHaveLength(4);
    m.stop();
  });

  it("stops for good when the server refuses the organization: accepted, then closed with 4003 (FBG-092)", () => {
    const { m, statuses } = makeManager();
    const reconnected = jest.fn();
    m.onReconnect(reconnected);
    m.start();
    last().openOnly();
    expect(m.status).toBe("connecting"); // not "open": the backend accepts refusals too
    expect(m.send({ type: "send_message" })).toBe(false);
    last().drop(4003);
    expect(m.status).toBe("unavailable");
    expect(statuses).not.toContain("open");
    jest.advanceTimersByTime(120_000);
    expect(FakeSocket.all).toHaveLength(1);
    expect(reconnected).not.toHaveBeenCalled();
    m.stop();
  });

  it("stops when a room that was live is refused later (membership ended), without refetching", () => {
    const { m } = makeManager();
    const reconnected = jest.fn();
    m.onReconnect(reconnected);
    m.start();
    last().open();
    expect(m.status).toBe("open");
    last().drop();
    jest.advanceTimersByTime(750);
    last().openOnly();
    last().drop(4003);
    expect(m.status).toBe("unavailable");
    expect(reconnected).not.toHaveBeenCalled();
    jest.advanceTimersByTime(120_000);
    expect(FakeSocket.all).toHaveLength(2);
    m.stop();
  });

  it("confirms on any first message — a pong will do — and only then sends", () => {
    const { m } = makeManager();
    m.start();
    last().openOnly();
    expect(m.send({ type: "presence" })).toBe(false);
    last().emit({ type: "pong" });
    expect(m.status).toBe("open");
    expect(m.send({ type: "presence" })).toBe(true);
    m.stop();
  });

  it("counts a socket that opens and drops silently as a failed handshake, not a live connection", () => {
    const { m, statuses } = makeManager();
    m.start();
    for (let i = 0; i < 3; i++) {
      last().openOnly();
      last().drop();
      jest.advanceTimersByTime(30_000);
    }
    last().openOnly();
    last().drop();
    expect(FakeSocket.all).toHaveLength(4);
    expect(statuses).not.toContain("reconnecting");
    expect(m.status).toBe("unavailable");
    m.stop();
  });

  it("retries after 4001 (cookie expired)", () => {
    const { m } = makeManager();
    m.start();
    last().open();
    last().drop(4001);
    expect(m.status).toBe("reconnecting");
    jest.advanceTimersByTime(750);
    expect(FakeSocket.all).toHaveLength(2);
    m.stop();
  });

  it("stays quiet while a socket has never opened, gives up after 4 handshakes, tries again when back online", () => {
    // The backend refuses most rooms during the handshake (HTTP 403): the browser only sees 1006.
    const { m, statuses, goOffline, goOnline } = makeManager();
    m.start();
    last().drop();
    jest.advanceTimersByTime(750);
    last().drop();
    jest.advanceTimersByTime(1500);
    last().drop();
    jest.advanceTimersByTime(3000);
    expect(FakeSocket.all).toHaveLength(4);
    expect(statuses).not.toContain("reconnecting");
    last().drop();
    expect(m.status).toBe("unavailable");
    jest.advanceTimersByTime(120_000);
    expect(FakeSocket.all).toHaveLength(4);
    goOffline();
    goOnline();
    expect(FakeSocket.all).toHaveLength(5);
    last().open();
    expect(m.status).toBe("open");
    m.stop();
  });

  it("waits while offline and reconnects at once when back online", () => {
    const { m, goOffline, goOnline } = makeManager();
    const reconnected = jest.fn();
    m.onReconnect(reconnected);
    m.start();
    last().open();
    goOffline();
    expect(m.status).toBe("offline");
    expect(last().closedWith).toBe(1000);
    jest.advanceTimersByTime(60_000);
    expect(FakeSocket.all).toHaveLength(1);
    goOnline();
    expect(FakeSocket.all).toHaveLength(2);
    expect(m.status).toBe("reconnecting");
    last().open();
    expect(reconnected).toHaveBeenCalledTimes(1);
    m.stop();
  });

  it("before each retry waits for beforeRetry (fresh cookie or a new sign-in), then connects at once (KI-FE-096)", async () => {
    let signIn!: () => void;
    const beforeRetry = jest.fn(() => new Promise<void>((r) => (signIn = r)));
    const { m } = makeManager({ beforeRetry });
    const reconnected = jest.fn();
    m.onReconnect(reconnected);
    m.start();
    expect(beforeRetry).not.toHaveBeenCalled(); // the first connection doesn't ask
    last().open();
    last().drop(4001);
    jest.advanceTimersByTime(750);
    expect(beforeRetry).toHaveBeenCalledTimes(1);
    expect(FakeSocket.all).toHaveLength(1); // waiting: the session ended
    jest.advanceTimersByTime(600_000);
    expect(FakeSocket.all).toHaveLength(1);
    expect(m.status).toBe("reconnecting");
    await act(async () => signIn());
    expect(FakeSocket.all).toHaveLength(2);
    last().open();
    expect(m.status).toBe("open");
    expect(reconnected).toHaveBeenCalledTimes(1);
    // A failed check (offline, server error) still tries the socket.
    beforeRetry.mockImplementationOnce(() => Promise.reject(new Error("down")));
    last().drop();
    jest.advanceTimersByTime(750);
    await act(async () => undefined);
    expect(FakeSocket.all).toHaveLength(3);
    m.stop();
  });

  it("a retry waiting for beforeRetry is dropped by stop(), going offline, or a newer connection", async () => {
    const pending: Array<() => void> = [];
    const beforeRetry = () => new Promise<void>((r) => pending.push(r));
    const { m, goOffline, goOnline } = makeManager({ beforeRetry });
    m.start();
    last().open();
    last().drop();
    jest.advanceTimersByTime(750);
    goOffline();
    goOnline(); // opens at once; the waiting retry must not open a second socket over it
    expect(FakeSocket.all).toHaveLength(2);
    const current = last();
    current.open();
    await act(async () => pending.forEach((r) => r()));
    expect(FakeSocket.all).toHaveLength(2);
    expect(current.closedWith).toBeUndefined();
    current.drop();
    jest.advanceTimersByTime(750);
    m.stop();
    await act(async () => pending.forEach((r) => r()));
    expect(FakeSocket.all).toHaveLength(2);
    expect(m.status).toBe("idle");
  });

  it("stop() closes the socket, cancels retries and ignores late callbacks", () => {
    const { m } = makeManager();
    const all = jest.fn();
    m.on("*", all);
    m.start();
    const s = last();
    s.open();
    m.stop();
    expect(m.status).toBe("idle");
    expect(s.closedWith).toBe(1000);
    all.mockClear(); // `connected`
    s.emit({ type: "lead.created" });
    jest.advanceTimersByTime(120_000);
    expect(all).not.toHaveBeenCalled();
    expect(FakeSocket.all).toHaveLength(1);
    expect(m.send({ type: "x" })).toBe(false);
  });
});

describe("event → query routing", () => {
  it("maps each documented event to the screens it changes", () => {
    const ev = (type: string, data: Record<string, unknown> = {}, org_id: string | null = ORG) => keysForEvent(ORG, { type, org_id, at: "", data });
    expect(ev("message.inbound", { lead_id: "L1" })).toEqual([orgKey(ORG, "inbox"), orgKey(ORG, "leads", "detail", "L1")]);
    expect(ev("control.changed", { session_id: "S" })).toEqual([orgKey(ORG, "inbox"), orgKey(ORG, "leads", "detail")]);
    expect(ev("lead.created")).toEqual([orgKey(ORG, "leads"), orgKey(ORG, "pipeline")]);
    expect(ev("lead.assigned")).toEqual([orgKey(ORG, "leads"), orgKey(ORG, "pipeline"), orgKey(ORG, "inbox")]);
    expect(ev("viewing.changed")).toEqual([orgKey(ORG, "appointments"), orgKey(ORG, "leads", "detail")]);
    expect(ev("notification.created", {}, "another-org")).toEqual([["me", "notifications"]]);
    expect(ev("pending_action.created", {}, "another-org")).toEqual([["me", "pending-actions"]]);
    expect(ev("presence.changed")).toEqual([]);
    // another organization's org event never touches this workspace's cache
    expect(ev("lead.created", {}, "another-org")).toEqual([]);
    expect(liveKeys(ORG)).toContainEqual(orgKey(ORG, "inbox"));
  });
});

describe("RealtimeProvider + indicator", () => {
  const realWs = globalThis.WebSocket;
  beforeEach(() => {
    process.env.NEXT_PUBLIC_REALTIME = "on";
    (globalThis as { WebSocket: unknown }).WebSocket = FakeSocket;
  });
  afterEach(() => {
    process.env.NEXT_PUBLIC_REALTIME = "off";
    globalThis.WebSocket = realWs;
  });

  function Probe({ onEvent }: { onEvent: (t: string) => void }) {
    useRealtimeEvent("presence.changed", (e) => onEvent(e.type));
    return null;
  }

  it("connects for the route org, refetches what an event changes (coalesced) and shows reconnecting", async () => {
    const onEvent = jest.fn();
    const { queryClient, container } = renderWithProviders(
      <TooltipProvider>
        <RealtimeProvider orgId={ORG}>
          <RealtimeIndicator />
          <Probe onEvent={onEvent} />
        </RealtimeProvider>
      </TooltipProvider>,
    );
    const spy = jest.spyOn(queryClient, "invalidateQueries");
    expect(FakeSocket.all).toHaveLength(1);
    expect(last().url).toMatch(new RegExp(`/ws/agent/org/${ORG}/$`));
    act(() => last().open());
    expect(screen.queryByText("Reconnecting")).not.toBeInTheDocument();

    act(() => {
      last().emit({ type: "message.inbound", org_id: ORG, at: "", data: { lead_id: "L1" } });
      last().emit({ type: "message.inbound", org_id: ORG, at: "", data: { lead_id: "L1" } });
      last().emit({ type: "presence.changed", org_id: ORG, at: "", data: {} });
    });
    expect(onEvent).toHaveBeenCalledWith("presence.changed");
    expect(spy).not.toHaveBeenCalled();
    act(() => jest.advanceTimersByTime(250));
    expect(spy.mock.calls.map((c) => c[0]?.queryKey)).toEqual([orgKey(ORG, "inbox"), orgKey(ORG, "leads", "detail", "L1")]);

    act(() => last().drop());
    expect(screen.getByRole("status")).toHaveTextContent(/Reconnecting/);
    jest.useRealTimers();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("refetches the live screens after a reconnect, checking the sign-in first", async () => {
    const { ensureSignedIn } = jest.requireMock("@/lib/realtime/session") as { ensureSignedIn: jest.Mock };
    ensureSignedIn.mockClear();
    const { queryClient } = renderWithProviders(<RealtimeProvider orgId={ORG}>{null}</RealtimeProvider>);
    const spy = jest.spyOn(queryClient, "invalidateQueries");
    act(() => last().open());
    act(() => last().drop());
    await act(async () => void jest.advanceTimersByTime(1000)); // first retry: 0.5–1 s
    expect(ensureSignedIn).toHaveBeenCalledTimes(1);
    expect(FakeSocket.all).toHaveLength(2);
    act(() => last().open());
    act(() => jest.advanceTimersByTime(250));
    expect(spy.mock.calls.map((c) => c[0]?.queryKey)).toEqual(liveKeys(ORG));
  });

  it("stays off in personal mode (no organization room), when disabled or switched off, and closes on unmount", () => {
    renderWithProviders(<RealtimeProvider orgId="me">{null}</RealtimeProvider>);
    expect(FakeSocket.all).toHaveLength(0);
    renderWithProviders(<RealtimeProvider orgId={ORG} enabled={false}>{null}</RealtimeProvider>);
    expect(FakeSocket.all).toHaveLength(0);
    process.env.NEXT_PUBLIC_REALTIME = "off";
    renderWithProviders(<RealtimeProvider orgId={ORG}>{null}</RealtimeProvider>);
    expect(FakeSocket.all).toHaveLength(0);
    process.env.NEXT_PUBLIC_REALTIME = "on";
    const { unmount } = renderWithProviders(<RealtimeProvider orgId={ORG}>{null}</RealtimeProvider>);
    act(() => last().open());
    unmount();
    expect(last().closedWith).toBe(1000);
  });
});
