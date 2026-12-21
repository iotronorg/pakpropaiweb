/** QA-FE-007: the admin "Book Appointment" form: named fields, Escape closes it, a repeated error is announced again. */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import AdminAppointmentsPage from "@/app/admin/appointments/page";
import { renderWithProviders } from "@/test/render";
import { apiUrl, server, setupMswServer } from "@/test/server";

setupMswServer();

beforeEach(() => {
  server.use(
    http.get(apiUrl("/leads/appointments/"), () => HttpResponse.json({ count: 0, results: [] })),
    http.get(apiUrl("/agents/"), () => HttpResponse.json({ results: [{ id: 7, name: "Sana", phone: "+923001234567" }] })),
    http.get(apiUrl("/leads/"), () => HttpResponse.json({ results: [{ id: "L1", name: "Ali Khan", phone: "+923009998877" }] })),
    http.post(apiUrl("/leads/appointments/"), () => HttpResponse.json({ scheduled_at: ["That slot is taken."] }, { status: 400 })),
  );
});

async function openForm() {
  renderWithProviders(<AdminAppointmentsPage />);
  fireEvent.click(await screen.findByRole("button", { name: "+ Book Appointment" }));
  return screen.findByRole("dialog", { name: "Book Appointment" });
}

it("every field has an accessible name, and the open form has no axe violations", async () => {
  const dialog = await openForm();
  for (const name of [/^Lead/, "Property ID (UUID, optional)", "Assign Agent (optional)", /^Scheduled At/, "Duration (minutes)", "Notes"]) {
    expect(within(dialog).getByLabelText(name)).toBeInTheDocument();
  }
  expect(await axe(dialog)).toHaveNoViolations();
});

it("Escape closes the form", async () => {
  await openForm();
  fireEvent.keyDown(document, { key: "Escape" });
  await waitFor(() => expect(screen.queryByRole("dialog", { name: "Book Appointment" })).toBeNull());
});

it("a booking refused twice announces the error again", async () => {
  const dialog = await openForm();
  fireEvent.change(within(dialog).getByLabelText(/^Lead/), { target: { value: "Ali" } });
  fireEvent.click(await within(dialog).findByRole("button", { name: /Ali Khan/ }));
  fireEvent.change(within(dialog).getByLabelText(/^Scheduled At/), { target: { value: "2027-01-05T10:00" } });
  const book = within(dialog).getByRole("button", { name: "Book Appointment" });
  fireEvent.click(book);
  const first = await within(dialog).findByRole("alert");
  expect(first).toHaveTextContent("That slot is taken.");
  fireEvent.click(book);
  await waitFor(() => expect(within(dialog).queryByRole("alert")).toBeNull());
  const second = await within(dialog).findByRole("alert");
  expect(second).toHaveTextContent("That slot is taken.");
  expect(second).not.toBe(first);
});
