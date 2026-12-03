/** FE-AUTH-004 (SCR-AUTH-011): paused requests, one message, sign in again without losing the page. */
import { fireEvent, screen, waitFor } from "@testing-library/react";
import axios from "axios";
import { axe } from "jest-axe";
import { http, HttpResponse } from "msw";
import { leave, SessionExpiredDialog } from "@/components/SessionExpiredDialog";
import { api } from "@/lib/api";
import { installInterceptors } from "@/lib/api/interceptors";
import { isExpired, sessionClosed, sessionStarted, signedInAgain } from "@/lib/session/expiry";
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
