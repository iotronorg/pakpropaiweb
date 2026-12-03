/** FE-CRM-012: add a lead by hand from the Leads list. */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { axe } from "jest-axe";
import { http, HttpResponse } from "msw";
import { ToastProvider } from "@/components/ui/Toast";
import { LeadsPage } from "@/features/leads";
import { TEST_ORG_ID, makeSession, type SessionOptions } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, page, server, setupMswServer } from "@/test/server";

const push = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn(), push }),
  usePathname: () => "/w/org/leads",
  useSearchParams: () => new URLSearchParams(),
}));

setupMswServer();
beforeAll(() => {
  Element.prototype.scrollIntoView = jest.fn();
  Element.prototype.hasPointerCapture = jest.fn(() => false);
  Element.prototype.releasePointerCapture = jest.fn();
});
beforeEach(() => push.mockReset());

type Sent = { body: Record<string, unknown>; key: string | null };

function setup(answer: () => Response, opts: SessionOptions = { account: "developer", role: "owner" }) {
  const sent: Sent[] = [];
  server.use(
    http.get(apiUrl("/leads/"), () => HttpResponse.json(page([]))),
    http.get(apiUrl("/leads/pipeline/stages/"), () => HttpResponse.json({ organization: TEST_ORG_ID, results: [] })),
    http.get(apiUrl("/leads/tasks/assignees/"), () => HttpResponse.json([{ id: 7, name: "Sara Agent" }])),
    http.post(apiUrl("/leads/"), async ({ request }) => {
      sent.push({ body: (await request.json()) as Record<string, unknown>, key: request.headers.get("Idempotency-Key") });
      return answer();
    }),
  );
  renderWithProviders(
    <ToastProvider>
      <LeadsPage orgId={TEST_ORG_ID} />
    </ToastProvider>,
    { session: makeSession(opts), orgId: TEST_ORG_ID },
  );
  return sent;
}

async function open() {
  fireEvent.click(await screen.findByRole("button", { name: "Add lead" }));
  return screen.findByRole("dialog");
}
const type = (label: RegExp, value: string) => fireEvent.change(within(screen.getByRole("dialog")).getByLabelText(label), { target: { value } });
const submit = () => fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Add lead" }));
function person() {
  type(/^Name/, " Ali ");
  type(/^Phone number/, "+923001234567");
}

it("checks the form, then sends only what was filled in and opens the lead", async () => {
  const sent = setup(() => HttpResponse.json({ id: "l9" }, { status: 201 }));
  const dialog = await open();
  expect(await axe(dialog)).toHaveNoViolations();
  submit();
  expect(screen.getByText("Enter the person's name.")).toBeInTheDocument();
  expect(screen.getByText("Enter a valid phone number.")).toBeInTheDocument();
  expect(sent).toHaveLength(0);
  person();
  type(/Budget from/, "900");
  type(/Budget to/, "100");
  submit();
  expect(screen.getByText(/lowest budget is above/)).toBeInTheDocument();
  type(/Budget from/, "50");
  submit();
  await waitFor(() => expect(push).toHaveBeenCalledWith(`/w/${TEST_ORG_ID}/leads/l9`));
  expect(sent[0]!.body).toEqual({ name: "Ali", phone: "+923001234567", budget_min: 50, budget_max: 100 });
  expect(sent[0]!.key).toBeTruthy();
});

it.each([
  ["l5", true],
  [null, false],
])("a number with an open lead: links to it only when it may be opened (%s)", async (leadId, linked) => {
  setup(() => HttpResponse.json({ detail: "x", lead_id: leadId, error_info: { status: 409, code: "lead.duplicate", message: "x" } }, { status: 409 }));
  await open();
  person();
  submit();
  expect(await screen.findByText(/already has an open lead/)).toBeInTheDocument();
  expect(screen.queryByRole("link", { name: "Open lead" }) !== null).toBe(linked);
  expect(push).not.toHaveBeenCalled();
});

it("trying again reuses the key; changing a detail makes a new one", async () => {
  const sent = setup(() => apiError(503, "x", "x"));
  await open();
  person();
  submit();
  await waitFor(() => expect(sent).toHaveLength(1));
  await screen.findByRole("alert");
  submit();
  await waitFor(() => expect(sent).toHaveLength(2));
  expect(sent[1]!.key).toBe(sent[0]!.key);
  await screen.findByRole("alert");
  type(/^Name/, "Ali Khan");
  submit();
  await waitFor(() => expect(sent).toHaveLength(3));
  expect(sent[2]!.key).not.toBe(sent[0]!.key);
});

it("server field errors land on their field", async () => {
  setup(() => apiError(400, "validation_error", "x", { phone: ["Phone must be in E.164 format."] }));
  await open();
  person();
  submit();
  expect(await screen.findByText("Phone must be in E.164 format.")).toBeInTheDocument();
});

it("agents add leads but don't choose an agent", async () => {
  setup(() => HttpResponse.json({ id: "l9" }, { status: 201 }), { account: "agent", role: "agent", agentProfile: true });
  const dialog = await open();
  expect(within(dialog).queryByLabelText("Agent")).toBeNull();
});

it("people without leads.create see no button", async () => {
  setup(() => HttpResponse.json({}), { account: "client", role: "viewer" });
  await screen.findByText("You can't see leads");
  expect(screen.queryByRole("button", { name: "Add lead" })).toBeNull();
});
