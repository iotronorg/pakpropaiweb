/** UX-J13: what happens when the connection, the server or a page fails. */
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClientProvider, useMutation, useQuery, type QueryClient } from "@tanstack/react-query";
import { NextIntlClientProvider } from "next-intl";
import { axe } from "jest-axe";
import type { ReactNode } from "react";
import { ConnectionNote } from "@/components/ConnectionNote";
import { RouteError } from "@/components/RouteError";
import { ErrorState } from "@/components/ui/ErrorState";
import { ApiError, ownMessage } from "@/lib/api/errors";
import { createQueryClient, refreshProblems } from "@/lib/query-client";
import en from "@/messages/en.json";

let pathname = "/account";
jest.mock("next/navigation", () => ({ usePathname: () => pathname }));

const fault = (status: number, message = "", retryAfterSeconds: number | null = null) =>
  new ApiError({ status, code: "x", message, retryAfterSeconds });
const wrap = (ui: ReactNode, client: QueryClient = createQueryClient()) => ({
  client,
  ...render(
    <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
      <QueryClientProvider client={client}>{ui}</QueryClientProvider>
    </NextIntlClientProvider>,
  ),
});
function setOnline(on: boolean) {
  Object.defineProperty(navigator, "onLine", { configurable: true, value: on });
  act(() => void window.dispatchEvent(new Event(on ? "online" : "offline")));
}
afterEach(() => {
  pathname = "/account";
  setOnline(true);
});

describe("a refresh that fails", () => {
  let answer: () => Promise<string>;
  function Page() {
    const q = useQuery({ queryKey: ["list"], queryFn: () => answer(), retry: false });
    if (q.isError) return <ErrorState error={q.error} />;
    return <p>{q.data ?? "loading"}</p>;
  }

  it.each([["no connection", 0], ["a server fault", 503], ["a rate limit", 429]])("%s keeps what is on screen and offers to try again", async (_n, status) => {
    answer = async () => "eight leads";
    const { client, container } = wrap(<><Page /><ConnectionNote /></>);
    await screen.findByText("eight leads");
    answer = async () => Promise.reject(fault(status));
    await act(() => client.refetchQueries({ queryKey: ["list"] }));
    expect(screen.getByText("eight leads")).toBeInTheDocument();
    expect(await screen.findByText(/We couldn't refresh this page/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    answer = async () => "nine leads";
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("nine leads")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText(/We couldn't refresh/)).toBeNull());
  });

  it("a refusal still shows: access has changed", async () => {
    answer = async () => "eight leads";
    const { client } = wrap(<><Page /><ConnectionNote /></>);
    await screen.findByText("eight leads");
    answer = async () => Promise.reject(fault(403, "You do not have permission to perform this action."));
    await act(() => client.refetchQueries({ queryKey: ["list"] }));
    expect(await screen.findByText("No access")).toBeInTheDocument();
    expect(screen.queryByText(/We couldn't refresh/)).toBeNull();
  });

  it("a first load that fails shows the error; leaving the page drops the note", async () => {
    answer = async () => Promise.reject(fault(503));
    const first = wrap(<Page />);
    expect(await screen.findByText("Couldn't load this")).toBeInTheDocument();
    expect(refreshProblems(first.client).get().size).toBe(0);
    first.unmount();

    answer = async () => "eight leads";
    const { client, unmount } = wrap(<Page />);
    await screen.findByText("eight leads");
    answer = async () => Promise.reject(fault(503));
    await act(() => client.refetchQueries({ queryKey: ["list"] }));
    expect(refreshProblems(client).get().size).toBe(1);
    unmount();
    expect(refreshProblems(client).get().size).toBe(0);
  });

  it("asks twice only when it can help", () => {
    const retry = createQueryClient().getDefaultOptions().queries!.retry as (n: number, e: unknown) => boolean;
    expect([0, 503].map((s) => retry(0, fault(s)))).toEqual([true, true]);
    expect([400, 403, 404, 409, 429].map((s) => retry(0, fault(s)))).toEqual([false, false, false, false, false]);
    expect(retry(1, fault(503))).toBe(false);
  });
});

describe("offline", () => {
  it("says so, except where the workspace header already does, and goes by itself", () => {
    const { rerender, client } = wrap(<ConnectionNote />);
    setOnline(false);
    expect(screen.getByText(/You're offline/)).toBeInTheDocument();
    setOnline(true);
    expect(screen.queryByText(/You're offline/)).toBeNull();
    pathname = "/w/org/leads";
    setOnline(false);
    rerender(<NextIntlClientProvider locale="en" messages={en} timeZone="UTC"><QueryClientProvider client={client}><ConnectionNote /></QueryClientProvider></NextIntlClientProvider>);
    expect(screen.queryByText(/You're offline/)).toBeNull();
  });

  it("a save fails at once instead of waiting without a word", async () => {
    function Save() {
      const m = useMutation({ mutationFn: async () => Promise.reject(fault(0)) });
      return <button onClick={() => m.mutate()}>{m.isPending ? "saving" : m.isError ? "failed" : "save"}</button>;
    }
    setOnline(false);
    wrap(<Save />);
    fireEvent.click(screen.getByRole("button"));
    expect(await screen.findByText("failed")).toBeInTheDocument();
  });
});

describe("error words", () => {
  it("Django's stock sentences give way to ours; the backend's own words stay", () => {
    expect(ownMessage(fault(429, "Request was throttled. Expected available in 42 seconds."))).toBeNull();
    expect(ownMessage(fault(403, "You do not have permission to perform this action."))).toBeNull();
    expect(ownMessage(fault(404, "No Lead matches the given query."))).toBeNull();
    expect(ownMessage(fault(403, "Only the listing agent can do this."))).toBe("Only the listing agent can do this.");
  });

  it("a rate limit says how long to wait; an unreachable server isn't called being offline", () => {
    wrap(<><ErrorState error={fault(429, "Request was throttled.", 42)} /><ErrorState error={fault(429, "Request was throttled.", 130)} /></>);
    expect(screen.getByText("Too many requests. Try again in 42 seconds.")).toBeInTheDocument();
    expect(screen.getByText("Too many requests. Try again in 3 minutes.")).toBeInTheDocument();
    wrap(<ErrorState error={fault(0)} />);
    expect(screen.getByText("Can't reach RealTron")).toBeInTheDocument();
    setOnline(false);
    wrap(<ErrorState error={fault(0)} />);
    expect(screen.getByText("You're offline")).toBeInTheDocument();
  });
});

it("a crashed page offers to try again and a way home; accessible", async () => {
  const reset = jest.fn();
  const client = createQueryClient();
  client.setQueryData(["bad"], null); // what the crashed page had loaded
  const { container } = wrap(<RouteError error={Object.assign(new Error("boom"), { digest: "d-1" })} retry={reset} />, client);
  expect(screen.getByRole("heading", { level: 1, name: "This page stopped working" })).toBeInTheDocument();
  expect(screen.getByText("d-1")).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "Go to home" })).toHaveAttribute("href", "/");
  expect(await axe(container)).toHaveNoViolations();
  fireEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(reset).toHaveBeenCalled();
  expect(client.getQueryCache().getAll()).toHaveLength(0);
});
