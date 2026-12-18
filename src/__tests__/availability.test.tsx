/**
 * FE-CAL-002 viewing hours (SCR-ORG-041) against backend shapes
 * (pakpropai@0dc22d9, AvailabilityView `GET/PUT availability/`).
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ToastProvider } from "@/components/ui/Toast";
import { AvailabilityPage, fromApi, toApi, validate, weeklyMinutes, type ApiAvailability } from "@/features/availability";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";
import { TEST_ORG_ID, makeSession } from "@/test/fixtures";

setupMswServer();
beforeAll(() => {
  Element.prototype.hasPointerCapture = jest.fn(() => false);
  Element.prototype.releasePointerCapture = jest.fn();
  Element.prototype.scrollIntoView = jest.fn();
});

const ZONE = "Asia/Karachi";
const SAVED: ApiAvailability = {
  rules: [
    { weekday: 0, start: "14:00:00", end: "18:00:00", timezone: ZONE, slot_minutes: 45 },
    { weekday: 0, start: "10:00:00", end: "13:00:00", timezone: ZONE, slot_minutes: 45 },
    { weekday: 5, start: "11:00:00", end: "15:00:00", timezone: ZONE, slot_minutes: 45 },
  ],
  exceptions: [
    { date: "2099-01-02", available: false, start: null, end: null, timezone: ZONE },
    { date: "2099-01-03", available: false, start: "10:00:00", end: "12:00:00", timezone: ZONE },
    { date: "2099-01-04", available: true, start: "18:00:00", end: "20:00:00", timezone: ZONE },
  ],
};

describe("model", () => {
  it("reads the API (sorted, kinds, zone, slot length) and writes it back unchanged", () => {
    const h = fromApi(SAVED);
    expect(h.days[0]!.map((s) => `${s.start}-${s.end}`)).toEqual(["10:00-13:00", "14:00-18:00"]);
    expect(h.days[5]).toHaveLength(1);
    expect(h.slotMinutes).toBe(45);
    expect(h.timeZone).toBe(ZONE);
    expect(h.exceptions.map((x) => x.kind)).toEqual(["off", "offPart", "extra"]);
    expect(weeklyMinutes(h)).toBe(11 * 60);
    const back = toApi(h);
    expect(back.rules).toEqual([
      { weekday: 0, start: "10:00", end: "13:00", slot_minutes: 45, timezone: ZONE },
      { weekday: 0, start: "14:00", end: "18:00", slot_minutes: 45, timezone: ZONE },
      { weekday: 5, start: "11:00", end: "15:00", slot_minutes: 45, timezone: ZONE },
    ]);
    expect(back.exceptions[0]).toEqual({ date: "2099-01-02", available: false, start: null, end: null, timezone: ZONE });
    expect(back.exceptions[2]).toEqual({ date: "2099-01-04", available: true, start: "18:00", end: "20:00", timezone: ZONE });
  });

  it("finds reversed and overlapping hours, past and duplicate dates", () => {
    const h = fromApi(SAVED);
    h.days[0]![1]!.start = "12:00"; // overlaps 10–13
    h.days[5]![0]!.end = "10:00"; // before start
    h.exceptions.push({ ...h.exceptions[0]!, id: "dup" });
    h.exceptions.push({ id: "old", date: "2000-01-01", kind: "off", start: "", end: "" });
    const codes = validate(h, "2026-12-02").map((p) => `${p.where}:${p.code}`);
    expect(codes).toEqual(expect.arrayContaining(["day:overlap", "span:order", "exception:duplicate", "exception:past"]));
    expect(validate(fromApi(SAVED), "2026-12-02")).toEqual([]);
  });
});

function renderPage(session = { ...makeSession({ account: "agent", role: "agent", agentProfile: true }), timeZone: ZONE }) {
  return renderWithProviders(
    <ToastProvider>
      <AvailabilityPage orgId={TEST_ORG_ID} />
    </ToastProvider>,
    { session, orgId: TEST_ORG_ID },
  );
}

describe("Viewing hours page", () => {
  it("shows saved hours; edits, blocks an overlap, then saves everything with PUT; no axe violations", async () => {
    let put: ApiAvailability | null = null;
    server.use(
      http.get(apiUrl("/availability/"), () => HttpResponse.json(SAVED)),
      http.put(apiUrl("/availability/"), async ({ request }) => {
        put = (await request.json()) as ApiAvailability;
        return HttpResponse.json(put);
      }),
    );
    const view = renderPage();
    expect(await screen.findByText("Times are in Pakistan Standard Time")).toBeInTheDocument();
    expect(screen.getByText("11 hours a week")).toBeInTheDocument();
    expect(screen.getByRole("switch", { name: "Monday" })).toBeChecked();
    expect(screen.getByRole("switch", { name: "Tuesday" })).not.toBeChecked();
    expect(screen.getByRole("button", { name: "Save hours" })).toBeDisabled();
    expect(await axe(view.container)).toHaveNoViolations();

    // Tuesday on (10–18 by default) and an overlapping second range.
    fireEvent.click(screen.getByRole("switch", { name: "Tuesday" }));
    expect(screen.getByLabelText("Tuesday, hours 1, from")).toHaveValue("10:00");
    fireEvent.click(within(screen.getByRole("switch", { name: "Tuesday" }).closest("li")!).getByRole("button", { name: "Add hours" }));
    fireEvent.change(screen.getByLabelText("Tuesday, hours 2, from"), { target: { value: "17:00" } });
    expect(screen.getByText("You have unsaved changes")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save hours" }));
    expect(await screen.findByText("These hours overlap.")).toBeInTheDocument();
    expect(put).toBeNull();

    fireEvent.change(screen.getByLabelText("Tuesday, hours 2, from"), { target: { value: "18:00" } });
    expect(screen.queryByText("These hours overlap.")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save hours" }));
    expect(await screen.findByText("Viewing hours saved.")).toBeInTheDocument();
    expect(put!.rules.filter((r) => r.weekday === 1)).toEqual([
      { weekday: 1, start: "10:00", end: "18:00", slot_minutes: 45, timezone: ZONE },
      { weekday: 1, start: "18:00", end: "20:00", slot_minutes: 45, timezone: ZONE },
    ]);
    expect(put!.exceptions).toHaveLength(3);
  });

  it("copies Monday to Tuesday–Friday; adds a day off; discard restores", async () => {
    server.use(http.get(apiUrl("/availability/"), () => HttpResponse.json(SAVED)));
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Copy to Tuesday–Friday" }));
    for (const day of ["Tuesday", "Wednesday", "Thursday", "Friday"]) expect(screen.getByRole("switch", { name: day })).toBeChecked();
    expect(screen.getByRole("switch", { name: "Saturday" })).toBeChecked(); // untouched
    expect(screen.getByText("You have unsaved changes")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Add a date" }));
    expect(screen.getByLabelText("Date 4")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Discard" }));
    expect(screen.getByRole("switch", { name: "Tuesday" })).not.toBeChecked();
    expect(screen.queryByLabelText("Date 4")).not.toBeInTheDocument();
  });

  it("server refusal is shown; no agent profile (403) and no capability have their own states", async () => {
    server.use(
      http.get(apiUrl("/availability/"), () => HttpResponse.json({ rules: [], exceptions: [] })),
      http.put(apiUrl("/availability/"), () => apiError(400, "validation_error", "Hours of one weekday overlap.")),
    );
    const first = renderPage();
    expect(await screen.findByText("0 hours a week")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("switch", { name: "Sunday" }));
    fireEvent.click(screen.getByRole("button", { name: "Save hours" }));
    expect(await screen.findByText("The hours weren't saved")).toBeInTheDocument();
    first.unmount();

    server.use(http.get(apiUrl("/availability/"), () => apiError(403, "permission_denied", "Forbidden.")));
    const second = renderPage();
    expect(await screen.findByText("No agent profile")).toBeInTheDocument();
    second.unmount();

    renderPage({ ...makeSession({ account: "developer", role: "owner" }), timeZone: ZONE });
    expect(screen.getByText("You can't set viewing hours")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByText("Weekly hours")).not.toBeInTheDocument());
  });
});
