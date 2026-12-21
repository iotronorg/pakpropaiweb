/**
 * FE-MOD-001 moderation workspace with its guard (FE-FOUND-022): who gets in, queue counts, item list
 * filters in the URL, and the review page offering only the decisions the backend accepts, sending the
 * digest back, and recovering from 409s.
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ItemReviewPage, ItemsPage, ModerationShell, QueuePage } from "@/features/moderation";
import { allowedDecisions, decisionLabel, needsReasonCode } from "@/features/moderation/rules";
import { queueQuery, readFilters } from "@/features/moderation/ItemsPage";
import { loginDestination } from "@/lib/session/workspaces";
import { createTestQueryClient, renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";
import { makeSession } from "@/test/fixtures";
import { SESSION_QUERY_KEY } from "@/lib/session/use-session";

setupMswServer();

const mockReplace = jest.fn();
const mockPush = jest.fn();
let mockPath = "/moderation";
let mockSearch = "";
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: mockPush }),
  usePathname: () => mockPath,
  useSearchParams: () => new URLSearchParams(mockSearch),
}));

beforeEach(() => {
  mockReplace.mockReset();
  mockPush.mockReset();
  mockPath = "/moderation";
  mockSearch = "";
});

const marketMod = makeSession({ markets: ["PK"] });
const globalMod = makeSession({ account: "admin", platformRole: "ops_admin" });

const ITEM = {
  id: "item-1",
  listing: "listing-1",
  ref_no: "RT-1001",
  title: "3 bed house, DHA",
  market: "PK",
  listing_status: "pending_review",
  owner_type: "private",
  reason: "review",
  status: "open",
  flags: ["price_outlier", "reposted_after_takedown", "mystery_check"],
  priority: 0,
  due_at: "2026-12-08T10:00:00Z",
  overdue: false,
  report_count: 0,
  reason_code: "",
  note: "",
  decided_at: null,
  created_at: "2026-12-07T10:00:00Z",
};
const FACTS = {
  city: "Lahore", location: "DHA Phase 5", location_path: null, purpose: "sale", category: "residential", subtype: "house",
  size: "10 marla", size_m2: 252.9, bedrooms: 3, bathrooms: null, attributes: {},
};
const DETAIL = { ...ITEM, description: "Corner plot.", price: 25000000, currency: "PKR", appeal_text: "", digest: "d1", reports: [], photos: [], facts: FACTS };
const PHOTO = { url: "https://media.example/p1.jpg", thumbnail_url: "https://media.example/p1t.jpg", alt_text: "Front", width: 800, height: 600 };

function page(results: unknown[], count = results.length, next: string | null = null) {
  return { count, next, previous: null, results };
}

describe("rules", () => {
  it("offers only what the backend accepts for the listing's status", () => {
    expect(allowedDecisions("pending_review")).toEqual(["approve", "reject", "suspend"]);
    expect(allowedDecisions("published")).toEqual(["approve", "suspend", "dismiss"]);
    expect(allowedDecisions("suspended")).toEqual(["approve", "dismiss"]);
    expect(allowedDecisions("draft")).toEqual(["dismiss"]);
    expect(needsReasonCode("reject") && needsReasonCode("suspend") && !needsReasonCode("approve")).toBe(true);
    expect(decisionLabel("approve", "suspended")).toBe("reinstate");
    expect(decisionLabel("dismiss", "suspended")).toBe("keepDown");
    expect(decisionLabel("approve", "published")).toBe("keep");
  });

  it("reads filters from the URL safely", () => {
    expect(readFilters(new URLSearchParams("status=bogus&reason=appeal&market=pk&page=-3"))).toEqual({ status: "open", reason: "appeal", market: "PK", page: 1, overdue: false });
    expect(readFilters(new URLSearchParams("market=../x&page=2"))).toEqual({ status: "open", reason: "", market: "", page: 2, overdue: false });
    expect(readFilters(new URLSearchParams("overdue=1")).overdue).toBe(true);
    expect(readFilters(new URLSearchParams("overdue=1&status=approved")).overdue).toBe(false);
    expect(queueQuery({ reason: "", market: "", overdue: true })).toBe("?overdue=1");
    expect(queueQuery({ reason: "appeal", market: "" })).toBe("?reason=appeal");
  });

  it("sends moderators who have no other workspace to /moderation after sign-in", () => {
    expect(loginDestination(marketMod, "/legacy")).toBe("/moderation");
    expect(loginDestination(globalMod, "/legacy")).toBe("/admin");
  });
});

describe("guard", () => {
  it("signed out → sign-in with next", async () => {
    mockPath = "/moderation/items";
    mockSearch = "reason=appeal";
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(SESSION_QUERY_KEY, null);
    renderWithProviders(<ModerationShell>x</ModerationShell>, { queryClient });
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith(`/login?next=${encodeURIComponent("/moderation/items?reason=appeal")}`));
  });

  it("no moderation scope → access denied, not the content", () => {
    renderWithProviders(<ModerationShell>secret</ModerationShell>, { session: makeSession({ role: "owner" }) });
    expect(screen.queryByText("secret")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
  });

  it("an admin without a moderating platform role is refused", () => {
    renderWithProviders(<ModerationShell>secret</ModerationShell>, { session: makeSession({ account: "admin", platformRole: "support_admin" }) });
    expect(screen.queryByText("secret")).not.toBeInTheDocument();
  });

  it("market moderator: shell with scope and sections", async () => {
    const { container } = renderWithProviders(<ModerationShell>content</ModerationShell>, { session: marketMod });
    expect(screen.getByText("content")).toBeInTheDocument();
    expect(screen.getByText("Markets: PK")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Queues" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "Appeals" })).toHaveAttribute("href", "/moderation/items?reason=appeal");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("global moderator: all markets", () => {
    renderWithProviders(<ModerationShell>content</ModerationShell>, { session: makeSession({ account: "admin", platformRole: "ops_admin", role: "owner" }) });
    expect(screen.getByText("All markets")).toBeInTheDocument();
    // The way back has a name even when only its icon shows (phones).
    expect(screen.getByRole("link", { name: "Back to my workspace" })).toBeInTheDocument();
  });
});

describe("queues", () => {
  it("shows counts per reason, overdue, and links to the filtered list", async () => {
    server.use(
      http.get(apiUrl("/moderation/queues/"), () =>
        HttpResponse.json({ review: 4, edited: 1, reported: 2, appeal: 0, overdue: 3, threads: 0, markets: ["PK"] }),
      ),
    );
    renderWithProviders(<QueuePage />, { session: marketMod });
    const review = await screen.findByRole("link", { name: /Waiting for review/ });
    expect(review).toHaveAttribute("href", "/moderation/items?reason=review");
    expect(await within(review).findByText("4")).toBeInTheDocument();
    expect(screen.getByText("3 items are past their deadline")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /past their deadline/ })).toHaveAttribute("href", "/moderation/items?overdue=1");
    // Thread reports are global only.
    expect(screen.queryByText(/thread report/)).not.toBeInTheDocument();
  });

  it("error → retry", async () => {
    server.use(http.get(apiUrl("/moderation/queues/"), () => apiError(500, "server_error", "boom")));
    renderWithProviders(<QueuePage />, { session: marketMod });
    expect(await screen.findByRole("button", { name: /try again|retry/i })).toBeInTheDocument();
  });
});

describe("items", () => {
  it("lists the queue with signals and keeps filters in the URL and the review link", async () => {
    mockPath = "/moderation/items";
    mockSearch = "reason=review";
    const seen: string[] = [];
    server.use(
      http.get(apiUrl("/moderation/items/"), ({ request }) => {
        seen.push(new URL(request.url).search);
        return HttpResponse.json(page([{ ...ITEM, priority: 2, report_count: 1, overdue: true }]));
      }),
    );
    renderWithProviders(<ItemsPage />, { session: marketMod });
    const link = (await screen.findAllByRole("link", { name: /3 bed house/ }))[0]!;
    expect(link).toHaveAttribute("href", "/moderation/items/item-1?reason=review");
    expect(seen[0]).toContain("status=open");
    expect(seen[0]).toContain("reason=review");
    expect(screen.getAllByText("High priority").length).toBeGreaterThan(0);
    expect(screen.getAllByText("3 flags").length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole("combobox", { name: "Market" }));
    fireEvent.click(await screen.findByRole("option", { name: "PK" }));
    expect(mockReplace).toHaveBeenCalledWith("/moderation/items?reason=review&market=PK");
  });

  it("appeals title and an empty queue", async () => {
    mockPath = "/moderation/items";
    mockSearch = "reason=appeal";
    server.use(http.get(apiUrl("/moderation/items/"), () => HttpResponse.json(page([]))));
    renderWithProviders(<ItemsPage />, { session: marketMod });
    expect(screen.getByRole("heading", { level: 1, name: "Appeals" })).toBeInTheDocument();
    expect((await screen.findAllByText("Nothing waiting. The queue is clear.")).length).toBeGreaterThan(0);
  });
});

describe("review", () => {
  function mockItem(detail: Record<string, unknown> = DETAIL) {
    server.use(
      http.get(apiUrl("/moderation/items/item-1/"), () => HttpResponse.json(detail)),
      http.get(apiUrl("/moderation/items/"), () => HttpResponse.json(page([ITEM, { ...ITEM, id: "item-2" }]))),
    );
  }
  const shell = (ui: React.ReactNode) => <ModerationShell>{ui}</ModerationShell>;

  it("pending listing: flags explained, facts shown, only allowed decisions", async () => {
    mockItem();
    mockPath = "/moderation/items/item-1";
    const { container } = renderWithProviders(shell(<ItemReviewPage id="item-1" />), { session: marketMod });
    expect(await screen.findByRole("heading", { level: 1, name: "3 bed house, DHA" })).toBeInTheDocument();
    expect(screen.getByText("Unusual price")).toBeInTheDocument();
    expect(screen.getByText("mystery_check")).toBeInTheDocument();
    expect(screen.getByText("Reposted after a take-down")).toBeInTheDocument();
    expect(screen.getByText("Listing: Pending review")).toBeInTheDocument();
    expect(screen.getByText("No photos.")).toBeInTheDocument();
    expect(screen.getByText("DHA Phase 5, Lahore")).toBeInTheDocument();
    expect(screen.getByText("10 marla")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Approve/ })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Return to the lister/ })).toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: /No action/ })).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("a market moderator sees the photos, place path and market details from the item (FBG-095)", async () => {
    mockItem({
      ...DETAIL,
      photos: [PHOTO, { ...PHOTO, url: "https://media.example/p2.jpg", thumbnail_url: "https://media.example/p2t.jpg", alt_text: "" }],
      facts: { ...FACTS, location_path: "pk/punjab/lahore/dha", attributes: { corner: true, possession: "available", unknown_key: "x" } },
    });
    const { container } = renderWithProviders(<ItemReviewPage id="item-1" />, { session: marketMod });
    expect(await screen.findByRole("img", { name: "Front" })).toHaveAttribute("src", "https://media.example/p1t.jpg");
    expect(screen.getByRole("img", { name: "Photo 2" })).toBeInTheDocument();
    expect(screen.getByText("DHA Phase 5, Lahore")).toBeInTheDocument();
    expect(screen.queryByText(/pk\/punjab/)).not.toBeInTheDocument();
    expect(await screen.findByText("Corner plot")).toBeInTheDocument();
    expect(screen.getByText("Yes")).toBeInTheDocument();
    expect(screen.getByText("Possession")).toBeInTheDocument();
    expect(screen.getByText("Unknown key")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("a rent shows its period and the size as entered (backend s51, FBG-145/146)", async () => {
    mockItem({ ...DETAIL, price: 120000, facts: { ...FACTS, purpose: "rent_long", price_type: "per_month", size_value: 850, size_unit: "sqft" } });
    renderWithProviders(<ItemReviewPage id="item-1" />, { session: marketMod });
    expect(await screen.findByText("PKR 1,20,000 / month")).toBeInTheDocument();
    expect(screen.getByText("850 sq ft")).toBeInTheDocument();
  });

  it("an answer without photos and facts (backend before s48) still renders", async () => {
    const { photos: _p, facts: _f, ...old } = DETAIL;
    void _p;
    void _f;
    mockItem(old);
    renderWithProviders(<ItemReviewPage id="item-1" />, { session: marketMod });
    expect(await screen.findByText("Corner plot.")).toBeInTheDocument();
    expect(screen.getByText("No photos.")).toBeInTheDocument();
  });

  it("reject needs a reason; sends decision, digest, reason and note, then opens the next item", async () => {
    mockItem();
    let body: Record<string, unknown> | null = null;
    server.use(
      http.post(apiUrl("/moderation/items/item-1/decision/"), async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json({ ...DETAIL, status: "rejected", reason_code: "incomplete", decided_at: "2026-12-07T11:00:00Z" });
      }),
    );
    mockSearch = "reason=review";
    renderWithProviders(shell(<ItemReviewPage id="item-1" />), { session: marketMod });
    fireEvent.click(await screen.findByRole("radio", { name: /Return to the lister/ }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm decision" }));
    expect(await screen.findByText("Choose the reason the lister will see.")).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: /Reason/ })).toHaveFocus();
    expect(body).toBeNull();

    fireEvent.click(screen.getByRole("combobox", { name: /Reason/ }));
    fireEvent.click(await screen.findByRole("option", { name: "Incomplete or unclear" }));
    fireEvent.change(screen.getByRole("textbox", { name: /Note to the lister/ }), { target: { value: " Add photos " } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm decision" }));
    await waitFor(() => expect(body).toEqual({ decision: "reject", seen: "d1", reason_code: "incomplete", note: "Add photos" }));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/moderation/items/item-2?reason=review"));
  });

  it("409 changed → explains and reloads the item", async () => {
    let loads = 0;
    mockItem();
    server.use(
      http.get(apiUrl("/moderation/items/item-1/"), () => {
        loads += 1;
        return HttpResponse.json({ ...DETAIL, digest: loads > 1 ? "d2" : "d1" });
      }),
      http.post(apiUrl("/moderation/items/item-1/decision/"), () => apiError(409, "moderation.changed", "Listing changed.")),
    );
    renderWithProviders(shell(<ItemReviewPage id="item-1" />), { session: marketMod });
    fireEvent.click(await screen.findByRole("radio", { name: /Approve/ }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm decision" }));
    expect(await screen.findByText(/changed the listing while you were reading/)).toBeInTheDocument();
    await waitFor(() => expect(loads).toBeGreaterThan(1));
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("appeal: shows the lister's text and offers reinstate / keep down; shortcuts pick a decision", async () => {
    mockItem({ ...DETAIL, reason: "appeal", listing_status: "suspended", appeal_text: "Fixed the price." });
    renderWithProviders(shell(<ItemReviewPage id="item-1" />), { session: marketMod });
    expect(await screen.findByText("Fixed the price.")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Reinstate/ })).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Keep it down/ })).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "d" });
    expect(screen.getByRole("radio", { name: /Keep it down/ })).toBeChecked();
    // Shortcuts for decisions not offered are ignored.
    fireEvent.keyDown(window, { key: "r" });
    expect(screen.getByRole("radio", { name: /Keep it down/ })).toBeChecked();
  });

  it("Next passes items over instead of going back and forth, and says what is still open (UX-AUD-063)", async () => {
    mockItem();
    server.use(
      http.get(apiUrl("/moderation/items/"), () => HttpResponse.json(page([{ ...ITEM, id: "item-1" }, { ...ITEM, id: "item-2" }, { ...ITEM, id: "item-3" }]))),
      ...["item-2", "item-3"].map((id) => http.get(apiUrl(`/moderation/items/${id}/`), () => HttpResponse.json({ ...DETAIL, id, title: id }))),
    );
    for (const [id, next] of [["item-1", "/moderation/items/item-2"], ["item-2", "/moderation/items/item-3"], ["item-3", "/moderation/items"]]) {
      mockPush.mockReset();
      const view = renderWithProviders(shell(<ItemReviewPage id={id!} />), { session: marketMod });
      fireEvent.click(await screen.findByRole("button", { name: /Next item/ }));
      await waitFor(() => expect(mockPush).toHaveBeenCalledWith(next));
      if (id === "item-3") expect((await screen.findAllByText("That was the last one. 3 items you passed over are still open.")).length).toBeGreaterThan(0);
      view.unmount();
    }
  });

  it("an appeal shows the take-down it is against; a duplicate flag shows the other listing", async () => {
    mockItem({
      ...DETAIL, reason: "appeal", listing_status: "suspended", appeal_text: "Fixed.",
      history: [{ id: "h1", reason: "reported", status: "suspended", reason_code: "misleading", note: "Wrong photos", appeal_text: "", decided_at: "2026-12-06T10:00:00Z", reports: [{ id: "r", category: "wrong", text: "Another house", created_at: "2026-12-05T10:00:00Z" }] }],
      similar: [
        { id: "l-2", ref_no: "RT-2", title: "Twin", status: "published", price: 100, currency: "PKR", city: "Lahore", location: "DHA", owner_type: "organization", created_at: "2026-12-01T10:00:00Z", same_lister: false, same_photo: true, same_details: true },
        { id: "l-3", ref_no: "RT-3", title: "Draft twin", status: "draft", price: null, currency: "PKR", city: "Lahore", location: "DHA", owner_type: "client", created_at: "2026-12-01T10:00:00Z", same_lister: true, same_photo: false, same_details: true },
      ],
    });
    const { container } = renderWithProviders(<ItemReviewPage id="item-1" />, { session: marketMod });
    expect(await screen.findByRole("heading", { name: "Earlier decisions" })).toBeInTheDocument();
    expect(screen.getByText("Wrong photos")).toBeInTheDocument();
    expect(screen.getByText("Another house")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /^Twin/ })).toHaveAttribute("href", "/listings/l-2");
    // A market moderator can't open a listing that isn't public.
    expect(screen.queryByRole("link", { name: /Draft twin/ })).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("decided item shows the outcome instead of the panel", async () => {
    mockItem({ ...DETAIL, status: "approved", decided_at: "2026-12-07T11:00:00Z" });
    renderWithProviders(<ItemReviewPage id="item-1" />, { session: marketMod });
    expect(await screen.findByText("Decided")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Confirm decision" })).not.toBeInTheDocument();
  });

  it("other market or missing → not available", async () => {
    server.use(http.get(apiUrl("/moderation/items/item-1/"), () => apiError(404, "not_found", "Not found.")));
    renderWithProviders(<ItemReviewPage id="item-1" />, { session: marketMod });
    expect(await screen.findByRole("heading", { name: "Item not available" })).toBeInTheDocument();
  });
});
