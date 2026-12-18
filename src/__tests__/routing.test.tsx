/**
 * FE-CRM-006 Routing (SCR-ORG-091) against backend shapes (pakpropai@0dc22d9
 * leads/assignment_views.py: RulesView GET/PATCH, TeamView, TeamMemberView PATCH).
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ToastProvider } from "@/components/ui/Toast";
import { listProblem, parseLines, profileDiff } from "@/features/routing/api";
import { RoutingPage, blockReason, parseCap, rulesDiff, type RulesResponse, type TeamAgent } from "@/features/routing";
import { missingRequired } from "@/features/routing/RoutingPage";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";
import { TEST_ORG_ID, makeSession } from "@/test/fixtures";
import type { OrgRole } from "@/lib/session/types";

setupMswServer();

const DEFAULTS: RulesResponse = {
  organization: TEST_ORG_ID, strategy: "best_match", match_city: "require", match_area: "off", match_language: "off",
  match_specialization: "prefer", only_available: false, max_open_leads: null, saved: false,
  choices: { strategy: ["best_match", "round_robin", "least_loaded"], match: ["off", "prefer", "require"] },
};
const agent = (id: string, extra: Partial<TeamAgent> = {}): TeamAgent => ({
  agent_id: id, name: `Agent ${id}`, employment_type: "internal", is_active: true, availability_status: "available",
  cities: ["Lahore"], areas: [], languages: ["Urdu"], specializations: ["plots"], accepts_leads: true,
  max_open_leads: null, cap: null, open_leads: 2, receives_leads: true, ...extra,
});
const TEAM = [
  agent("1"),
  agent("2", { name: "Sara", accepts_leads: false, receives_leads: false }),
  agent("3", { name: "Omar", cap: 3, max_open_leads: 3, open_leads: 3, receives_leads: false, employment_type: "freelance" }),
];

function mockApi(rules: RulesResponse = DEFAULTS, team: TeamAgent[] = TEAM) {
  const sent: Array<[string, unknown]> = [];
  let current = { ...rules };
  let rows = team.map((r) => ({ ...r }));
  server.use(
    http.get(apiUrl("/leads/assignment/rules/"), () => HttpResponse.json(current)),
    http.patch(apiUrl("/leads/assignment/rules/"), async ({ request }) => {
      const body = (await request.json()) as Record<string, unknown>;
      sent.push(["rules", body]);
      if (body.max_open_leads === 999) return HttpResponse.json({ error_info: { status: 400, code: "validation_error", message: "Invalid", fields: { max_open_leads: ["A whole number from 1 to 1000, or null."] } } }, { status: 400 });
      current = { ...current, ...body, saved: true } as RulesResponse;
      return HttpResponse.json(current);
    }),
    http.get(apiUrl("/leads/assignment/team/"), () => HttpResponse.json({ organization: TEST_ORG_ID, results: rows })),
    http.patch(apiUrl("/leads/assignment/team/:id/"), async ({ params, request }) => {
      const body = (await request.json()) as Partial<TeamAgent>;
      sent.push([`agent ${params.id}`, body]);
      rows = rows.map((r) => (r.agent_id === params.id ? { ...r, ...body } : r));
      return HttpResponse.json(rows.find((r) => r.agent_id === params.id));
    }),
  );
  return sent;
}

const as = (role: OrgRole) => ({ ...makeSession({ account: "developer", role }), timeZone: "Asia/Karachi" });
const renderRouting = (session = as("owner")) =>
  renderWithProviders(
    <ToastProvider>
      <RoutingPage orgId={TEST_ORG_ID} />
    </ToastProvider>,
    { session, orgId: TEST_ORG_ID },
  );

describe("routing helpers", () => {
  it("missingRequired names what the saved rules require and the agent lacks (UX-AUD-035)", () => {
    const bare = agent("n", { cities: [], languages: [], specializations: [] });
    expect(missingRequired(bare, DEFAULTS)).toEqual(["cities"]);
    expect(missingRequired(bare, { ...DEFAULTS, match_language: "require" })).toEqual(["cities", "languages"]);
    expect(missingRequired(agent("1"), DEFAULTS)).toEqual([]);
    expect(missingRequired(bare, undefined)).toEqual([]);
  });
  it("parseCap: empty = no limit, 1–1000 whole numbers, anything else invalid", () => {
    expect(parseCap("")).toBeNull();
    expect(parseCap(" 25 ")).toBe(25);
    for (const bad of ["0", "1001", "2.5", "-3", "abc"]) expect(parseCap(bad)).toBe("invalid");
  });
  it("rulesDiff sends only changed fields; blockReason explains why an agent gets no leads", () => {
    expect(rulesDiff(DEFAULTS, { ...DEFAULTS, strategy: "round_robin", max_open_leads: 10 })).toEqual({ strategy: "round_robin", max_open_leads: 10 });
    expect(blockReason(agent("x", { is_active: false }), false)).toBe("inactive");
    expect(blockReason(agent("x", { accepts_leads: false }), false)).toBe("paused");
    expect(blockReason(agent("x", { cap: 2, open_leads: 2 }), false)).toBe("at_cap");
    expect(blockReason(agent("x", { availability_status: "busy" }), true)).toBe("unavailable");
    expect(blockReason(agent("x", { availability_status: "busy" }), false)).toBeNull();
  });
});

describe("Routing page", () => {
  it("defaults note; changes save only what changed; no axe violations", async () => {
    const sent = mockApi();
    const view = renderRouting();
    expect(await screen.findByText("Using the default rules")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Best match/ })).toBeChecked();
    expect(screen.getByText("All changes saved")).toBeInTheDocument();
    expect(await axe(view.container)).toHaveNoViolations();

    fireEvent.click(screen.getByRole("radio", { name: /Round robin/ }));
    const city = screen.getByRole("group", { name: "City" });
    fireEvent.click(within(city).getByRole("radio", { name: "Prefer" }));
    fireEvent.click(screen.getByRole("switch", { name: /Only agents marked available/ }));
    fireEvent.change(screen.getByLabelText("Open leads per agent"), { target: { value: "8" } });
    expect(screen.getByText("Unsaved changes")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("Routing saved")).toBeInTheDocument();
    expect(sent[0]).toEqual(["rules", { strategy: "round_robin", match_city: "prefer", only_available: true, max_open_leads: 8 }]);
    // Saved: the defaults note goes, the form is clean again.
    await waitFor(() => expect(screen.queryByText("Using the default rules")).not.toBeInTheDocument());
    expect(screen.getByText("All changes saved")).toBeInTheDocument();
  });

  it("invalid limit blocks saving; a server field error shows on the field; discard restores", async () => {
    const sent = mockApi({ ...DEFAULTS, saved: true });
    renderRouting();
    const cap = await screen.findByLabelText("Open leads per agent");
    fireEvent.change(cap, { target: { value: "0" } });
    expect(screen.getByText("A whole number from 1 to 1000, or empty for no limit.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();

    fireEvent.change(cap, { target: { value: "999" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(await screen.findByText("A whole number from 1 to 1000, or null.")).toBeInTheDocument();
    expect(sent).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Discard" }));
    expect(cap).toHaveValue("");
    expect(screen.getByText("All changes saved")).toBeInTheDocument();
  });

  it("team: who gets leads and why not; pause and set an agent's own limit", async () => {
    const sent = mockApi({ ...DEFAULTS, saved: true });
    renderRouting();
    const team = await screen.findByRole("list", { name: "Team" });
    const rows = await within(team).findAllByRole("listitem");
    expect(rows[0]).toHaveTextContent("Gets new leads");
    expect(rows[0]).toHaveTextContent("2 open leads, no limit");
    expect(rows[0]).toHaveTextContent("Specializations: Plots and land");
    expect(rows[1]).toHaveTextContent("Paused");
    expect(rows[2]).toHaveTextContent("At limit");
    expect(rows[2]).toHaveTextContent("3 of 3 open leads · own limit");
    expect(rows[2]).toHaveTextContent("Freelance");

    fireEvent.click(within(rows[0]!).getByRole("switch", { name: "Accepts new leads" }));
    expect(await screen.findByText("Agent 1 is paused")).toBeInTheDocument();
    expect(sent[0]).toEqual(["agent 1", { accepts_leads: false }]);

    fireEvent.click(within(rows[2]!).getByRole("button", { name: "Lead limit for Omar" }));
    const dialog = await screen.findByRole("dialog");
    const input = within(dialog).getByLabelText("Open leads at most");
    expect(input).toHaveValue("3");
    fireEvent.change(input, { target: { value: "" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save limit" }));
    expect(await screen.findByText("Limit saved for Omar")).toBeInTheDocument();
    expect(sent[1]).toEqual(["agent 3", { max_open_leads: null }]);
  });

  it("sales manager reads only; agents have no access", async () => {
    mockApi({ ...DEFAULTS, saved: true });
    const first = renderRouting(as("sales_manager"));
    expect(await screen.findByText("Only the owner, admins and team managers can change routing.")).toBeInTheDocument();
    expect(await screen.findByRole("radio", { name: /Best match/ })).toBeDisabled();
    expect(screen.queryByRole("button", { name: "Save" })).not.toBeInTheDocument();
    await screen.findAllByRole("listitem");
    expect(screen.queryByRole("switch", { name: "Accepts new leads" })).not.toBeInTheDocument();
    first.unmount();

    renderRouting({ ...makeSession({ account: "agent", role: "agent", agentProfile: true }), timeZone: "Asia/Karachi" });
    expect(screen.getByText("You can't see lead routing")).toBeInTheDocument();
  });
});

describe("agent matching (FE-CRM-011, FBG-061)", () => {
  it("helpers: tidy lines, limits, changed lists only", () => {
    expect(parseLines("  DHA   Phase 5 \n\ndha phase 5\nGulberg")).toEqual(["DHA Phase 5", "Gulberg"]);
    expect(listProblem(Array.from({ length: 51 }, (_, i) => `a${i}`))).toBe("tooMany");
    expect(listProblem(["x".repeat(101)])).toBe("tooLong");
    const a = agent("1", { specializations: ["plots", "luxury"] });
    expect(profileDiff(a, { ...a, specializations: ["luxury", "plots"], cities: [] })).toEqual({ cities: [] });
  });

  it("saves only what changed; accessible", async () => {
    const sent = mockApi({ ...DEFAULTS, saved: true });
    renderRouting(as("team_manager"));
    fireEvent.click(await screen.findByRole("button", { name: "Matching for Agent 1" }));
    const dialog = await screen.findByRole("dialog");
    expect(await axe(dialog)).toHaveNoViolations();
    const save = within(dialog).getByRole("button", { name: "Save matching" });
    expect(save).toBeDisabled();
    fireEvent.change(within(dialog).getByLabelText("Areas"), { target: { value: "DHA\n DHA \nGulberg" } });
    fireEvent.click(within(dialog).getByRole("checkbox", { name: "Industrial" }));
    fireEvent.click(save);
    expect(await screen.findByText("Matching saved for Agent 1")).toBeInTheDocument();
    expect(sent[0]).toEqual(["agent 1", { areas: ["DHA", "Gulberg"], specializations: ["plots", "industrial"] }]);
    expect(await screen.findByText(/Areas: DHA, Gulberg/)).toBeInTheDocument();
  });

  it("languages are picked and saved as codes; a stored name is not an edit (FBG-157)", async () => {
    const sent = mockApi({ ...DEFAULTS, saved: true });
    renderRouting();
    fireEvent.click(await screen.findByRole("button", { name: "Matching for Agent 1" }));
    const dialog = await screen.findByRole("dialog");
    const save = within(dialog).getByRole("button", { name: "Save matching" });
    expect(within(within(dialog).getByRole("list", { name: "Languages" })).getByText("Urdu")).toBeInTheDocument();
    expect(save).toBeDisabled();
    fireEvent.click(within(dialog).getByRole("combobox", { name: "Languages" }));
    fireEvent.click(await screen.findByRole("option", { name: "Arabic" }));
    fireEvent.click(save);
    expect(await screen.findByText("Matching saved for Agent 1")).toBeInTheDocument();
    expect(sent[0]).toEqual(["agent 1", { languages: ["ur", "ar"] }]);
    expect(await screen.findByText(/Languages: Urdu, Arabic/)).toBeInTheDocument();
  });

  it("freelancer: warned up front; the refusal is explained", async () => {
    mockApi({ ...DEFAULTS, saved: true });
    server.use(http.patch(apiUrl("/leads/assignment/team/:id/"), () => apiError(400, "validation_error", "A freelance agent sets their own areas and languages.")));
    renderRouting();
    fireEvent.click(await screen.findByRole("button", { name: "Matching for Omar" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/only the agent can change these/)).toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText("Areas"), { target: { value: "DHA" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save matching" }));
    expect(await within(dialog).findByText("Only this agent can change these.")).toBeInTheDocument();
  });

  it("a refusal keeps the dialog and shows why; a too long line blocks saving", async () => {
    mockApi({ ...DEFAULTS, saved: true });
    server.use(http.patch(apiUrl("/leads/assignment/team/:id/"), () => apiError(400, "validation_error", "Invalid input.", { areas: ["Each value: 1 to 100 characters."] })));
    renderRouting();
    fireEvent.click(await screen.findByRole("button", { name: "Matching for Agent 1" }));
    const dialog = await screen.findByRole("dialog");
    const areas = within(dialog).getByLabelText("Areas");
    fireEvent.change(areas, { target: { value: "x".repeat(101) } });
    expect(within(dialog).getByText("Each line: at most 100 characters.")).toBeInTheDocument();
    expect(within(dialog).getByRole("button", { name: "Save matching" })).toBeDisabled();
    fireEvent.change(areas, { target: { value: "DHA" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save matching" }));
    expect(await within(dialog).findByText("Each value: 1 to 100 characters.")).toBeInTheDocument();
    expect(areas).toHaveValue("DHA");
  });
});

describe("routing team: a new agent with nothing to match on (UX-AUD-035)", () => {
  it("says what the rules require instead of only 'Gets new leads'", async () => {
    mockApi(DEFAULTS, [agent("1"), agent("9", { name: "Waleed", cities: [], languages: [], specializations: [] })]);
    const { container } = renderRouting();
    const row = (await screen.findByRole("link", { name: "Waleed" })).closest("li")!;
    expect(within(row).getByText(/No cities yet, and the rules require a match/)).toBeInTheDocument();
    expect(within(row).queryByText("No cities, areas, languages or specializations yet.")).toBeNull();
    const other = screen.getByRole("link", { name: "Agent 1" }).closest("li")!;
    expect(within(other).queryByText(/the rules require a match/)).toBeNull();
    expect(await axe(container)).toHaveNoViolations();
  });
});
