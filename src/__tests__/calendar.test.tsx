/**
 * FE-CAL-001 Calendar (SCR-ORG-040/042/043) against backend shapes
 * (pakpropai@b25ddb2, AppointmentViewSet): agenda views, drawer actions,
 * feedback, new appointment, zone-aware times.
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ToastProvider } from "@/components/ui/Toast";
import { CalendarPage, isoToWall, mondayOf, wallToIso, weekRange, type Appointment } from "@/features/calendar";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, page, server, setupMswServer } from "@/test/server";
import { TEST_ORG_ID, makeSession } from "@/test/fixtures";

let mockSearch = "";
const mockReplace = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn() }),
  usePathname: () => "/w/org/calendar",
  useSearchParams: () => new URLSearchParams(mockSearch),
}));

setupMswServer();
beforeAll(() => {
  Element.prototype.hasPointerCapture = jest.fn(() => false);
  Element.prototype.releasePointerCapture = jest.fn();
  Element.prototype.scrollIntoView = jest.fn();
});
beforeEach(() => {
  mockSearch = "";
  mockReplace.mockReset();
});

const ZONE = "Asia/Karachi";
const HOUR = 3_600_000;
const at = (hoursFromNow: number) => new Date(Math.round((Date.now() + hoursFromNow * HOUR) / 60_000) * 60_000).toISOString();

function appt(id: string, hoursFromNow: number, extra: Partial<Appointment> = {}): Appointment {
  return {
    id, lead: `lead-${id}`, lead_name: `Client ${id}`, lead_phone: "+923001112233", property: "p1", property_title: "10 marla house",
    agent: 7, agent_name: "Sara Agent", scheduled_at: at(hoursFromNow), duration_minutes: 60, status: "scheduled",
    notes: "", location: "Main gate", meeting_url: "", participants: [], timezone: ZONE,
    created_at: at(-100), updated_at: at(-100), ...extra,
  };
}

const owner = () => ({ ...makeSession({ account: "developer", role: "owner" }), timeZone: ZONE });
const agent = () => ({ ...makeSession({ account: "agent", role: "agent", agentProfile: true }), timeZone: ZONE });

function renderCalendar(session = owner()) {
  return renderWithProviders(
    <ToastProvider>
      <CalendarPage orgId={TEST_ORG_ID} />
    </ToastProvider>,
    { session, orgId: TEST_ORG_ID },
  );
}

describe("zone-aware times", () => {
  it("reads a wall-clock time in the property's zone, both ways, across DST", () => {
    expect(wallToIso("2026-12-05T15:30", ZONE)).toBe("2026-12-05T10:30:00.000Z");
    expect(isoToWall("2026-12-05T10:30:00.000Z", ZONE)).toBe("2026-12-05T15:30");
    expect(wallToIso("2026-07-01T09:00", "Europe/London")).toBe("2026-07-01T08:00:00.000Z");
    expect(wallToIso("2026-01-01T09:00", "Europe/London")).toBe("2026-01-01T09:00:00.000Z");
    expect(wallToIso("nope", ZONE)).toBeNull();
  });
});

describe("Calendar · agenda", () => {
  it("upcoming: one request, rescheduled visits included by the server (FBG-055), org scope read-only; no axe violations", async () => {
    const calls: string[] = [];
    server.use(
      http.get(apiUrl("/leads/appointments/"), ({ request }) => {
        const p = new URL(request.url).searchParams;
        calls.push(p.toString());
        return HttpResponse.json(page([appt("a", 2, { status: "confirmed" }), appt("moved", 26, { status: "rescheduled" }), appt("b", 50)]));
      }),
    );
    const view = renderCalendar();
    expect(await screen.findByText("Client a")).toBeInTheDocument();
    expect(screen.getByText("Client moved")).toBeInTheDocument();
    expect(calls).toEqual(["upcoming=true&page=1"]);
    const names = screen.getAllByText(/^Client /).map((n) => n.textContent);
    expect(names).toEqual(["Client a", "Client moved", "Client b"]);
    expect(screen.getAllByText("with", { exact: false })[0]).toHaveTextContent("with Sara Agent");
    expect(screen.getByRole("heading", { level: 1, name: "Calendar" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "New viewing" })).not.toBeInTheDocument();
    expect(await axe(view.container)).toHaveNoViolations();

    fireEvent.click(screen.getByText("Client b"));
    expect(mockReplace).toHaveBeenCalledWith("/w/org/calendar?open=b", { scroll: false });
  });

  it("past: newest first from the server (end=now, -scheduled_at), same cut-off for later pages, needs-outcome flagged", async () => {
    mockSearch = "view=past";
    const calls: URLSearchParams[] = [];
    const before = Date.now();
    server.use(
      http.get(apiUrl("/leads/appointments/"), ({ request }) => {
        const p = new URL(request.url).searchParams;
        calls.push(p);
        if (p.get("page") === "1")
          return HttpResponse.json({ count: 4, next: "x?page=2", previous: null, results: [appt("p3", -3), appt("p2", -48, { status: "no_show" }), appt("p1", -72, { status: "completed" })] });
        return HttpResponse.json({ count: 4, next: null, previous: "x?page=1", results: [appt("p0", -200, { status: "completed" })] });
      }),
    );
    renderCalendar();
    expect(await screen.findByText("Client p3")).toBeInTheDocument();
    const names = screen.getAllByText(/^Client /).map((n) => n.textContent);
    expect(names).toEqual(["Client p3", "Client p2", "Client p1"]);
    expect(screen.getByText("Needs outcome")).toBeInTheDocument();
    expect(calls[0]!.get("ordering")).toBe("-scheduled_at");
    expect(Date.parse(calls[0]!.get("end")!)).toBeGreaterThanOrEqual(before - 1000);
    expect(calls[0]!.has("status")).toBe(false);

    fireEvent.click(screen.getByRole("button", { name: "Show earlier viewings" }));
    expect(await screen.findByText("Client p0")).toBeInTheDocument();
    expect(calls[1]!.get("page")).toBe("2");
    expect(calls[1]!.get("end")).toBe(calls[0]!.get("end"));
  });

  it("empty upcoming and no access", async () => {
    server.use(http.get(apiUrl("/leads/appointments/"), () => HttpResponse.json(page([]))));
    const first = renderCalendar(agent());
    expect(await screen.findByText("No upcoming viewings")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "New viewing" })).toBeInTheDocument();
    first.unmount();

    renderCalendar({ ...makeSession({ account: "developer", role: "viewer" }), timeZone: ZONE });
    expect(screen.getByText("You can't see the calendar")).toBeInTheDocument();
  });
});

describe("Calendar · week (UX-AUD-113)", () => {
  it("weeks start on Monday, in the viewer's zone", () => {
    expect(mondayOf("2026-12-16")).toBe("2026-12-14");
    expect(mondayOf("2026-12-14")).toBe("2026-12-14");
    expect(mondayOf("2026-12-20")).toBe("2026-12-14");
    expect(mondayOf("2027-01-01")).toBe("2026-12-28");
    const w = weekRange("2026-12-14", ZONE);
    expect(w.start).toBe("2026-12-13T19:00:00.000Z");
    expect(w.end).toBe("2026-12-20T19:00:00.000Z");
    expect(w.days).toEqual(["2026-12-14", "2026-12-15", "2026-12-16", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20"]);
  });

  it("shows the seven days with every viewing on its day (all pages, any status); moves by week; opens a viewing", async () => {
    mockSearch = "view=week&week=2026-12-16";
    const calls: URLSearchParams[] = [];
    const on = (iso: string, id: string, extra: Partial<Appointment> = {}) => ({ ...appt(id, 0), scheduled_at: iso, ...extra });
    server.use(
      http.get(apiUrl("/leads/appointments/"), ({ request }) => {
        const p = new URL(request.url).searchParams;
        calls.push(p);
        if (p.get("page") === "1")
          return HttpResponse.json({ count: 3, next: "x?page=2", previous: null, results: [
            on("2026-12-14T05:00:00Z", "mon"), // Mon 10:00 Karachi
            on("2026-12-16T09:00:00Z", "wed", { status: "cancelled" }),
          ] });
        return HttpResponse.json({ count: 3, next: null, previous: "x?page=1", results: [on("2026-12-20T13:00:00Z", "sun", { status: "confirmed" })] });
      }),
    );
    const view = renderCalendar();
    expect(await screen.findByText("Client sun")).toBeInTheDocument();
    expect(calls.map((c) => c.get("page"))).toEqual(["1", "2"]);
    expect(calls[0]!.get("start")).toBe("2026-12-13T19:00:00.000Z");
    expect(calls[0]!.get("end")).toBe("2026-12-20T19:00:00.000Z");
    expect(calls[0]!.get("ordering")).toBe("scheduled_at");
    expect(calls[0]!.has("upcoming")).toBe(false);

    const day = (name: RegExp) => screen.getByRole("region", { name });
    expect(within(day(/Monday, 14 Dec 2026/)).getByText("Client mon")).toBeInTheDocument();
    expect(within(day(/Monday, 14 Dec 2026/)).getByText("10:00")).toBeInTheDocument();
    expect(within(day(/Wednesday, 16 Dec 2026/)).getByText("Cancelled")).toBeInTheDocument();
    expect(within(day(/Sunday, 20 Dec 2026/)).getByText("Client sun")).toBeInTheDocument();
    expect(within(day(/Tuesday, 15 Dec 2026/)).getByText("No viewings")).toBeInTheDocument();
    expect(screen.getByText(/14 Dec 2026 – 20 Dec 2026/)).toHaveTextContent("3 viewings");
    expect(await axe(view.container)).toHaveNoViolations();

    fireEvent.click(screen.getByText("Client sun"));
    expect(mockReplace).toHaveBeenLastCalledWith("/w/org/calendar?view=week&week=2026-12-16&open=sun", { scroll: false });
    fireEvent.click(screen.getByRole("button", { name: "Next week" }));
    expect(mockReplace).toHaveBeenLastCalledWith("/w/org/calendar?view=week&week=2026-12-21", { scroll: false });
    fireEvent.click(screen.getByRole("button", { name: "Previous week" }));
    expect(mockReplace).toHaveBeenLastCalledWith("/w/org/calendar?view=week&week=2026-12-07", { scroll: false });
    view.unmount();

    // From another week, "This week" goes back (it is disabled on the current week).
    mockSearch = "view=week&week=2020-01-08";
    renderCalendar();
    expect(await screen.findByRole("region", { name: /Monday, 6 Jan 2020/ })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "This week" }));
    expect(mockReplace).toHaveBeenLastCalledWith("/w/org/calendar?view=week", { scroll: false });
  });

  it("staff can narrow any view to one agent; agents get no filter", async () => {
    mockSearch = "agent=8";
    const calls: URLSearchParams[] = [];
    server.use(
      http.get(apiUrl("/leads/tasks/assignees/"), () => HttpResponse.json([{ id: 7, name: "Sara Agent" }, { id: 8, name: "Bilal Agent" }])),
      http.get(apiUrl("/leads/appointments/"), ({ request }) => {
        calls.push(new URL(request.url).searchParams);
        return HttpResponse.json(page([appt("a", 2, { agent: 8, agent_name: "Bilal Agent" })]));
      }),
    );
    const first = renderCalendar();
    expect(await screen.findByText("Client a")).toBeInTheDocument();
    expect(calls[0]!.get("agent")).toBe("8");
    expect(await screen.findByRole("combobox", { name: "Agent" })).toHaveTextContent("Bilal Agent");
    // One agent chosen: the rows don't repeat "with Bilal Agent".
    expect(screen.queryByText(/with Bilal Agent/)).not.toBeInTheDocument();
    first.unmount();

    mockSearch = "agent=8";
    calls.length = 0;
    renderCalendar(agent());
    expect(await screen.findByText("Client a")).toBeInTheDocument();
    expect(calls[0]!.has("agent")).toBe(false);
    expect(screen.queryByRole("combobox", { name: "Agent" })).not.toBeInTheDocument();
  });
});

describe("Calendar · drawer", () => {
  function withOpen(a: Appointment, list: Appointment[] = [a]) {
    mockSearch = `open=${a.id}`;
    server.use(
      http.get(apiUrl("/leads/appointments/"), () => HttpResponse.json(page(list))),
      http.get(apiUrl(`/leads/appointments/${a.id}/`), () => HttpResponse.json(a)),
    );
  }

  it("staff see the details read-only, time in the property's zone", async () => {
    withOpen(appt("a", 30, { participants: ["Brother"], notes: "Bring documents", meeting_url: "https://meet.example/x" }));
    renderCalendar();
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByText("Main gate")).toBeInTheDocument();
    expect(within(dialog).getAllByText("Client a").length).toBeGreaterThan(0);
    expect(within(dialog).getByText("Main gate")).toBeInTheDocument();
    expect(within(dialog).getByText("Brother")).toBeInTheDocument();
    expect(within(dialog).getByRole("link", { name: /Join link/ })).toHaveAttribute("rel", "noopener noreferrer");
    expect(within(dialog).getByRole("link", { name: /\+92/ })).toHaveAttribute("href", "tel:+923001112233");
    expect(within(dialog).queryByRole("button", { name: "Confirm" })).not.toBeInTheDocument();
    expect(within(dialog).queryByText("Update")).not.toBeInTheDocument();
  });

  it("agent confirms, reschedules in the property's zone (409 shown on the field), cancels after confirming", async () => {
    const a = appt("a", 30);
    withOpen(a);
    const posted: Array<[string, unknown]> = [];
    let moveFails = true;
    server.use(
      http.post(apiUrl(`/leads/appointments/a/:action/`), async ({ params, request }) => {
        const body = await request.json();
        posted.push([String(params.action), body]);
        if (params.action === "reschedule" && moveFails) {
          moveFails = false;
          return apiError(409, "viewing.busy", "You already have a viewing at that time.");
        }
        const status = { confirm: "confirmed", cancel: "cancelled", reschedule: "rescheduled" }[String(params.action)] ?? "scheduled";
        return HttpResponse.json({ ...a, status, ...(body as object) });
      }),
    );
    renderCalendar(agent());
    const dialog = await screen.findByRole("dialog");

    fireEvent.click(await within(dialog).findByRole("button", { name: "Confirm" }));
    expect(await screen.findByText("Viewing confirmed. The client is told.")).toBeInTheDocument();
    expect(posted[0]).toEqual(["confirm", {}]);

    fireEvent.click(within(dialog).getByRole("button", { name: "Reschedule" }));
    const input = within(dialog).getByLabelText(/New time/);
    const wall = isoToWall(new Date(Date.now() + 72 * HOUR), ZONE).slice(0, 10) + "T16:00";
    fireEvent.change(input, { target: { value: wall } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Move viewing" }));
    expect(await within(dialog).findByText("You already have a viewing at that time.")).toBeInTheDocument();
    expect(posted[1]).toEqual(["reschedule", { scheduled_at: wallToIso(wall, ZONE) }]);
    fireEvent.click(within(dialog).getByRole("button", { name: "Move viewing" }));
    expect(await screen.findByText("Viewing moved. The client is told.")).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel viewing" }));
    const confirm = await screen.findByRole("alertdialog").catch(() => screen.getAllByRole("dialog").at(-1)!);
    fireEvent.click(within(confirm).getByRole("button", { name: "Cancel viewing" }));
    await waitFor(() => expect(posted.at(-1)?.[0]).toBe("cancel"));
  });

  it("after the viewing: complete / no-show, client feedback shown, agent feedback saved", async () => {
    const a = appt("a", -3);
    withOpen(a);
    let saved: unknown = null;
    server.use(
      http.get(apiUrl("/leads/appointments/a/feedback/"), () =>
        HttpResponse.json([{ side: "user", rating: 4, interested: true, notes: "Nice garden", updated_at: at(-1) }]),
      ),
      http.post(apiUrl("/leads/appointments/a/feedback/"), async ({ request }) => {
        saved = await request.json();
        return HttpResponse.json({ side: "agent", ...(saved as object), updated_at: at(0) });
      }),
    );
    renderCalendar(agent());
    const dialog = await screen.findByRole("dialog");
    expect(await within(dialog).findByRole("button", { name: "Mark completed" })).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Client didn't come" })).toBeInTheDocument();
    expect(within(dialog).queryByRole("button", { name: "Confirm" })).not.toBeInTheDocument();

    expect(await within(dialog).findByText("Nice garden")).toBeInTheDocument();
    expect(within(dialog).getByText("4 of 5")).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Save feedback" }));
    expect(await within(dialog).findByText("Choose a rating.")).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("radio", { name: "5" }));
    fireEvent.click(within(dialog).getByRole("radio", { name: "No" }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Save feedback" }));
    await waitFor(() => expect(saved).toEqual({ rating: 5, interested: false, notes: "" }));
  });
});

describe("Calendar · new viewing", () => {
  it("books with the agent's own id, an idempotency key and the time in the agent's zone; busy slot shown on the time", async () => {
    server.use(
      http.get(apiUrl("/leads/appointments/"), () => HttpResponse.json(page([]))),
      http.get(apiUrl("/agents/me/"), () => HttpResponse.json({ id: 7, name: "Sara Agent" })),
      http.get(apiUrl("/leads/"), () => HttpResponse.json(page([{ id: "L1", name: "Ali Khan", phone: "+923001234567" }, { id: "L2", name: "Hina", phone: null }]))),
      http.get(apiUrl("/properties/"), () => HttpResponse.json(page([]))),
    );
    const bodies: Array<{ body: Record<string, unknown>; key: string | null }> = [];
    server.use(
      http.post(apiUrl("/leads/appointments/"), async ({ request }) => {
        bodies.push({ body: (await request.json()) as Record<string, unknown>, key: request.headers.get("Idempotency-Key") });
        if (bodies.length === 1) return apiError(409, "viewing.busy", "You already have a viewing at that time.");
        return HttpResponse.json(appt("new", 24), { status: 201 });
      }),
      http.post(apiUrl("/leads/appointments/:id/confirm/"), ({ params }) => {
        confirmed.push(String(params.id));
        return HttpResponse.json({ ...appt("new", 24), status: "confirmed" });
      }),
    );
    const confirmed: string[] = [];
    renderCalendar(agent());
    fireEvent.click(await screen.findByRole("button", { name: "New viewing" }));
    const dialog = await screen.findByRole("dialog");

    // Enabled once the agent profile has loaded.
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Book viewing" })).toBeEnabled());
    fireEvent.click(within(dialog).getByRole("button", { name: "Book viewing" }));
    expect(await within(dialog).findByText("Choose a lead.")).toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole("combobox", { name: /Client \(lead\)/ }));
    fireEvent.click(await screen.findByRole("option", { name: /Ali Khan/ }));
    const when = within(dialog).getByLabelText(/Date and time/) as HTMLInputElement;
    expect(when.value).toMatch(/T10:00$/);
    fireEvent.click(within(dialog).getByRole("button", { name: "Book viewing" }));

    expect(await within(dialog).findByText("You already have a viewing at that time.")).toBeInTheDocument();
    expect(bodies[0]!.body).toMatchObject({ lead: "L1", agent: 7, property: null, duration_minutes: 60, scheduled_at: wallToIso(when.value, ZONE) });
    expect(bodies[0]!.key).toBeTruthy();

    fireEvent.click(within(dialog).getByRole("button", { name: "Book viewing" }));
    // UX-AUD-018: "Tell the client now" is ticked by default: booked, then confirmed (which tells the client).
    expect(await screen.findByText("Viewing booked. The client is told.")).toBeInTheDocument();
    expect(confirmed).toEqual(["new"]);
    // Unchanged request → same key (a retry can't book twice).
    expect(bodies[1]!.key).toBe(bodies[0]!.key);
    expect(mockReplace).toHaveBeenCalledWith("/w/org/calendar?open=new", { scroll: false });
  });

  it("UX-AUD-018: unticked, the time is held and the client isn't told; a failed confirm says so", async () => {
    let failConfirm = false;
    const confirmed: string[] = [];
    server.use(
      http.get(apiUrl("/leads/appointments/"), () => HttpResponse.json(page([]))),
      http.get(apiUrl("/agents/me/"), () => HttpResponse.json({ id: 7, name: "Sara Agent" })),
      http.get(apiUrl("/leads/"), () => HttpResponse.json(page([{ id: "L1", name: "Ali Khan", phone: "+923001234567" }]))),
      http.get(apiUrl("/properties/"), () => HttpResponse.json(page([]))),
      http.post(apiUrl("/leads/appointments/"), () => HttpResponse.json(appt("new", 24), { status: 201 })),
      http.post(apiUrl("/leads/appointments/:id/confirm/"), ({ params }) => {
        confirmed.push(String(params.id));
        return failConfirm ? apiError(500, "server_error", "Something went wrong.") : HttpResponse.json({ ...appt("new", 24), status: "confirmed" });
      }),
    );
    const view = renderCalendar(agent());
    const book = async (tell: boolean) => {
      fireEvent.click(await screen.findByRole("button", { name: "New viewing" }));
      const dialog = await screen.findByRole("dialog");
      await waitFor(() => expect(within(dialog).getByRole("button", { name: "Book viewing" })).toBeEnabled());
      fireEvent.click(within(dialog).getByRole("combobox", { name: /Client \(lead\)/ }));
      fireEvent.click(await screen.findByRole("option", { name: /Ali Khan/ }));
      const box = within(dialog).getByRole("checkbox", { name: "Tell the client now" });
      expect(box).toBeChecked();
      if (!tell) fireEvent.click(box);
      fireEvent.click(within(dialog).getByRole("button", { name: "Book viewing" }));
    };
    await book(false);
    expect(await screen.findByText("Viewing booked. The client isn't told until you confirm it.")).toBeInTheDocument();
    expect(confirmed).toEqual([]);
    view.unmount();

    failConfirm = true;
    renderCalendar(agent());
    await book(true);
    expect(await screen.findByText("Viewing booked, but the client wasn't told")).toBeInTheDocument();
    expect(screen.getByText("Open the viewing and press Confirm to send them the confirmation.")).toBeInTheDocument();
    expect(confirmed).toEqual(["new"]);
  });

  it("UX-AUD-019: ?book=<lead> (from the lead or the chat) opens the form with that lead; closing clears it", async () => {
    mockSearch = "book=L2";
    server.use(
      http.get(apiUrl("/leads/appointments/"), () => HttpResponse.json(page([]))),
      http.get(apiUrl("/agents/me/"), () => HttpResponse.json({ id: 7, name: "Sara Agent" })),
      http.get(apiUrl("/leads/"), () => HttpResponse.json(page([{ id: "L1", name: "Ali Khan", phone: "+923001234567" }, { id: "L2", name: "Hina", phone: null }]))),
      http.get(apiUrl("/properties/"), () => HttpResponse.json(page([]))),
    );
    renderCalendar(agent());
    const dialog = await screen.findByRole("dialog");
    await waitFor(() => expect(within(dialog).getByRole("combobox", { name: /Client \(lead\)/ })).toHaveTextContent("Hina"));
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel" }));
    expect(mockReplace).toHaveBeenCalledWith("/w/org/calendar", { scroll: false });
  });
});
