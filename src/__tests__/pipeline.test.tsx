/**
 * FE-CRM-003 pipeline board + stage settings (SCR-ORG-030/103) against backend shapes
 * (pakpropai@b25ddb2, pipeline_views.BoardView / Stage*View, LeadViewSet.move_stage;
 * board `stage`/`offset`/`agent`/`q`/`has_more` — FBG-058).
 * Drag geometry is not available in jsdom: moves go through the card menu (the same
 * path as a drop); the keyboard column jump is tested on `columnKeys` directly.
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ToastProvider } from "@/components/ui/Toast";
import { PipelinePage, columnKeys, moveCard, type Board, type Card } from "@/features/pipeline";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";
import { TEST_ORG_ID, makeSession } from "@/test/fixtures";

setupMswServer();
beforeAll(() => {
  Element.prototype.hasPointerCapture = jest.fn(() => false);
  Element.prototype.releasePointerCapture = jest.fn();
  Element.prototype.scrollIntoView = jest.fn();
});

const card = (id: string, name: string | null, extra: Partial<Card> = {}): Card => ({
  id, name, intent: "buy", status: "warm", score: 70, priority: "normal", routing_state: "agent_assigned",
  location_interest: "DHA Lahore", budget_min: null, budget_max: "30000000", budget_currency: "PKR",
  assigned_agent_id: "7", assigned_agent_name: "Sara Agent", last_contacted_at: null,
  stage_changed_at: "2026-11-30T10:00:00Z", created_at: "2026-11-01T10:00:00Z", ...extra,
});
const BOARD: Board = {
  organization: TEST_ORG_ID,
  stages: [
    { id: "s1", key: "new", name: "New", kind: "open", position: 1, count: 25, has_more: true, leads: [card("L1", "Ali Khan"), card("L2", null, { assigned_agent_name: null })] },
    { id: "s2", key: "contacted", name: "Contacted", kind: "open", position: 2, count: 0, has_more: false, leads: [] },
    { id: "s3", key: "won", name: "Won", kind: "won", position: 3, count: 1, has_more: false, leads: [card("L3", "Hina")] },
  ],
};
const STAGES = BOARD.stages.map((s) => ({ id: s.id, key: s.key, name: s.name, kind: s.kind, position: s.position, count: s.count, archived: false }));

const owner = () => makeSession({ account: "developer", role: "owner" });

function mockApi() {
  const sent: Array<{ path: string; body: unknown }> = [];
  const boards: string[] = [];
  let board = structuredClone(BOARD);
  server.use(
    http.get(apiUrl("/leads/pipeline/board/"), ({ request }) => {
      const p = new URL(request.url).searchParams;
      boards.push(p.toString());
      // One column's next page: 23 more cards in "New" after the first two.
      if (p.get("stage") === "s1") {
        const offset = Number(p.get("offset"));
        const extra = Array.from({ length: 23 }, (_, i) => card(`X${i}`, `Extra ${i}`)).slice(offset - 2, offset - 2 + Number(p.get("per_stage")));
        return HttpResponse.json({ organization: TEST_ORG_ID, stages: [{ ...board.stages[0]!, offset, has_more: offset + extra.length < 25, leads: extra }] });
      }
      if (p.get("q") === "zz") return HttpResponse.json({ ...board, stages: board.stages.map((c) => ({ ...c, count: 0, has_more: false, leads: [] })) });
      return HttpResponse.json(board);
    }),
    http.get(apiUrl("/leads/tasks/assignees/"), () => HttpResponse.json([{ id: 7, name: "Sara Agent", user_id: "u7", employment_type: "internal" }])),
    http.get(apiUrl("/leads/pipeline/stages/"), () => HttpResponse.json({ organization: TEST_ORG_ID, results: STAGES })),
    http.post(apiUrl("/leads/:id/move-stage/"), async ({ request, params }) => {
      const body = (await request.json()) as { stage: string };
      sent.push({ path: `move ${params.id}`, body });
      board = moveCard(board, String(params.id), body.stage);
      return HttpResponse.json({ id: params.id });
    }),
    http.post(apiUrl("/leads/pipeline/stages/reorder/"), async ({ request }) => {
      sent.push({ path: "reorder", body: await request.json() });
      return HttpResponse.json({ results: [] });
    }),
    http.post(apiUrl("/leads/pipeline/stages/:id/archive/"), async ({ request, params }) => {
      sent.push({ path: `archive ${params.id}`, body: await request.json().catch(() => null) });
      return HttpResponse.json({ archived: params.id, moved: 25 });
    }),
    http.post(apiUrl("/leads/pipeline/stages/"), async ({ request }) => {
      sent.push({ path: "add", body: await request.json() });
      return HttpResponse.json({}, { status: 201 });
    }),
    http.patch(apiUrl("/leads/pipeline/stages/:id/"), async ({ request, params }) => {
      sent.push({ path: `patch ${params.id}`, body: await request.json() });
      return HttpResponse.json({});
    }),
  );
  return { sent, boards };
}

function renderBoard(session = owner()) {
  return renderWithProviders(
    <ToastProvider>
      <PipelinePage orgId={TEST_ORG_ID} />
    </ToastProvider>,
    { session, orgId: TEST_ORG_ID },
  );
}
const column = (name: string) => screen.getByRole("heading", { name: new RegExp(`^${name}`), level: 2 }).closest("li")!;

describe("moveCard / columnKeys", () => {
  it("moves a card to the top of another column and keeps counts right; same column is a no-op", () => {
    const next = moveCard(BOARD, "L1", "s2");
    expect(next.stages[0]!.leads.map((l) => l.id)).toEqual(["L2"]);
    expect(next.stages[0]!.count).toBe(24);
    expect(next.stages[1]!.leads.map((l) => l.id)).toEqual(["L1"]);
    expect(next.stages[1]!.count).toBe(1);
    expect(moveCard(BOARD, "L1", "s1")).toBe(BOARD);
    expect(moveCard(BOARD, "nope", "s2")).toBe(BOARD);
  });

  it("arrow keys jump to the neighbouring column by screen position", () => {
    const rect = (left: number) => ({ left, top: 100, width: 288, height: 400, right: left + 288, bottom: 500 });
    const droppableRects = new Map([["s2", rect(300)], ["s1", rect(0)], ["s3", rect(600)]]);
    const key = (code: string, over: string) =>
      columnKeys({ code, preventDefault: () => undefined } as unknown as KeyboardEvent, {
        active: "L1",
        currentCoordinates: { x: 10, y: 120 },
        context: { droppableRects, over: { id: over } },
      } as never);
    expect(key("ArrowRight", "s1")).toEqual({ x: 308, y: 148 });
    expect(key("ArrowLeft", "s2")).toEqual({ x: 8, y: 148 });
    expect(key("ArrowRight", "s3")).toEqual({ x: 608, y: 148 }); // stays on the last column
    expect(key("ArrowDown", "s1")).toBeUndefined();
  });
});

describe("Pipeline board", () => {
  it("shows stages, counts and cards; moves a lead with its menu, then undoes; no axe violations", async () => {
    const { sent, boards } = mockApi();
    const view = renderBoard();
    expect(await screen.findByRole("link", { name: "Ali Khan" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/leads/L1`);
    expect(boards[0]).toBe("per_stage=20");
    expect(within(column("New")).getByLabelText("25 leads")).toBeInTheDocument();
    expect(within(column("New")).getByRole("button", { name: "Show more leads in New, 23 left" })).toBeInTheDocument();
    expect(within(column("Contacted")).getByText("No leads")).toBeInTheDocument();
    expect(within(column("Won")).getAllByText("Won")).toHaveLength(2); // name + "Won" kind badge
    expect(within(column("New")).getByText("Unnamed lead")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Move Ali Khan" })).toBeInTheDocument(); // drag handle
    expect(await axe(view.container)).toHaveNoViolations();

    fireEvent.keyDown(screen.getByRole("button", { name: "Actions for Ali Khan" }), { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Contacted" }));
    // Optimistic: the card is already in the new column.
    await waitFor(() => expect(within(column("Contacted")).getByRole("link", { name: "Ali Khan" })).toBeInTheDocument());
    expect(await screen.findByText("Ali Khan moved to Contacted")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    await waitFor(() => expect(sent).toHaveLength(2));
    expect(sent).toEqual([
      { path: "move L1", body: { stage: "s2" } },
      { path: "move L1", body: { stage: "s1" } },
    ]);
    await waitFor(() => expect(within(column("New")).getByRole("link", { name: "Ali Khan" })).toBeInTheDocument());
  });

  it("budget and area each stay whole: a two-word city never splits across lines; no details says so", async () => {
    mockApi();
    server.use(http.get(apiUrl("/leads/pipeline/board/"), () => HttpResponse.json({
      ...BOARD,
      stages: [{ ...BOARD.stages[0]!, has_more: false, leads: [
        card("L1", "Usman", { location_interest: "اسلام آباد" }),
        card("L2", "Sana", { location_interest: undefined, budget_max: null }),
      ] }, BOARD.stages[1]!, BOARD.stages[2]!],
    })));
    renderBoard();
    const area = await screen.findByText("اسلام آباد");
    expect(area.tagName).toBe("SPAN");
    expect(area).toHaveClass("inline-block", "max-w-full");
    const line = area.closest("p")!;
    const [budget] = Array.from(line.querySelectorAll("span"));
    expect(budget).not.toBe(area);
    expect(budget).toHaveClass("inline-block", "max-w-full");
    expect(line.textContent).toMatch(/^⁦.+⁩ · اسلام آباد$/);
    expect(within(screen.getByRole("link", { name: "Sana" }).closest("article")!).getByText("No budget or area yet")).toBeInTheDocument();
  });

  it("phones: a stage picker with counts shows one stage at a time; the drag handle is for wider screens (UX-AUD-114)", async () => {
    mockApi();
    renderBoard();
    await screen.findByRole("link", { name: "Ali Khan" });
    const picker = screen.getByRole("group", { name: "Stage shown" });
    const newBtn = within(picker).getByRole("button", { name: /New\s*25/ });
    expect(newBtn).toHaveAttribute("aria-pressed", "true");
    expect(picker).toHaveClass("md:hidden");
    // The first stage is shown on a phone; the others are hidden below md.
    expect(column("New").closest("li")).not.toHaveClass("max-md:hidden");
    expect(column("Contacted").closest("li")).toHaveClass("max-md:hidden");
    fireEvent.click(within(picker).getByRole("button", { name: /Contacted/ }));
    expect(within(picker).getByRole("button", { name: /Contacted/ })).toHaveAttribute("aria-pressed", "true");
    expect(column("New").closest("li")).toHaveClass("max-md:hidden");
    expect(column("Contacted").closest("li")).not.toHaveClass("max-md:hidden");
    expect(screen.getByRole("button", { name: "Move Ali Khan" })).toHaveClass("max-md:hidden");
    expect(screen.getByText("Where each lead stands. Pick a stage; use a card's ⋯ menu to move it.")).toHaveClass("md:hidden");
  });

  it("asks why before a move into a lost stage: cancel keeps the card, confirm sends the reason (UX-AUD-079)", async () => {
    const { sent } = mockApi();
    const withLost: Board = {
      ...BOARD,
      stages: [...BOARD.stages, { id: "s4", key: "lost", name: "Lost", kind: "lost", position: 4, count: 0, has_more: false, leads: [] }],
    };
    server.use(http.get(apiUrl("/leads/pipeline/board/"), () => HttpResponse.json(withLost)));
    const view = renderBoard();
    const pick = async () => {
      fireEvent.keyDown(await screen.findByRole("button", { name: "Actions for Ali Khan" }), { key: "Enter" });
      fireEvent.click(await screen.findByRole("menuitem", { name: "Lost" }));
      return screen.findByRole("dialog", { name: "Move Ali Khan to Lost?" });
    };
    let dialog = await pick();
    expect(within(dialog).getByText(/leaves your open leads/)).toBeInTheDocument();
    expect(await axe(view.baseElement)).toHaveNoViolations();
    fireEvent.click(within(dialog).getByRole("button", { name: "Keep it open" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(sent).toEqual([]);

    dialog = await pick();
    fireEvent.change(within(dialog).getByLabelText("Reason (optional)"), { target: { value: "  Bought elsewhere " } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Move to Lost" }));
    expect(await screen.findByText("Ali Khan moved to Lost")).toBeInTheDocument();
    expect(sent).toEqual([{ path: "move L1", body: { stage: "s4", note: "Bought elsewhere" } }]);
  });

  it("a move into a won stage needs no dialog", async () => {
    const { sent } = mockApi();
    renderBoard();
    fireEvent.keyDown(await screen.findByRole("button", { name: "Actions for Ali Khan" }), { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Won" }));
    await waitFor(() => expect(sent).toEqual([{ path: "move L1", body: { stage: "s3" } }]));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("show more loads the next cards of that column only (stage + offset); a refetch keeps the column open", async () => {
    const { boards } = mockApi();
    renderBoard();
    fireEvent.click(await screen.findByRole("button", { name: "Show more leads in New, 23 left" }));
    expect(await within(column("New")).findByRole("link", { name: "Extra 19" })).toBeInTheDocument();
    expect(boards).toContain("stage=s1&offset=2&per_stage=20");
    expect(within(column("New")).queryByRole("link", { name: "Extra 20" })).not.toBeInTheDocument();
    fireEvent.click(within(column("New")).getByRole("button", { name: "Show more leads in New, 3 left" }));
    expect(await within(column("New")).findByRole("link", { name: "Extra 22" })).toBeInTheDocument();
    // The whole board was refetched with the column still open: earlier extra cards stay.
    expect(within(column("New")).getByRole("link", { name: "Extra 0" })).toBeInTheDocument();
    expect(within(column("New")).queryByRole("button", { name: /Show more/ })).not.toBeInTheDocument();
  });

  it("search and agent filters go to the server; no matches offers to clear", async () => {
    const { boards } = mockApi();
    renderBoard();
    await screen.findByRole("link", { name: "Ali Khan" });
    fireEvent.click(screen.getByRole("combobox", { name: "Agent" }));
    fireEvent.click(await screen.findByRole("option", { name: "Unassigned" }));
    await waitFor(() => expect(boards).toContain("per_stage=20&agent=none"));
    fireEvent.change(screen.getByRole("searchbox", { name: "Search leads on the board" }), { target: { value: "zz" } });
    expect(await screen.findByText("No leads match", {}, { timeout: 2000 })).toBeInTheDocument();
    expect(boards).toContain("per_stage=20&q=zz&agent=none");
    fireEvent.click(screen.getAllByRole("button", { name: "Clear filters" })[0]!);
    expect(await screen.findByRole("link", { name: "Ali Khan" })).toBeInTheDocument();
    expect(screen.getByRole("searchbox", { name: "Search leads on the board" })).toHaveValue("");
  });

  it("a refused move goes back and says why", async () => {
    mockApi();
    server.use(http.post(apiUrl("/leads/:id/move-stage/"), () => apiError(403, "permission_denied", "Only the organization's staff or the lead's agent move it.")));
    renderBoard();
    fireEvent.keyDown(await screen.findByRole("button", { name: "Actions for Hina" }), { key: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "New" }));
    expect(await screen.findByText("Hina wasn't moved")).toBeInTheDocument();
    await waitFor(() => expect(within(column("Won")).getByRole("link", { name: "Hina" })).toBeInTheDocument());
  });

  it("viewer gets no board (totals only); agent can move but not edit stages", async () => {
    mockApi();
    const first = renderBoard(makeSession({ account: "developer", role: "viewer" }));
    expect(screen.getByText("You can't see the pipeline")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Ali Khan" })).not.toBeInTheDocument();
    first.unmount();

    renderBoard(makeSession({ account: "agent", role: "agent", agentProfile: true }));
    expect(await screen.findByRole("button", { name: "Actions for Ali Khan" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Edit stages" })).not.toBeInTheDocument();
    // Agents see their own leads only: search, but no agent filter.
    expect(screen.getByRole("searchbox", { name: "Search leads on the board" })).toBeInTheDocument();
    expect(screen.queryByRole("combobox", { name: "Agent" })).not.toBeInTheDocument();
  });
});

describe("Stage settings", () => {
  it("renames, reorders, archives with a target stage, and adds before the closed stages", async () => {
    const { sent } = mockApi();
    renderBoard();
    fireEvent.click(await screen.findByRole("button", { name: "Edit stages" }));
    const sheet = await screen.findByRole("dialog", { name: "Pipeline stages" });

    const name = await within(sheet).findByLabelText("Stage 2 name");
    fireEvent.change(name, { target: { value: "Called" } });
    fireEvent.blur(name);
    await waitFor(() => expect(sent).toContainEqual({ path: "patch s2", body: { name: "Called" } }));

    expect(within(sheet).getByRole("button", { name: "Move New up" })).toBeDisabled();
    fireEvent.click(within(sheet).getByRole("button", { name: "Move New down" }));
    await waitFor(() => expect(sent).toContainEqual({ path: "reorder", body: { order: ["s2", "s1", "s3"] } }));

    fireEvent.click(within(sheet).getByRole("button", { name: "Archive New" }));
    const confirm = await screen.findByRole("alertdialog", { name: "Archive New?" }).catch(() => screen.findByRole("dialog", { name: "Archive New?" }));
    expect(within(confirm).getByText("Its 25 leads move to the stage you choose.")).toBeInTheDocument();
    expect(within(confirm).getByRole("combobox", { name: "Move its leads to" })).toHaveTextContent("Contacted");
    fireEvent.click(within(confirm).getByRole("button", { name: "Archive stage" }));
    expect(await screen.findByText("New archived; 25 leads moved")).toBeInTheDocument();
    expect(sent).toContainEqual({ path: "archive s1", body: { move_to: "s2" } });

    fireEvent.change(within(sheet).getByLabelText("New stage name"), { target: { value: "contacted" } });
    expect(within(sheet).getByText("A stage with this name already exists.")).toBeInTheDocument();
    fireEvent.change(within(sheet).getByLabelText("New stage name"), { target: { value: "Site visit" } });
    fireEvent.click(within(sheet).getByRole("button", { name: "Add" }));
    expect(await screen.findByText("Site visit added")).toBeInTheDocument();
    expect(sent).toContainEqual({ path: "add", body: { name: "Site visit", kind: "open", after: "s2" } });
  });

  it("a failed archive stays open and shows why; trying again announces it again (QA-FE-007)", async () => {
    mockApi();
    server.use(http.post(apiUrl("/leads/pipeline/stages/:id/archive/"), () => apiError(409, "conflict", "This stage is still in use.")));
    renderBoard();
    fireEvent.click(await screen.findByRole("button", { name: "Edit stages" }));
    const sheet = await screen.findByRole("dialog", { name: "Pipeline stages" });
    fireEvent.click(await within(sheet).findByRole("button", { name: "Archive New" }));
    const confirm = await screen.findByRole("alertdialog", { name: "Archive New?" }).catch(() => screen.findByRole("dialog", { name: "Archive New?" }));
    const archive = within(confirm).getByRole("button", { name: "Archive stage" });
    fireEvent.click(archive);
    const first = await within(confirm).findByRole("alert");
    expect(first).toHaveTextContent("This stage is still in use.");
    expect(screen.queryByText(/archived;/)).toBeNull();
    fireEvent.click(archive);
    await waitFor(() => expect(within(confirm).queryByRole("alert")).toBeNull());
    const second = await within(confirm).findByRole("alert");
    expect(second).toHaveTextContent(first.textContent ?? "");
    expect(second).not.toBe(first);
  });
});
