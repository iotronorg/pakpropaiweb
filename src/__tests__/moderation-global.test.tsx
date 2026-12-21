/**
 * FE-MOD-002 duplicates and thread reports (global moderators only): access, lists with URL filters,
 * confirm / split a cluster, read a reported thread (photos only on request) and decide.
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { DuplicateDetailPage, DuplicatesPage, ModerationShell, QueuePage, ThreadReviewPage, ThreadsPage } from "@/features/moderation";
import { readClusterFilters } from "@/features/moderation/DuplicatesPage";
import { readThreadFilters } from "@/features/moderation/ThreadsPage";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";
import { makeSession } from "@/test/fixtures";

setupMswServer();
// The header bell (UX-AUD-071).
beforeEach(() => server.use(http.get(apiUrl("/notifications/"), () => HttpResponse.json({ count: 0, unread_count: 0, results: [] }))));

const mockReplace = jest.fn();
const mockPush = jest.fn();
let mockPath = "/moderation/duplicates";
let mockSearch = "";
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: mockPush }),
  usePathname: () => mockPath,
  useSearchParams: () => new URLSearchParams(mockSearch),
}));

beforeEach(() => {
  mockReplace.mockReset();
  mockPush.mockReset();
  mockPath = "/moderation/duplicates";
  mockSearch = "";
});

const globalMod = makeSession({ account: "admin", platformRole: "compliance_admin" });
const marketMod = makeSession({ markets: ["PK"] });

const listing = (id: string, title: string, extra: Record<string, unknown> = {}) => ({
  id,
  title,
  status: "published",
  price: 25000000,
  currency: "PKR",
  size_m2: 126.4,
  city: "Lahore",
  location: "DHA Phase 5",
  lister: ["org", `org-${id}`],
  organization: `Agency ${id}`,
  canonical: false,
  created_at: "2026-11-01T10:00:00Z",
  ...extra,
});
const CLUSTER = {
  id: "c-1",
  status: "auto",
  canonical: "l-1",
  evidence: { image: 2, fingerprint: 1 },
  listings: [listing("l-1", "Corner house", { canonical: true }), listing("l-2", "Corner house DHA")],
  updated_at: "2026-12-06T10:00:00Z",
  distinct_listers: 2,
};
const REPORT = {
  id: "r-1",
  thread_kind: "agent",
  subject: "3 bed house",
  thread_status: "open",
  side: "user",
  category: "fraud",
  text: "Asked me to pay a deposit by bank transfer before any viewing.",
  status: "open",
  priority: 1,
  due_at: "2020-01-01T10:00:00Z",
  note: "",
  decided_at: null,
  created_at: "2026-12-06T09:00:00Z",
};
const page = (results: unknown[]) => ({ count: results.length, next: null, previous: null, results });

describe("access", () => {
  it("market moderators don't get these pages or their links", () => {
    renderWithProviders(
      <ModerationShell>
        <DuplicatesPage />
      </ModerationShell>,
      { session: marketMod },
    );
    expect(screen.getByRole("heading", { level: 1, name: "For global moderators" })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Duplicates" })).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Thread reports" })).not.toBeInTheDocument();
  });

  it("global moderators see both sections, and the queue page links to them", async () => {
    server.use(
      http.get(apiUrl("/moderation/queues/"), () =>
        HttpResponse.json({ review: 0, edited: 0, reported: 0, appeal: 0, overdue: 0, threads: 3, markets: null }),
      ),
    );
    mockPath = "/moderation";
    renderWithProviders(
      <ModerationShell>
        <QueuePage />
      </ModerationShell>,
      { session: globalMod },
    );
    const nav = screen.getByRole("navigation", { name: "Moderation sections" });
    expect(within(nav).getByRole("link", { name: "Duplicates" })).toHaveAttribute("href", "/moderation/duplicates");
    const threads = await screen.findByRole("link", { name: /Thread reports\s*3/ });
    expect(threads).toHaveAttribute("href", "/moderation/threads");
  });

  it("filters from the URL are checked", () => {
    expect(readClusterFilters(new URLSearchParams(""))).toEqual({ status: "auto", evidence: "", page: 1 });
    expect(readClusterFilters(new URLSearchParams("status=all&evidence=image&page=3"))).toEqual({ status: "", evidence: "image", page: 3 });
    expect(readClusterFilters(new URLSearchParams("status=x&evidence=y"))).toEqual({ status: "auto", evidence: "", page: 1 });
    expect(readThreadFilters(new URLSearchParams("status=closed"))).toEqual({ status: "closed", page: 1 });
    expect(readThreadFilters(new URLSearchParams("status=nope"))).toEqual({ status: "open", page: 1 });
  });
});

describe("duplicates", () => {
  it("lists clusters with evidence and listers; filters go to the URL and the request", async () => {
    const seen: string[] = [];
    server.use(
      http.get(apiUrl("/moderation/duplicates/"), ({ request }) => {
        seen.push(new URL(request.url).search);
        return HttpResponse.json(page([CLUSTER]));
      }),
    );
    mockSearch = "evidence=image";
    const { container } = renderWithProviders(<DuplicatesPage />, { session: globalMod });
    const link = (await screen.findAllByRole("link", { name: /Corner house/ }))[0]!;
    expect(link).toHaveAttribute("href", "/moderation/duplicates/c-1");
    expect(seen[0]).toContain("status=auto");
    expect(seen[0]).toContain("evidence=image");
    expect(seen[0]).toContain("page=1");
    expect(screen.getAllByText("2 shared photos").length).toBeGreaterThan(0);
    expect(screen.getAllByText("2 different listers").length).toBeGreaterThan(0);
    expect(await axe(container)).toHaveNoViolations();

    fireEvent.click(screen.getByRole("combobox", { name: "Status" }));
    fireEvent.click(await screen.findByRole("option", { name: "Confirmed" }));
    expect(mockReplace).toHaveBeenCalledWith("/moderation/duplicates?status=confirmed&evidence=image");
  });

  it("confirms with the chosen original", async () => {
    let body: unknown = null;
    server.use(
      http.get(apiUrl("/moderation/duplicates/c-1/"), () => HttpResponse.json(CLUSTER)),
      http.post(apiUrl("/moderation/duplicates/c-1/action/"), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json({ ...CLUSTER, status: "confirmed", canonical: "l-2" });
      }),
    );
    renderWithProviders(
      <ModerationShell>
        <DuplicateDetailPage id="c-1" />
      </ModerationShell>,
      { session: globalMod },
    );
    expect(await screen.findByRole("heading", { level: 1, name: "2 listings that look alike" })).toBeInTheDocument();
    expect(screen.getAllByText("Agency l-1").length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole("radio", { name: "Corner house DHA" }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm duplicates" }));
    await waitFor(() => expect(body).toEqual({ action: "confirm", canonical: "l-2" }));
    expect(await screen.findByRole("button", { name: "Save original" })).toBeInTheDocument();
  });

  it("split: asks first; a dissolved cluster goes back to the list", async () => {
    let body: unknown = null;
    server.use(
      http.get(apiUrl("/moderation/duplicates/c-1/"), () => HttpResponse.json(CLUSTER)),
      http.post(apiUrl("/moderation/duplicates/c-1/action/"), async ({ request }) => {
        body = await request.json();
        return HttpResponse.json(null);
      }),
    );
    renderWithProviders(
      <ModerationShell>
        <DuplicateDetailPage id="c-1" />
      </ModerationShell>,
      { session: globalMod },
    );
    fireEvent.click((await screen.findAllByRole("button", { name: "Not a duplicate" }))[1]!);
    const dialog = await screen.findByRole("dialog", { name: "Not a duplicate?" });
    expect(within(dialog).getByText(/Corner house DHA/)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Not a duplicate" }));
    await waitFor(() => expect(body).toEqual({ action: "split", listing: "l-2" }));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith("/moderation/duplicates"));
  });

  it("private listers are numbered so different listers can be told apart", async () => {
    const priv = (id: string, owner: string) => listing(id, `House ${id}`, { lister: ["user", owner], organization: null });
    server.use(
      http.get(apiUrl("/moderation/duplicates/c-1/"), () =>
        HttpResponse.json({ ...CLUSTER, listings: [priv("l-1", "u-a"), priv("l-2", "u-b"), priv("l-3", "u-a")] }),
      ),
    );
    renderWithProviders(<DuplicateDetailPage id="c-1" />, { session: globalMod });
    await screen.findByRole("heading", { level: 1, name: "3 listings that look alike" });
    const cards = screen.getAllByRole("listitem").filter((li) => li.querySelector("h2"));
    expect(within(cards[0]!).getByText("Private lister 1")).toBeInTheDocument();
    expect(within(cards[1]!).getByText("Private lister 2")).toBeInTheDocument();
    expect(within(cards[2]!).getByText("Private lister 1")).toBeInTheDocument();
  });

  it("a cluster that no longer exists says so", async () => {
    server.use(http.get(apiUrl("/moderation/duplicates/c-1/"), () => apiError(404, "not_found", "Not found.")));
    renderWithProviders(<DuplicateDetailPage id="c-1" />, { session: globalMod });
    expect(await screen.findByRole("heading", { name: "Group no longer exists" })).toBeInTheDocument();
  });
});

describe("thread reports", () => {
  it("lists open reports with category, side and overdue", async () => {
    mockPath = "/moderation/threads";
    server.use(http.get(apiUrl("/moderation/threads/"), () => HttpResponse.json(page([REPORT]))));
    renderWithProviders(<ThreadsPage />, { session: globalMod });
    expect((await screen.findAllByRole("link", { name: /3 bed house/ }))[0]).toHaveAttribute("href", "/moderation/threads/r-1");
    expect(screen.getAllByText("Scam or fraud").length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Overdue/).length).toBeGreaterThan(0);
  });

  it("shows the conversation oldest first with warnings; photos load only on request; decides", async () => {
    let photoLoads = 0;
    let decision: unknown = null;
    server.use(
      http.get(apiUrl("/moderation/threads/r-1/"), () =>
        HttpResponse.json({
          ...REPORT,
          messages: [
            { side: "responder", body: "Pay 50,000 to this account first", warnings: ["payment_request"], attachments: ["a-1"], created_at: "2026-12-06T08:05:00Z" },
            { side: "user", body: "Is it still available?", warnings: [], attachments: [], created_at: "2026-12-06T08:00:00Z" },
          ],
        }),
      ),
      http.get(apiUrl("/moderation/threads/r-1/attachments/a-1/"), () => {
        photoLoads += 1;
        return new HttpResponse(new Blob(["x"], { type: "image/png" }), { headers: { "Content-Type": "image/png" } });
      }),
      http.post(apiUrl("/moderation/threads/r-1/decision/"), async ({ request }) => {
        decision = await request.json();
        return HttpResponse.json({ ...REPORT, status: "closed", decided_at: "2026-12-07T10:00:00Z", note: "Scam" });
      }),
    );
    const createObjectURL = jest.fn(() => "blob:photo");
    Object.assign(URL, { createObjectURL, revokeObjectURL: jest.fn() });
    const { container } = renderWithProviders(
      <ModerationShell>
        <ThreadReviewPage id="r-1" />
      </ModerationShell>,
      { session: { ...globalMod, timeZone: "Pacific/Kiritimati" } },
    );
    expect(await screen.findByText("Is it still available?")).toBeInTheDocument();
    // 08:00 UTC in the moderator's own time zone (+14), not the browser's (KI-FE-159).
    expect(screen.getByText(/22:00/)).toBeInTheDocument();
    const items = screen.getAllByRole("listitem").filter((li) => li.textContent?.includes("2026") || /available|Pay/.test(li.textContent ?? ""));
    expect(items.findIndex((li) => li.textContent?.includes("available"))).toBeLessThan(items.findIndex((li) => li.textContent?.includes("Pay 50,000")));
    expect(screen.getByText("Asks for payment")).toBeInTheDocument();
    expect(screen.getByText("Reported by the buyer or renter")).toBeInTheDocument();
    expect(screen.getByText("Your reading of this conversation is recorded.")).toBeInTheDocument();
    expect(photoLoads).toBe(0);
    expect(await axe(container)).toHaveNoViolations();

    fireEvent.click(screen.getByRole("button", { name: "Show photo (recorded)" }));
    expect(await screen.findByRole("img", { name: "Photo sent in the conversation" })).toHaveAttribute("src", "blob:photo");
    expect(photoLoads).toBe(1);

    fireEvent.click(screen.getByRole("button", { name: "Confirm decision" }));
    expect(await screen.findByText("Choose a decision.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("radio", { name: /Close the conversation/ }));
    fireEvent.change(screen.getByRole("textbox", { name: /Internal note/ }), { target: { value: " Scam " } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm decision" }));
    await waitFor(() => expect(decision).toEqual({ decision: "close", note: "Scam" }));
    expect(await screen.findByText("Decided")).toBeInTheDocument();
    expect(screen.queryByText("Is it still available?")).not.toBeInTheDocument();
  });

  it("already decided by someone else → says so", async () => {
    server.use(
      http.get(apiUrl("/moderation/threads/r-1/"), () => HttpResponse.json({ ...REPORT, messages: [] })),
      http.post(apiUrl("/moderation/threads/r-1/decision/"), () => apiError(409, "enquiry.decided", "This report was already decided.")),
    );
    renderWithProviders(
      <ModerationShell>
        <ThreadReviewPage id="r-1" />
      </ModerationShell>,
      { session: globalMod },
    );
    fireEvent.click(await screen.findByRole("radio", { name: /No action/ }));
    fireEvent.click(screen.getByRole("button", { name: "Confirm decision" }));
    expect(await screen.findByText("Someone else already decided this report.")).toBeInTheDocument();
  });

  it("a moderator who is part of the thread can't read it", async () => {
    server.use(http.get(apiUrl("/moderation/threads/r-1/"), () => apiError(403, "permission_denied", "You are part of this thread.")));
    renderWithProviders(<ThreadReviewPage id="r-1" />, { session: globalMod });
    expect(await screen.findByRole("heading", { name: "You're part of this conversation" })).toBeInTheDocument();
  });
});
