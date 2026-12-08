/**
 * FE-QA-001: the legacy socket hooks reconnect after the server closes the socket (with back-off) and stop
 * for good when the component unmounts — before, closing on unmount fired `onclose`, which scheduled a new
 * connection after cleanup.
 */
import { act, renderHook } from "@testing-library/react";
import { useAgentRoom } from "@/hooks/useAgentRoom";
import { useCopilotStream } from "@/hooks/useCopilotStream";

class FakeSocket {
  static all: FakeSocket[] = [];
  static OPEN = 1;
  readyState = 0;
  onopen: (() => void) | null = null;
  onclose: (() => void) | null = null;
  onmessage: ((e: MessageEvent) => void) | null = null;
  onerror: (() => void) | null = null;
  constructor(public url: string) {
    FakeSocket.all.push(this);
  }
  send() {}
  close() {
    this.readyState = 3;
    this.onclose?.();
  }
}

beforeEach(() => {
  jest.useFakeTimers();
  FakeSocket.all = [];
  (globalThis as unknown as { WebSocket: unknown }).WebSocket = FakeSocket;
});
afterEach(() => jest.useRealTimers());

const serverCloses = (s: FakeSocket) => act(() => s.onclose?.());

const HOOKS: Array<[string, () => unknown]> = [
  ["useAgentRoom", () => useAgentRoom({ orgId: "org-1", sessionId: "s-1", enabled: true })],
  ["useCopilotStream", () => useCopilotStream({ sessionId: "s-1", enabled: true })],
];

describe.each(HOOKS)("%s", (_name, hook) => {
  it("reconnects after the server closes, and never after unmount", () => {
    const { unmount } = renderHook(hook);
    expect(FakeSocket.all).toHaveLength(1);

    serverCloses(FakeSocket.all[0]);
    act(() => void jest.advanceTimersByTime(1000));
    expect(FakeSocket.all).toHaveLength(2);

    unmount();
    act(() => void jest.advanceTimersByTime(60_000));
    expect(FakeSocket.all).toHaveLength(2);
  });
});
