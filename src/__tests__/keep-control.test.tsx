/**
 * UX-J7: a chat the agent holds keeps its 180 s lock while they work in it (backend: a socket ping naming the
 * chat renews it, apps/whatsapp/consumers.py), and lapses a few minutes after they stop.
 */
import { renderHook } from "@testing-library/react";
import { api } from "@/lib/api";
import { ACTIVE_MS, RENEW_MS, useKeepControl } from "@/features/inbox/reply-api";

const mockSend = jest.fn();
jest.mock("@/lib/realtime/react", () => ({ ...jest.requireActual("@/lib/realtime/react"), useRealtimeSend: () => mockSend }));

let post: jest.SpyInstance;
beforeEach(() => {
  jest.useFakeTimers();
  mockSend.mockReset().mockReturnValue(true);
  post = jest.spyOn(api, "post").mockResolvedValue({ data: {} } as never);
  Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
});
afterEach(() => {
  post.mockRestore();
  jest.useRealTimers();
});

const type = () => window.dispatchEvent(new KeyboardEvent("keydown", { key: "a" }));

describe("useKeepControl", () => {
  it("renews the held chat on the socket every 30 s while the agent is active", () => {
    renderHook(() => useKeepControl("S1", true));
    jest.advanceTimersByTime(RENEW_MS);
    expect(mockSend).toHaveBeenLastCalledWith({ type: "ping", session_id: "S1" });
    type();
    jest.advanceTimersByTime(RENEW_MS);
    expect(mockSend).toHaveBeenCalledTimes(2);
    expect(post).not.toHaveBeenCalled();
  });

  it("stops renewing once the agent has been idle a minute, so the chat goes back to the assistant", () => {
    renderHook(() => useKeepControl("S1", true));
    jest.advanceTimersByTime(ACTIVE_MS + RENEW_MS * 3);
    expect(mockSend).toHaveBeenCalledTimes(2); // at 30 s and 60 s, then idle
    type();
    jest.advanceTimersByTime(RENEW_MS);
    expect(mockSend).toHaveBeenCalledTimes(3);
  });

  it("not while the tab is hidden, not for a chat that isn't held", () => {
    const { rerender } = renderHook(({ held }) => useKeepControl("S1", held), { initialProps: { held: true } });
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "hidden" });
    jest.advanceTimersByTime(RENEW_MS);
    expect(mockSend).not.toHaveBeenCalled();
    Object.defineProperty(document, "visibilityState", { configurable: true, value: "visible" });
    rerender({ held: false });
    type();
    jest.advanceTimersByTime(RENEW_MS * 2);
    expect(mockSend).not.toHaveBeenCalled();
  });

  it("without a socket (realtime off or down) takes the chat again instead", () => {
    mockSend.mockReturnValue(false);
    renderHook(() => useKeepControl("S1", true));
    jest.advanceTimersByTime(RENEW_MS);
    expect(post).toHaveBeenCalledWith("/whatsapp/sessions/S1/take-control/", {});
  });
});
