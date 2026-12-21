/**
 * QA-FE-004: sign-out and sign-in in one tab reach the other tabs.
 */
import { announce, handleSessionMessage, listenToOtherTabs, navigate, SESSION_CHANNEL } from "@/lib/session/cross-tab";
import { activeUserId, isExpired, sessionClosed, sessionStarted, signedInAgain, waitForSignIn } from "@/lib/session/expiry";

/** A same-process BroadcastChannel: delivers to every other open channel of the name, as browsers do. */
class FakeChannel {
  static open = new Set<FakeChannel>();
  onmessage: ((e: MessageEvent) => void) | null = null;
  constructor(public name: string) {
    FakeChannel.open.add(this);
  }
  postMessage(data: unknown) {
    for (const c of FakeChannel.open) if (c !== this && c.name === this.name) c.onmessage?.({ data } as MessageEvent);
  }
  close() {
    FakeChannel.open.delete(this);
  }
}

function at(path: string) {
  window.history.replaceState(null, "", path);
}

describe("cross-tab session (QA-FE-004)", () => {
  let to: jest.SpyInstance;
  let reload: jest.SpyInstance;
  const clearLocal = jest.fn();

  beforeEach(() => {
    to = jest.spyOn(navigate, "to").mockImplementation(() => {});
    reload = jest.spyOn(navigate, "reload").mockImplementation(() => {});
    clearLocal.mockReset();
    sessionClosed();
    signedInAgain();
    at("/w/org-1/leads?stage=new");
  });
  afterEach(() => jest.restoreAllMocks());

  it("sign-out elsewhere: a signed-in tab drops its data and goes to sign-in", () => {
    sessionStarted("u1");
    handleSessionMessage({ type: "signed-out", from: "other" }, clearLocal);
    expect(clearLocal).toHaveBeenCalledTimes(1);
    expect(activeUserId()).toBeNull();
    expect(to).toHaveBeenCalledWith("/login?next=%2Fw%2Forg-1%2Fleads%3Fstage%3Dnew");
  });

  it("sign-out elsewhere: a public page reloads instead", () => {
    sessionStarted("u1");
    at("/listings/corner-rt-1");
    handleSessionMessage({ type: "signed-out", from: "other" }, clearLocal);
    expect(clearLocal).toHaveBeenCalledTimes(1);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(to).not.toHaveBeenCalled();
  });

  it("a tab that never loaded a session ignores messages (e.g. the sign-in page)", () => {
    handleSessionMessage({ type: "signed-out", from: "other" }, clearLocal);
    handleSessionMessage({ type: "signed-in", userId: "u2", from: "other" }, clearLocal);
    expect(clearLocal).not.toHaveBeenCalled();
    expect(to).not.toHaveBeenCalled();
  });

  it("someone else signed in: the tab reloads from the start", () => {
    sessionStarted("u1");
    handleSessionMessage({ type: "signed-in", userId: "u2", from: "other" }, clearLocal);
    expect(clearLocal).toHaveBeenCalledTimes(1);
    expect(to).toHaveBeenCalledWith("/");
  });

  it("the same person signed in again: a tab waiting in the expired dialog continues", async () => {
    sessionStarted("u1");
    const waiting = waitForSignIn();
    expect(isExpired()).toBe(true);
    handleSessionMessage({ type: "signed-in", userId: "u1", from: "other" }, clearLocal);
    await expect(waiting).resolves.toBeUndefined();
    expect(isExpired()).toBe(false);
    expect(clearLocal).not.toHaveBeenCalled();
    expect(to).not.toHaveBeenCalled();
  });

  it("malformed messages are ignored", () => {
    sessionStarted("u1");
    for (const m of [null, "signed-out", { type: "x" }, { type: "signed-in" }, { type: "signed-in", userId: "" }, { type: "signed-in", userId: 7 }]) {
      handleSessionMessage(m, clearLocal);
    }
    expect(clearLocal).not.toHaveBeenCalled();
    expect(to).not.toHaveBeenCalled();
  });

  describe("over the channel", () => {
    const original = (globalThis as { BroadcastChannel?: unknown }).BroadcastChannel;
    beforeEach(() => {
      (globalThis as { BroadcastChannel?: unknown }).BroadcastChannel = FakeChannel;
    });
    afterEach(() => {
      FakeChannel.open.clear();
      (globalThis as { BroadcastChannel?: unknown }).BroadcastChannel = original;
    });

    it("another tab's sign-out arrives; the tab's own announcement does not act on itself", () => {
      sessionStarted("u1");
      const stop = listenToOtherTabs(clearLocal);
      // Own message: same module, same tab id.
      announce({ type: "signed-out" });
      expect(clearLocal).not.toHaveBeenCalled();
      // Another tab: a different sender id.
      const other = new FakeChannel(SESSION_CHANNEL);
      other.postMessage({ type: "signed-out", from: "tab-b" });
      expect(clearLocal).toHaveBeenCalledTimes(1);
      stop();
      expect(FakeChannel.open.has(other)).toBe(true);
      expect(FakeChannel.open.size).toBe(1);
    });

    it("announce posts the message with a sender id and closes its channel", () => {
      const got: unknown[] = [];
      const other = new FakeChannel(SESSION_CHANNEL);
      other.onmessage = (e) => got.push(e.data);
      announce({ type: "signed-in", userId: "u9" });
      expect(got).toEqual([{ type: "signed-in", userId: "u9", from: expect.any(String) }]);
      expect(FakeChannel.open.size).toBe(1);
    });
  });

  it("without BroadcastChannel nothing breaks", () => {
    const original = (globalThis as { BroadcastChannel?: unknown }).BroadcastChannel;
    delete (globalThis as { BroadcastChannel?: unknown }).BroadcastChannel;
    try {
      expect(() => announce({ type: "signed-out" })).not.toThrow();
      expect(() => listenToOtherTabs(clearLocal)()).not.toThrow();
    } finally {
      (globalThis as { BroadcastChannel?: unknown }).BroadcastChannel = original;
    }
  });
});
