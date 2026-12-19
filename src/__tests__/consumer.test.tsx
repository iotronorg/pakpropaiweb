/**
 * FE-PUB-003 consumer pages: the visitor's viewing (details, calendar, change time, cancel), feedback,
 * message links (FBG-014) and saved searches (stop link without sign-in, alerts, matches).
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { addDays, dayIn } from "@/features/consumer/RescheduleDialog";
import { canGiveFeedback, isOpen, safeLinkPath, type Viewing } from "@/features/consumer/api";
import { LinkPage, SavedSearchPage, ViewingEntry } from "@/features/consumer";
import { createTestQueryClient, renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";
import { makeSession } from "@/test/fixtures";
import { SESSION_QUERY_KEY } from "@/lib/session/use-session";

setupMswServer();

const mockReplace = jest.fn();
let mockPath = "/viewings/v";
let mockSearch = "";
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn() }),
  usePathname: () => mockPath,
  useSearchParams: () => new URLSearchParams(mockSearch),
}));
jest.mock("@/features/links", () => ({ LinkResolverPage: ({ id }: { id: string }) => <p>resolver {id}</p> }));

beforeEach(() => {
  mockReplace.mockReset();
  mockSearch = "";
});

const ID = "5a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
const LISTING = "0f0e0d0c-0b0a-4908-8706-050403020100";
const HOUR = 3_600_000;
const client = makeSession({ account: "client" });

function viewing(over: Partial<Viewing> = {}): Viewing {
  return {
    id: ID,
    listing: LISTING,
    title: "Corner house, DHA 5",
    thread: null,
    agent_name: "Sara Khan",
    scheduled_at: new Date(Date.now() + 48 * HOUR).toISOString(),
    local_start: "2026-12-09T15:00",
    timezone: "Asia/Karachi",
    duration_minutes: 30,
    status: "confirmed",
    location: "Gate 2, DHA Phase 5",
    meeting_url: "",
    participants: ["Ali"],
    created_at: "2026-12-01T10:00:00Z",
    ...over,
  } as Viewing;
}

function serveViewing(v: Viewing | (() => Response)) {
  server.use(http.get(apiUrl(`/viewings/${ID}/`), () => (typeof v === "function" ? v() : HttpResponse.json(v))));
}

function signedOut() {
  const qc = createTestQueryClient();
  qc.setQueryData(SESSION_QUERY_KEY, null);
  return qc;
}

describe("rules", () => {
  it("open = active status with the time ahead; feedback once it has ended", () => {
    const now = Date.now();
    const v = viewing();
    expect(isOpen(v, now)).toBe(true);
    expect(isOpen({ ...v, status: "cancelled" }, now)).toBe(false);
    expect(isOpen({ ...v, scheduled_at: new Date(now - HOUR).toISOString() }, now)).toBe(false);
    expect(canGiveFeedback(v, now)).toBe(false);
    expect(canGiveFeedback({ ...v, scheduled_at: new Date(now - HOUR).toISOString() }, now)).toBe(true);
    expect(canGiveFeedback({ ...v, scheduled_at: new Date(now - 10 * 60_000).toISOString() }, now)).toBe(false); // still on
    expect(canGiveFeedback({ ...v, status: "no_show", scheduled_at: new Date(now - HOUR).toISOString() }, now)).toBe(false);
  });

  it("message links open only the pages the backend names", () => {
    expect(safeLinkPath(`/viewings/${ID}`)).toBe(`/viewings/${ID}`);
    expect(safeLinkPath(`/viewings/${ID}/feedback`)).toBe(`/viewings/${ID}/feedback`);
    expect(safeLinkPath(`/threads/${ID}`)).toBe(`/threads/${ID}`);
    expect(safeLinkPath("https://evil.example/")).toBe("/");
    expect(safeLinkPath("//evil.example")).toBe("/");
    expect(safeLinkPath(undefined)).toBe("/");
  });

  it("days on the property's calendar", () => {
    expect(dayIn("Asia/Karachi", new Date("2026-12-07T20:30:00Z"))).toBe("2026-12-08");
    expect(addDays("2026-12-28", 7)).toBe("2027-01-04");
  });
});

describe("viewing page", () => {
  it("shows the visitor's viewing in the property's time, with what to do; accessible", async () => {
    serveViewing(viewing());
    const { container } = renderWithProviders(<ViewingEntry id={ID} page="viewing" />, { session: client });
    expect(await screen.findByRole("heading", { level: 1, name: "Corner house, DHA 5" })).toBeInTheDocument();
    expect(screen.getByText("Confirmed")).toBeInTheDocument();
    expect(screen.getByText("Gate 2, DHA Phase 5")).toBeInTheDocument();
    expect(screen.getByText("Sara Khan")).toBeInTheDocument();
    expect(screen.getByText("Ali")).toBeInTheDocument();
    expect(screen.getByText(/PKT|GMT\+5/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See the listing" })).toHaveAttribute("href", `/listings/${LISTING}`);
    for (const name of ["Add to calendar", "Change time", "Cancel viewing"]) expect(screen.getByRole("button", { name })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Give feedback" })).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("not the visitor's: hands over to the professional link resolver", async () => {
    serveViewing(() => apiError(404, "not_found", "Viewing not found."));
    renderWithProviders(<ViewingEntry id={ID} page="viewing" />, { session: makeSession({ role: "agent" }) });
    expect(await screen.findByText(`resolver ${ID}`)).toBeInTheDocument();
  });

  it("a one-page link for another object, or signed out: the WhatsApp-code sign-in on the page (FE-PUB-004)", async () => {
    serveViewing(() => apiError(401, "link_scope", "This link only opens one page."));
    mockPath = `/viewings/${ID}`;
    const { unmount } = renderWithProviders(<ViewingEntry id={ID} page="viewing" />, { session: client });
    expect(await screen.findByRole("heading", { name: "This link opens a different page" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in with a password" })).toHaveAttribute("href", `/login?next=${encodeURIComponent(`/viewings/${ID}`)}`);
    unmount();

    renderWithProviders(<ViewingEntry id={ID} page="viewing" />, { queryClient: signedOut() });
    expect(await screen.findByRole("heading", { name: "Sign in to see this page" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Send code" })).toBeInTheDocument();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("cancel asks first, then says the agent was told", async () => {
    let cancelled = false;
    serveViewing(viewing());
    server.use(
      http.post(apiUrl(`/viewings/${ID}/cancel/`), () => {
        cancelled = true;
        return HttpResponse.json(viewing({ status: "cancelled" }));
      }),
    );
    renderWithProviders(<ViewingEntry id={ID} page="viewing" />, { session: client });
    fireEvent.click(await screen.findByRole("button", { name: "Cancel viewing" }));
    const dialog = await screen.findByRole("dialog", { name: "Cancel this viewing?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel viewing" }));
    expect(await screen.findByText("Viewing cancelled. The agent has been told.")).toBeInTheDocument();
    expect(cancelled).toBe(true);
    expect(screen.getByText("Cancelled")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Change time" })).not.toBeInTheDocument();
  });

  it("change time: free slots by day, pick one, move; a taken slot says so", async () => {
    serveViewing(viewing());
    let body: unknown = null;
    let attempt = 0;
    server.use(
      http.get(apiUrl("/viewing-slots/"), ({ request }) => {
        const q = new URL(request.url).searchParams;
        expect(q.get("listing")).toBe(LISTING);
        expect(q.get("days")).toBe("7");
        return HttpResponse.json({
          timezone: "Asia/Karachi",
          slots: [
            { id: "s1", start: "2026-12-10T10:00:00Z", end: "2026-12-10T10:30:00Z", local_start: "2026-12-10T15:00" },
            { id: "s2", start: "2026-12-10T11:00:00Z", end: "2026-12-10T11:30:00Z", local_start: "2026-12-10T16:00" },
          ],
        });
      }),
      http.post(apiUrl(`/viewings/${ID}/reschedule/`), async ({ request }) => {
        body = await request.json();
        if (attempt++ === 0) return apiError(409, "viewing.slot_taken", "This time is not available any more.");
        return HttpResponse.json(viewing({ status: "rescheduled", scheduled_at: "2026-12-10T11:00:00Z" }));
      }),
    );
    renderWithProviders(<ViewingEntry id={ID} page="viewing" />, { session: client });
    fireEvent.click(await screen.findByRole("button", { name: "Change time" }));
    const dialog = await screen.findByRole("dialog", { name: "Choose a new time" });
    expect(within(dialog).getByText("Times are local to the property (Pakistan Standard Time).")).toBeInTheDocument();
    fireEvent.click(await within(dialog).findByRole("button", { name: "15:00" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Move viewing" }));
    expect(await within(dialog).findByText("Someone just took that time. Please choose another.")).toBeInTheDocument();
    expect(body).toEqual({ slot_id: "s1" });
    fireEvent.click(within(dialog).getByRole("button", { name: "16:00" }));
    expect(within(dialog).getByRole("button", { name: "16:00" })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(within(dialog).getByRole("button", { name: "Move viewing" }));
    expect(await screen.findByText(/^Moved to .*The agent has been told\.$/)).toBeInTheDocument();
    expect(body).toEqual({ slot_id: "s2" });
    expect(screen.getByText("Moved")).toBeInTheDocument();
  });

  it("change time from a one-page link: free times need a sign-in", async () => {
    serveViewing(viewing());
    server.use(http.get(apiUrl("/viewing-slots/"), () => apiError(401, "link_scope", "This link only opens one page.")));
    renderWithProviders(<ViewingEntry id={ID} page="viewing" />, { session: client });
    fireEvent.click(await screen.findByRole("button", { name: "Change time" }));
    expect(await screen.findByText("Sign in to see free times")).toBeInTheDocument();
  });

  it("change time when the listing no longer takes bookings: says so, offers the enquiry, no Move button (UX-AUD-108)", async () => {
    serveViewing(viewing({ thread: "th1" }));
    server.use(http.get(apiUrl("/viewing-slots/"), () => apiError(404, "not_found", "Listing not found.")));
    renderWithProviders(<ViewingEntry id={ID} page="viewing" />, { session: client });
    fireEvent.click(await screen.findByRole("button", { name: "Change time" }));
    const dialog = await screen.findByRole("dialog", { name: "Choose a new time" });
    expect(await within(dialog).findByText("This listing is no longer open for bookings")).toBeInTheDocument();
    expect(within(dialog).queryByText("Listing not found.")).not.toBeInTheDocument();
    expect(within(dialog).getByRole("link", { name: "Message the agent" })).toHaveAttribute("href", "/threads/th1");
    expect(within(dialog).queryByRole("button", { name: "Move viewing" })).not.toBeInTheDocument();
    expect(within(dialog).queryByRole("button", { name: "Later" })).not.toBeInTheDocument();
  });

  it("free times are grouped under the day of the week (UX-AUD-109)", async () => {
    serveViewing(viewing());
    server.use(
      http.get(apiUrl("/viewing-slots/"), () =>
        HttpResponse.json({ timezone: "Asia/Karachi", slots: [{ id: "s1", start: "2026-12-10T10:00:00Z", end: "2026-12-10T10:30:00Z", local_start: "2026-12-10T15:00" }] }),
      ),
    );
    renderWithProviders(<ViewingEntry id={ID} page="viewing" />, { session: client });
    fireEvent.click(await screen.findByRole("button", { name: "Change time" }));
    expect(await screen.findByRole("group", { name: "Thursday, 10 Dec 2026" })).toBeInTheDocument();
  });

  it("add to calendar downloads the invite", async () => {
    serveViewing(viewing());
    let asked = false;
    server.use(
      http.get(apiUrl(`/viewings/${ID}/calendar.ics`), () => {
        asked = true;
        return new HttpResponse("BEGIN:VCALENDAR\r\nEND:VCALENDAR\r\n", { headers: { "Content-Type": "text/calendar" } });
      }),
    );
    const create = jest.fn(() => "blob:invite");
    const revoke = jest.fn();
    Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke });
    const click = jest.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    renderWithProviders(<ViewingEntry id={ID} page="viewing" />, { session: client });
    fireEvent.click(await screen.findByRole("button", { name: "Add to calendar" }));
    await waitFor(() => expect(revoke).toHaveBeenCalledWith("blob:invite"));
    expect(asked).toBe(true);
    expect(click).toHaveBeenCalled();
    click.mockRestore();
  });

  it("after the visit: a way to give feedback, no changes", async () => {
    serveViewing(viewing({ scheduled_at: new Date(Date.now() - 3 * HOUR).toISOString() }));
    renderWithProviders(<ViewingEntry id={ID} page="viewing" />, { session: client });
    expect(await screen.findByRole("link", { name: "Give feedback" })).toHaveAttribute("href", `/viewings/${ID}/feedback`);
    expect(screen.queryByRole("button", { name: "Cancel viewing" })).not.toBeInTheDocument();
  });
});

describe("feedback", () => {
  it("before the visit ends: says when it's possible", async () => {
    serveViewing(viewing());
    renderWithProviders(<ViewingEntry id={ID} page="feedback" />, { session: client });
    expect(await screen.findByText("You can give feedback after the visit.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Send feedback" })).not.toBeInTheDocument();
  });

  it("asks for a rating, then sends rating, interest and note; accessible", async () => {
    serveViewing(viewing({ scheduled_at: new Date(Date.now() - 3 * HOUR).toISOString() }));
    let body: unknown = null;
    server.use(
      http.get(apiUrl(`/viewings/${ID}/feedback/`), () => apiError(404, "not_found", "No feedback yet.")),
      http.post(apiUrl(`/viewings/${ID}/feedback/`), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ side: "user", rating: 4, interested: true, notes: "Nice", updated_at: "2026-12-07T10:00:00Z" });
      }),
    );
    const { container } = renderWithProviders(<ViewingEntry id={ID} page="feedback" />, { session: client });
    fireEvent.click(await screen.findByRole("button", { name: "Send feedback" }));
    expect(await screen.findByText("Choose a rating.")).toBeInTheDocument();
    expect(body).toBeNull();
    expect(await axe(container)).toHaveNoViolations();
    fireEvent.click(screen.getByLabelText("4 · Very good"));
    fireEvent.click(screen.getByLabelText("Yes"));
    fireEvent.change(screen.getByLabelText("Anything to add? (optional)"), { target: { value: "  Nice garden  " } });
    fireEvent.click(screen.getByRole("button", { name: "Send feedback" }));
    expect(await screen.findByText("Thank you!")).toBeInTheDocument();
    expect(body).toEqual({ rating: 4, interested: true, notes: "Nice garden" });
  });

  it("an earlier answer fills the form and says when it was sent; sending again replaces it (FBG-101)", async () => {
    serveViewing(viewing({ scheduled_at: new Date(Date.now() - 3 * HOUR).toISOString() }));
    let body: unknown = null;
    server.use(
      http.get(apiUrl(`/viewings/${ID}/feedback/`), () => HttpResponse.json({ side: "user", rating: 3, interested: false, notes: "Small kitchen", updated_at: "2026-12-07T10:00:00Z" })),
      http.post(apiUrl(`/viewings/${ID}/feedback/`), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ side: "user", rating: 5, interested: false, notes: "Small kitchen", updated_at: "2026-12-08T10:00:00Z" });
      }),
    );
    const { container } = renderWithProviders(<ViewingEntry id={ID} page="feedback" />, { session: client });
    expect(await screen.findByText(/You sent feedback on .*7.*2026/)).toBeInTheDocument();
    expect(screen.getByLabelText("3 · Good")).toBeChecked();
    expect(screen.getByLabelText("No")).toBeChecked();
    expect(screen.getByLabelText("Anything to add? (optional)")).toHaveValue("Small kitchen");
    expect(await axe(container)).toHaveNoViolations();
    fireEvent.click(screen.getByLabelText("5 · Excellent"));
    fireEvent.click(screen.getByRole("button", { name: "Update feedback" }));
    expect(await screen.findByText("Thank you!")).toBeInTheDocument();
    expect(body).toEqual({ rating: 5, interested: false, notes: "Small kitchen" });
  });
});

describe("message link", () => {
  it("trades the token once and opens the page", async () => {
    let calls = 0;
    server.use(
      http.post(apiUrl("/auth/link-token/exchange/"), async ({ request }) => {
        calls++;
        expect(await request.json()).toEqual({ token: "tok" });
        return HttpResponse.json({ scope: "viewing_feedback", object_id: ID, path: `/viewings/${ID}/feedback`, access: "a", expires_in: 1800 });
      }),
    );
    renderWithProviders(<LinkPage token="tok" />, { queryClient: signedOut() });
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith(`/viewings/${ID}/feedback`));
    expect(calls).toBe(1);
  });

  it("someone signed in keeps the full session (renewed after the trade)", async () => {
    let refreshed = false;
    server.use(
      http.post(apiUrl("/auth/link-token/exchange/"), () => HttpResponse.json({ path: `/viewings/${ID}` })),
      http.post(apiUrl("/auth/token/refresh/"), () => {
        refreshed = true;
        return HttpResponse.json({});
      }),
    );
    renderWithProviders(<LinkPage token="tok" />, { session: client });
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith(`/viewings/${ID}`));
    expect(refreshed).toBe(true);
  });

  it("used / expired links say so and offer sign-in; a strange path goes home", async () => {
    server.use(http.post(apiUrl("/auth/link-token/exchange/"), () => apiError(400, "link_token.used", "This link is no longer valid.")));
    const { unmount } = renderWithProviders(<LinkPage token="tok" />, { queryClient: signedOut() });
    expect(await screen.findByRole("heading", { name: "This link was already used" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", "/login");
    unmount();
    server.use(http.post(apiUrl("/auth/link-token/exchange/"), () => HttpResponse.json({ path: "https://evil.example/" })));
    renderWithProviders(<LinkPage token="tok2" />, { queryClient: signedOut() });
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith("/"));
  });
});

describe("saved search", () => {
  const SID = "7c1d2e3f-4a5b-4c6d-8e7f-9a0b1c2d3e4f";
  const search = {
    id: SID,
    name: "Houses in DHA",
    criteria: { market: "PK", purpose: "sale", location: { free_text: "DHA Lahore" }, price: { max: 30000000, currency: "PKR" }, bedrooms: { min: 3 } },
    frequency: "daily",
    channel: "whatsapp",
    is_active: true,
    paused_reason: "",
    last_alert_at: "2026-12-06T09:00:00Z",
    created_at: "2026-11-01T09:00:00Z",
  };

  it("stop link works signed out: one button pauses the search", async () => {
    mockSearch = "stop=signed-token";
    mockPath = `/saved-searches/${SID}`;
    let token: unknown = null;
    server.use(
      http.post(apiUrl("/saved-search-stop/"), async ({ request }) => {
        token = ((await request.json()) as { token: string }).token;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    const { container } = renderWithProviders(<SavedSearchPage id={SID} />, { queryClient: signedOut() });
    expect(screen.getByRole("heading", { name: "Stop these alerts?" })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    fireEvent.click(screen.getByRole("button", { name: "Stop alerts" }));
    expect(await screen.findByText("Alerts stopped")).toBeInTheDocument();
    expect(token).toBe("signed-token");
    expect(screen.getByRole("link", { name: "Sign in" })).toHaveAttribute("href", `/login?next=${encodeURIComponent(`/saved-searches/${SID}`)}`);
  });

  it("an invalid stop link says so", async () => {
    mockSearch = "stop=bad";
    server.use(http.post(apiUrl("/saved-search-stop/"), () => apiError(400, "validation_error", "Invalid link.")));
    renderWithProviders(<SavedSearchPage id={SID} />, { queryClient: signedOut() });
    fireEvent.click(screen.getByRole("button", { name: "Stop alerts" }));
    expect(await screen.findByText("This stop link isn't valid. Sign in to manage your alerts.")).toBeInTheDocument();
  });

  it("signed in: what it looks for, alerts (frequency, pause), matches; accessible", async () => {
    const patches: unknown[] = [];
    let searchBody: Record<string, unknown> | null = null;
    server.use(
      http.get(apiUrl(`/me/saved-searches/${SID}/`), () => HttpResponse.json(search)),
      http.patch(apiUrl(`/me/saved-searches/${SID}/`), async ({ request }) => {
        const b = (await request.json()) as Record<string, unknown>;
        patches.push(b);
        return HttpResponse.json({ ...search, ...(b.is_active === false ? { is_active: false, paused_reason: "user" } : {}), ...(b.frequency ? { frequency: b.frequency } : {}) });
      }),
      http.post(apiUrl("/search/"), async ({ request }) => {
        searchBody = (await request.json()) as Record<string, unknown>;
        const card = (id: string, title: string) => ({ id, ref_no: "RT-1", title, city: "Lahore", location: "DHA", price: 25000000, currency: "PKR", price_type: "total", purpose: "sale", category: "residential", subtype: null, size: "10 Marla", bedrooms: 4, bathrooms: 3, verified: true });
        return HttpResponse.json({ results: [{ listing: card("a", "Family home") }, { listing: card("b", "Corner plot") }], total: 2 });
      }),
    );
    const { container } = renderWithProviders(<SavedSearchPage id={SID} />, { session: client });
    expect(await screen.findByRole("heading", { level: 1, name: "Houses in DHA" })).toBeInTheDocument();
    const chips = screen.getByRole("list", { name: "What it looks for" });
    expect(within(chips).getByText("To buy")).toBeInTheDocument();
    expect(within(chips).getByText("DHA Lahore")).toBeInTheDocument();
    expect(within(chips).getByText("3 bedrooms +")).toBeInTheDocument();
    expect(screen.getByText("WhatsApp")).toBeInTheDocument();
    expect(await screen.findByRole("link", { name: /Family home/ })).toHaveAttribute("href", "/listings/a");
    expect(searchBody).toMatchObject({ market: "PK", purpose: "sale", limit: 12 });
    expect(await axe(container)).toHaveNoViolations();

    fireEvent.click(screen.getByRole("button", { name: "Pause alerts" }));
    expect(await screen.findByText("Alerts are paused.")).toBeInTheDocument();
    expect(patches).toEqual([{ is_active: false }]);
    expect(screen.getByRole("button", { name: "Turn alerts back on" })).toBeInTheDocument();
  });

  it("places by name from `places`; the backend summary only when no chip can be said (FBG-100)", async () => {
    const withPlaces = { ...search, criteria: { ...search.criteria, location: { location_ids: [11, 12] } }, places: [{ id: 11, name: "Gulberg" }, { id: 12, name: "Model Town" }], summary: "x" };
    server.use(
      http.get(apiUrl(`/me/saved-searches/${SID}/`), () => HttpResponse.json(withPlaces)),
      http.post(apiUrl("/search/"), () => HttpResponse.json({ results: [], total: 0 })),
    );
    const { unmount } = renderWithProviders(<SavedSearchPage id={SID} />, { session: client });
    const chips = await screen.findByRole("list", { name: "What it looks for" });
    expect(within(chips).getByText("Gulberg")).toBeInTheDocument();
    expect(within(chips).getByText("Model Town")).toBeInTheDocument();
    expect(screen.queryByText("x")).not.toBeInTheDocument();
    unmount();
    const opaque = { ...search, criteria: { market: "PK" }, places: [], summary: "Anything to buy in Pakistan" };
    server.use(http.get(apiUrl(`/me/saved-searches/${SID}/`), () => HttpResponse.json(opaque)));
    renderWithProviders(<SavedSearchPage id={SID} />, { session: client });
    expect(await screen.findByText("Anything to buy in Pakistan")).toBeInTheDocument();
    expect(screen.queryByRole("list", { name: "What it looks for" })).not.toBeInTheDocument();
  });

  it("not this account's search", async () => {
    server.use(http.get(apiUrl(`/me/saved-searches/${SID}/`), () => apiError(404, "not_found", "Not found.")));
    renderWithProviders(<SavedSearchPage id={SID} />, { session: client });
    expect(await screen.findByRole("heading", { name: "Saved search not found" })).toBeInTheDocument();
  });
});
