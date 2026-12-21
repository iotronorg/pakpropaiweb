/** FE-AUTH-004 (SCR-AUTH-011): paused requests, one message, sign in again without losing the page. */
import { fireEvent, screen, waitFor } from "@testing-library/react";
import axios from "axios";
import { axe } from "jest-axe";
import { http, HttpResponse } from "msw";
import { leave, SessionExpiredDialog } from "@/components/SessionExpiredDialog";
import { api } from "@/lib/api";
import { installInterceptors } from "@/lib/api/interceptors";
import { isExpired, sessionClosed, sessionStarted, signedInAgain } from "@/lib/session/expiry";
import { RealtimeManager } from "@/lib/realtime/manager";
import { ensureSignedIn } from "@/lib/realtime/session";
import { renderWithProviders } from "@/test/render";
import { API_BASE, apiError, apiUrl, server, setupMswServer } from "@/test/server";

setupMswServer();
let signedIn: string | null = null;
let refreshes = 0;
let refreshAnswer: () => Response;

beforeEach(() => {
  signedIn = null;
  refreshes = 0;
  refreshAnswer = () => apiError(401, "auth.refresh_invalid", "x");
  const guard = (ok: () => Response) => () => (signedIn ? ok() : apiError(401, "not_authenticated", "x"));
  server.use(
    http.get(apiUrl("/auth/me/"), guard(() => HttpResponse.json({ id: signedIn }))),
    http.get(apiUrl("/leads/"), guard(() => HttpResponse.json([1]))),
    http.patch(apiUrl("/leads/1/"), guard(() => HttpResponse.json({ saved: true }))),
    http.post(apiUrl("/auth/token/refresh/"), () => {
      refreshes += 1;
      return refreshAnswer();
    }),
  );
  sessionStarted("u-1");
});
afterEach(() => {
  signedInAgain();
  sessionClosed();
});
const show = () => renderWithProviders(<SessionExpiredDialog />);

it("pauses reads and saves, shows one message, then finishes them after sign-in", async () => {
  const { baseElement } = show();
  const read = api.get("/leads/");
  const save = api.patch("/leads/1/", { a: 1 });
  await screen.findByText("Your session has ended");
  expect(screen.getAllByRole("dialog")).toHaveLength(1);
  expect(refreshes).toBe(1);
  const late = api.get("/leads/");
  await new Promise((r) => setTimeout(r, 30));
  expect(refreshes).toBe(1); // no more refresh calls while waiting
  expect(await axe(baseElement)).toHaveNoViolations();
  fireEvent.click(screen.getByRole("button", { name: "I've signed in" }));
  await screen.findByText("You're not signed in yet.");
  fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  signedIn = "u-1";
  fireEvent(window, new Event("focus"));
  expect((await read).data).toEqual([1]);
  expect((await save).data).toEqual({ saved: true });
  expect((await late).data).toEqual([1]);
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
});

it("each press of “I've signed in” announces its answer again, even the same one (a11y, WCAG 4.1.3)", async () => {
  show();
  void api.get("/leads/").catch(() => {});
  await screen.findByText("Your session has ended");
  const button = screen.getByRole("button", { name: "I've signed in" });
  fireEvent.click(button);
  const first = await screen.findByRole("alert");
  expect(first).toHaveTextContent("You're not signed in yet.");
  fireEvent.click(button);
  await waitFor(() => expect(screen.queryByRole("alert")).toBeNull()); // cleared while checking
  const second = await screen.findByRole("alert");
  expect(second).toHaveTextContent("You're not signed in yet.");
  expect(second).not.toBe(first); // a new alert: screen readers announce it
});

it("another person signing in reloads the app; nothing paused is sent as them", async () => {
  const to = jest.spyOn(leave, "to").mockImplementation(() => undefined);
  show();
  let sent = false;
  void api.patch("/leads/1/", {}).then(() => (sent = true), () => undefined); // released by cleanup
  await screen.findByRole("dialog");
  signedIn = "u-2";
  fireEvent.click(screen.getByRole("button", { name: "I've signed in" }));
  await waitFor(() => expect(to).toHaveBeenCalledWith("/"));
  expect(isExpired()).toBe(true);
  expect(sent).toBe(false);
  signedIn = null;
  fireEvent.click(screen.getByRole("button", { name: /Leave this page/ }));
  expect(to).toHaveBeenLastCalledWith(`/login?next=${encodeURIComponent("/")}`);
  to.mockRestore();
});

it.each([
  ["a server error", () => apiError(503, "server_error", "x")],
  ["throttling", () => apiError(429, "throttled", "x")],
  ["no internet", () => HttpResponse.error()],
])("%s during the refresh doesn't end the session", async (_n, answer) => {
  refreshAnswer = answer as () => Response;
  await expect(api.get("/leads/")).rejects.toBeDefined();
  expect(isExpired()).toBe(false);
});

it("after signing out on purpose, or before any session, there is no message", async () => {
  sessionClosed();
  const onSessionExpired = jest.fn();
  const client = axios.create({ baseURL: API_BASE });
  installInterceptors(client, { baseUrl: API_BASE, onSessionExpired });
  await expect(client.get("/leads/")).rejects.toBeDefined();
  expect(onSessionExpired).toHaveBeenCalledTimes(1);
  expect(isExpired()).toBe(false);
});

/**
 * KI-FE-096: sockets. The backend reads the cookie only on the upgrade, so before each retry the socket asks
 * the API client (`ensureSignedIn`), which refreshes the cookie or joins the wait for a new sign-in.
 */
describe("live updates after the cookie expires or the session ends (KI-FE-096)", () => {
  class Socket {
    static all: Socket[] = [];
    readyState = 0;
    onopen: ((ev: unknown) => void) | null = null;
    onclose: ((ev: { code: number }) => void) | null = null;
    onerror: ((ev: unknown) => void) | null = null;
    onmessage: ((ev: { data: unknown }) => void) | null = null;
    /** What the backend middleware decides on the upgrade: admitted only with a signed-in cookie. */
    admitted = signedIn !== null;
    constructor() {
      Socket.all.push(this);
      setTimeout(() => (this.admitted ? this.accept() : this.drop()), 0);
    }
    send() {}
    close() {
      this.readyState = 3;
    }
    accept() {
      this.readyState = 1;
      this.onopen?.({});
      this.onmessage?.({ data: JSON.stringify({ type: "connected" }) });
    }
    drop() {
      this.readyState = 3;
      this.onclose?.({ code: 1006 });
    }
  }
  const live = () => {
    Socket.all = [];
    const m = new RealtimeManager({
      url: "ws://api.test/ws/agent/org/o/",
      createSocket: () => new Socket(),
      minDelayMs: 1,
      maxDelayMs: 2,
      target: null,
      beforeRetry: ensureSignedIn,
    });
    const reconnected = jest.fn();
    m.onReconnect(reconnected);
    m.start();
    return { m, reconnected };
  };

  it("an idle page whose cookie expired refreshes it and reconnects, with no message", async () => {
    signedIn = "u-1";
    const { m, reconnected } = live();
    await waitFor(() => expect(m.status).toBe("open"));
    signedIn = null; // the 15-minute cookie expired while nothing else called the API
    refreshAnswer = () => {
      signedIn = "u-1";
      return HttpResponse.json({});
    };
    Socket.all.at(-1)!.drop(); // e.g. a deploy restarts the socket server
    await waitFor(() => expect(reconnected).toHaveBeenCalledTimes(1));
    expect(m.status).toBe("open");
    expect(refreshes).toBe(1);
    expect(isExpired()).toBe(false);
    m.stop();
  });

  it("when the session has ended, waits with the message and reconnects as soon as the same person signs in", async () => {
    show();
    signedIn = "u-1";
    const { m, reconnected } = live();
    await waitFor(() => expect(m.status).toBe("open"));
    signedIn = null; // refresh refused (beforeEach): the session has ended
    Socket.all.at(-1)!.drop();
    await screen.findByText("Your session has ended");
    const tried = Socket.all.length;
    await new Promise((r) => setTimeout(r, 50));
    expect(Socket.all).toHaveLength(tried); // no retries with a dead cookie while waiting
    expect(m.status).toBe("reconnecting");
    signedIn = "u-1"; // signed in again in another tab
    fireEvent(window, new Event("focus"));
    await waitFor(() => expect(reconnected).toHaveBeenCalledTimes(1));
    expect(m.status).toBe("open");
    expect(Socket.all).toHaveLength(tried + 1);
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    m.stop();
  });

  it("a server error during the check doesn't stop the socket from trying", async () => {
    server.use(http.get(apiUrl("/auth/me/"), () => apiError(503, "server_error", "x")));
    signedIn = "u-1";
    const { m, reconnected } = live();
    await waitFor(() => expect(m.status).toBe("open"));
    Socket.all.at(-1)!.drop();
    await waitFor(() => expect(reconnected).toHaveBeenCalledTimes(1));
    expect(isExpired()).toBe(false);
    m.stop();
  });
});
