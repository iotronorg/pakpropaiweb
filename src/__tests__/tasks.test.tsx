/**
 * FE-CRM-004 Tasks (SCR-ORG-015/016) against backend shapes
 * (pakpropai@b25ddb2, LeadTaskViewSet): tabs → params, lead names (`lead_name`), tick to
 * complete with undo, create (agent / manager; lead found by `leads/?q=`, assignees from
 * `leads/tasks/assignees/`), edit an overdue task, cancel.
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ToastProvider } from "@/components/ui/Toast";
import { TasksPage, taskParams, type Task } from "@/features/tasks";
import { wallToIso } from "@/features/calendar";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, page, server, setupMswServer } from "@/test/server";
import { TEST_ORG_ID, makeSession } from "@/test/fixtures";

let mockSearch = "";
const mockReplace = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn() }),
  usePathname: () => "/w/org/tasks",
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
const at = (h: number) => new Date(Math.round((Date.now() + h * HOUR) / 60_000) * 60_000).toISOString();

function task(id: string, h: number, extra: Partial<Task> = {}): Task {
  return {
    id, lead: "L1", lead_name: "Ali Khan", kind: "call", title: `Task ${id}`, notes: "", due_at: at(h), remind_at: at(h - 0.25),
    assignee: 7, assignee_name: "Sara Agent", status: "open", overdue: h < 0, completed_at: null,
    created_at: at(-50), updated_at: at(-50), ...extra,
  };
}

const LEADS = [{ id: "L1", name: "Ali Khan", phone: "+923001234567" }, { id: "L2", name: "Hina", phone: null }];
const owner = () => ({ ...makeSession({ account: "developer", role: "owner" }), timeZone: ZONE });
const agent = () => ({ ...makeSession({ account: "agent", role: "agent", agentProfile: true }), timeZone: ZONE });

function mockApi(rows: Task[] = [task("a", 2)]) {
  const lists: string[] = [];
  const leadQueries: string[] = [];
  server.use(
    http.get(apiUrl("/leads/tasks/"), ({ request }) => {
      lists.push(new URL(request.url).searchParams.toString());
      return HttpResponse.json(page(rows));
    }),
    // `q`: name or phone prefix (FBG-015).
    http.get(apiUrl("/leads/"), ({ request }) => {
      const q = new URL(request.url).searchParams.get("q") ?? "";
      leadQueries.push(q);
      return HttpResponse.json(page(LEADS.filter((l) => !q || l.name.toLowerCase().startsWith(q.toLowerCase()) || (l.phone ?? "").startsWith(q))));
    }),
    http.get(apiUrl("/leads/:id/"), ({ params }) => {
      const l = LEADS.find((x) => x.id === params.id);
      return l ? HttpResponse.json(l) : apiError(404, "not_found", "Not found.");
    }),
    // Active agents and freelancers only, every staff role (FBG-056).
    http.get(apiUrl("/leads/tasks/assignees/"), () => HttpResponse.json([{ id: 7, name: "Sara Agent", user_id: "u7", employment_type: "internal" }, { id: 8, name: "Omar", user_id: "u8", employment_type: "freelance" }])),
  );
  return Object.assign(lists, { leadQueries });
}

function renderTasks(session = owner()) {
  return renderWithProviders(
    <ToastProvider>
      <TasksPage orgId={TEST_ORG_ID} />
    </ToastProvider>,
    { session, orgId: TEST_ORG_ID },
  );
}

it("maps tabs and filters to backend params", () => {
  expect(taskParams("today", false, null)).toEqual({ due: "today" });
  expect(taskParams("overdue", true, null)).toEqual({ due: "overdue", mine: "true" });
  expect(taskParams("done", false, "L1")).toEqual({ status: "done", lead: "L1" });
});

describe("Tasks list", () => {
  it("staff: today's tasks with lead names and assignees; tabs and Only mine in the URL; no axe violations", async () => {
    const lists = mockApi([task("a", 2), task("b", -1, { lead: "L2", lead_name: "Hina", assignee: null, assignee_name: null }), task("c", 3, { lead: "L9", lead_name: null, assignee: 8, assignee_name: "Omar" })]);
    const view = renderTasks();
    expect(await screen.findByText("Task a")).toBeInTheDocument();
    expect(await screen.findByText("Ali Khan")).toBeInTheDocument();
    expect(screen.getByText("Hina")).toBeInTheDocument();
    expect(screen.getByText("A lead")).toBeInTheDocument(); // no name on the row
    expect(screen.getByText("Sara Agent")).toBeInTheDocument();
    expect(screen.getByText("unassigned", { exact: false })).toBeInTheDocument();
    expect(screen.getByText("Overdue", { selector: "span" })).toBeInTheDocument();
    expect(lists[0]).toBe("due=today&page=1");
    expect(await axe(view.container)).toHaveNoViolations();

    fireEvent.mouseDown(screen.getByRole("tab", { name: "Done" }));
    expect(mockReplace).toHaveBeenLastCalledWith("/w/org/tasks?tab=done", { scroll: false });
    fireEvent.click(screen.getByRole("switch", { name: "Only mine" }));
    expect(mockReplace).toHaveBeenLastCalledWith("/w/org/tasks?mine=1", { scroll: false });
  });

  it("URL state drives the request; lead filter chip clears", async () => {
    mockSearch = "tab=overdue&mine=1&lead=L1";
    const lists = mockApi([]);
    renderTasks();
    expect(await screen.findByText("Nothing overdue")).toBeInTheDocument();
    expect(lists[0]).toBe("due=overdue&mine=true&lead=L1&page=1");
    expect(await screen.findByText("For Ali Khan")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show tasks for all leads" }));
    expect(mockReplace).toHaveBeenLastCalledWith("/w/org/tasks?tab=overdue&mine=1", { scroll: false });
  });

  it("tick completes with Undo; agents have no Only mine switch", async () => {
    mockApi();
    const patches: unknown[] = [];
    server.use(
      http.patch(apiUrl("/leads/tasks/a/"), async ({ request }) => {
        patches.push(await request.json());
        return HttpResponse.json(task("a", 2, { status: "done" }));
      }),
    );
    renderTasks(agent());
    fireEvent.click(await screen.findByRole("checkbox", { name: "Mark “Task a” done" }));
    expect(await screen.findByText("Done: Task a")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(patches).toEqual([{ status: "done" }, { status: "open" }]));
    expect(screen.queryByRole("switch", { name: "Only mine" })).not.toBeInTheDocument();
  });

  it("the tick sits in a larger tap area, and the lead reads as a link (UX-AUD-106, 107)", async () => {
    mockApi();
    renderTasks(agent());
    const box = await screen.findByRole("checkbox", { name: "Mark “Task a” done" });
    expect(box.closest("label")).toHaveClass("p-2", "pointer-coarse:p-3.5");
    const row = box.closest("li") as HTMLElement;
    expect(within(row).getByRole("link")).toHaveClass("text-brand-fg");
  });

  it("viewers can't see tasks", () => {
    renderTasks({ ...makeSession({ account: "developer", role: "viewer" }), timeZone: ZONE });
    expect(screen.getByText("You can't see tasks")).toBeInTheDocument();
  });
});

describe("New / edit task", () => {
  it("agent creates for themselves (no assignee field); time in their zone; reminder before; Idempotency-Key", async () => {
    mockApi([]);
    let sent: { body: Record<string, unknown>; key: string | null } | null = null;
    server.use(
      http.post(apiUrl("/leads/tasks/"), async ({ request }) => {
        sent = { body: (await request.json()) as Record<string, unknown>, key: request.headers.get("Idempotency-Key") };
        return HttpResponse.json(task("n", 5), { status: 201 });
      }),
    );
    renderTasks(agent());
    fireEvent.click(await screen.findByRole("button", { name: "New task" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Add task" }));
    expect(await within(dialog).findByText("Choose a lead.")).toBeInTheDocument();
    expect(within(dialog).getByText("Say what needs doing.")).toBeInTheDocument();
    expect(within(dialog).queryByText("Given to")).not.toBeInTheDocument();

    fireEvent.click(within(dialog).getByRole("combobox", { name: /Lead/ }));
    fireEvent.click(await screen.findByRole("option", { name: /Hina/ }));
    fireEvent.change(within(dialog).getByLabelText(/What needs doing/), { target: { value: "  Send floor plan " } });
    const due = within(dialog).getByLabelText(/^Due/) as HTMLInputElement;
    // Tomorrow 16:00: "today 16:00" is in the past after 16:00 Karachi time and the form refuses it.
    const tomorrow = new Date(`${due.value.slice(0, 10)}T00:00:00Z`);
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 1);
    fireEvent.change(due, { target: { value: `${tomorrow.toISOString().slice(0, 10)}T16:00` } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Add task" }));

    expect(await screen.findByText("Task added.")).toBeInTheDocument();
    const iso = wallToIso(due.value, ZONE)!;
    expect(sent!.body).toEqual({
      lead: "L2", title: "Send floor plan", kind: "call", notes: "",
      due_at: iso, remind_at: new Date(new Date(iso).getTime() - 15 * 60_000).toISOString(),
    });
    expect(sent!.key).toBeTruthy();
  });

  it("the lead is searched on the server, so leads past the first page can be found", async () => {
    const calls = mockApi([]);
    renderTasks(agent());
    fireEvent.click(await screen.findByRole("button", { name: "New task" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/Type a name or the start of a phone number/)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("combobox", { name: /Lead/ }));
    fireEvent.change(await screen.findByPlaceholderText("Search by name or phone"), { target: { value: "hi" } });
    expect(await screen.findByRole("option", { name: /Hina/ })).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("option", { name: /Ali Khan/ })).not.toBeInTheDocument());
    expect(calls.leadQueries).toContain("hi");
    fireEvent.change(screen.getByPlaceholderText("Search by name or phone"), { target: { value: "zz" } });
    expect(await screen.findByText("No lead matches that")).toBeInTheDocument();
  });

  it("a sales manager (not only owners) can give the task to someone", async () => {
    mockApi([]);
    renderTasks({ ...makeSession({ account: "developer", role: "sales_manager" }), timeZone: ZONE });
    fireEvent.click(await screen.findByRole("button", { name: "New task" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(await within(dialog).findByRole("combobox", { name: "Given to" }));
    expect(await screen.findByRole("option", { name: "Omar" })).toBeInTheDocument();
  });

  it("owner assigns from the team; lead refused → shown on the lead", async () => {
    mockApi([]);
    let body: Record<string, unknown> | null = null;
    server.use(
      http.post(apiUrl("/leads/tasks/"), async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return apiError(404, "not_found", "Lead not found.");
      }),
    );
    renderTasks();
    fireEvent.click(await screen.findByRole("button", { name: "New task" }));
    const dialog = await screen.findByRole("dialog");
    const assignee = await within(dialog).findByRole("combobox", { name: "Given to" });
    fireEvent.click(assignee);
    fireEvent.click(await screen.findByRole("option", { name: "Omar" }));
    fireEvent.click(within(dialog).getByRole("combobox", { name: /Lead/ }));
    fireEvent.click(await screen.findByRole("option", { name: /Ali Khan/ }));
    fireEvent.change(within(dialog).getByLabelText(/What needs doing/), { target: { value: "Call" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Add task" }));
    expect(await within(dialog).findByText("You can't add tasks to this lead.")).toBeInTheDocument();
    expect(body).toMatchObject({ lead: "L1", assignee: 8 });
  });

  it("edits an overdue task without moving it; cancelling asks first", async () => {
    mockApi([task("a", -2, { title: "Old call" })]);
    const patches: unknown[] = [];
    server.use(
      http.patch(apiUrl("/leads/tasks/a/"), async ({ request }) => {
        patches.push(await request.json());
        return HttpResponse.json(task("a", -2));
      }),
    );
    renderTasks();
    fireEvent.click(await screen.findByRole("button", { name: "Edit “Old call”" }));
    let dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText(/What needs doing/), { target: { value: "Old call, try again" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Task saved.")).toBeInTheDocument();
    // Due time untouched → not sent (the backend would refuse a past time).
    expect(patches[0]).toEqual({ title: "Old call, try again", kind: "call", notes: "" });

    fireEvent.click(screen.getByRole("button", { name: "Edit “Old call”" }));
    dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Cancel task" }));
    const confirm = await screen.findByRole("dialog", { name: "Cancel this task?" });
    fireEvent.click(within(confirm).getByRole("button", { name: "Cancel task" }));
    await waitFor(() => expect(patches.at(-1)).toEqual({ status: "cancelled" }));
  });
});
