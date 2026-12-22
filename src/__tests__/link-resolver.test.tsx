/**
 * FE-PUB-001 link resolver: backend paths → the right `/w/{org}/…` screen, probing memberships
 * primary first; "not available" without details; signed-out → sign-in with `next`.
 */
import { screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { LinkResolverPage, MAX_PROBES, probeOrder } from "@/features/links";
import { isLinkId, matchBackendPath, matchListPath, workspaceHref } from "@/lib/links";
import { createTestQueryClient, renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";
import { OTHER_ORG_ID, TEST_ORG_ID, makeSession } from "@/test/fixtures";
import type { Session } from "@/lib/session/types";
import { SESSION_QUERY_KEY } from "@/lib/session/use-session";

setupMswServer();

const mockReplace = jest.fn();
let mockPath = "/leads/lead-1";
let mockSearch = "";
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn() }),
  usePathname: () => mockPath,
  useSearchParams: () => new URLSearchParams(mockSearch),
}));

beforeEach(() => {
  mockReplace.mockReset();
  mockPath = "/leads/lead-1";
  mockSearch = "";
});

/** Owner of TEST_ORG (primary) and agent in OTHER_ORG. */
function twoOrgs(): Session {
  const base = makeSession({ role: "owner" });
  return {
    ...base,
    memberships: [
      { organization: { id: OTHER_ORG_ID, name: "Second Org" }, role: "agent", isPrimary: false },
      { organization: { id: TEST_ORG_ID, name: "Acme Realty" }, role: "owner", isPrimary: true },
    ],
  };
}

/** Answers `path` only for `org` (X-Organization-ID); 404 for other memberships, records each header. */
function objectIn(path: string, org: string, body: Record<string, unknown> = {}) {
  const asked: Array<string | null> = [];
  server.use(
    http.get(apiUrl(path), ({ request }) => {
      const header = request.headers.get("X-Organization-ID");
      asked.push(header);
      return header === org ? HttpResponse.json({ id: "x", organization_id: org, ...body }) : apiError(404, "not_found", "Not found.");
    }),
  );
  return asked;
}

describe("backend paths", () => {
  it("maps every emitted shape and nothing else", () => {
    expect(matchBackendPath("/leads/abc")).toEqual({ kind: "lead", id: "abc" });
    expect(matchBackendPath("/leads/abc/tasks")).toEqual({ kind: "leadTasks", id: "abc" });
    expect(matchBackendPath("/viewings/7/feedback")).toEqual({ kind: "appointment", id: "7" });
    expect(matchBackendPath("/appointments/7/")).toEqual({ kind: "appointment", id: "7" });
    expect(matchBackendPath("/threads/t1")).toEqual({ kind: "thread", id: "t1" });
    expect(matchBackendPath("/inbox/whatsapp/s1")).toEqual({ kind: "conversation", id: "s1" });
    expect(matchBackendPath("/listings/p1")).toEqual({ kind: "listing", id: "p1" });
    for (const bad of ["/saved-searches/1", "/moderation", "//evil.com/leads/1", "/leads/../x", "/leads/a/b", "https://x/leads/1"]) {
      expect(matchBackendPath(bad)).toBeNull();
    }
    expect(isLinkId("a".repeat(65))).toBe(false);
    expect(workspaceHref("o 1", { kind: "leadTasks", id: "l1" })).toBe("/w/o%201/leads/l1?tab=tasks");
  });

  it("opens the lists a notification names, exactly as written (QA-BE-061)", () => {
    expect(matchListPath("o 1", "/leads?agent=none")).toBe("/w/o%201/leads?agent=none");
    expect(matchListPath("o1", "/calendar")).toBe("/w/o1/calendar");
    for (const bad of ["/leads", "/leads?agent=5", "/calendar/../admin", "constructor", "//calendar"]) {
      expect(matchListPath("o1", bad)).toBeNull();
    }
  });

  it("probes memberships primary first, at most MAX_PROBES", () => {
    expect(probeOrder(twoOrgs())).toEqual([TEST_ORG_ID, OTHER_ORG_ID]);
    const many = { ...twoOrgs(), memberships: Array.from({ length: 15 }, (_, i) => ({ organization: { id: `o${i}`, name: "" }, role: "agent" as const, isPrimary: false })) };
    expect(probeOrder(many)).toHaveLength(MAX_PROBES);
  });
});

describe("LinkResolverPage", () => {
  it("opens a lead in the primary organization with one request", async () => {
    const asked = objectIn("/leads/lead-1/", TEST_ORG_ID);
    renderWithProviders(<LinkResolverPage kind="lead" id="lead-1" />, { session: twoOrgs() });
    expect(screen.getByRole("status")).toHaveTextContent("Opening the link…");
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith(`/w/${TEST_ORG_ID}/leads/lead-1`));
    expect(asked).toEqual([TEST_ORG_ID]);
  });

  it("tries the next membership after a 404 and opens the Tasks tab there", async () => {
    const asked = objectIn("/leads/lead-1/", OTHER_ORG_ID);
    renderWithProviders(<LinkResolverPage kind="leadTasks" id="lead-1" />, { session: twoOrgs() });
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith(`/w/${OTHER_ORG_ID}/leads/lead-1?tab=tasks`));
    expect(asked).toEqual([TEST_ORG_ID, OTHER_ORG_ID]);
  });

  it("treats 403 like 404 and moves on (viewing → calendar drawer)", async () => {
    server.use(
      http.get(apiUrl("/leads/appointments/42/"), ({ request }) =>
        request.headers.get("X-Organization-ID") === OTHER_ORG_ID
          ? HttpResponse.json({ id: 42, organization_id: OTHER_ORG_ID })
          : apiError(403, "permission_denied", "Forbidden."),
      ),
    );
    renderWithProviders(<LinkResolverPage kind="appointment" id="42" />, { session: twoOrgs() });
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith(`/w/${OTHER_ORG_ID}/calendar?open=42`));
  });

  it("opens a WhatsApp conversation in the Inbox", async () => {
    objectIn("/inbox/whatsapp/s-1/", TEST_ORG_ID);
    renderWithProviders(<LinkResolverPage kind="conversation" id="s-1" />, { session: twoOrgs() });
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith(`/w/${TEST_ORG_ID}/inbox?wa=s-1`));
  });

  it("opens a thread for the responder side only", async () => {
    objectIn("/threads/t-1/", TEST_ORG_ID, { side: "responder" });
    renderWithProviders(<LinkResolverPage kind="thread" id="t-1" />, { session: twoOrgs() });
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith(`/w/${TEST_ORG_ID}/inbox?thread=t-1`));
  });

  it("a person's own enquiry (consumer side) is not opened in a workspace", async () => {
    objectIn("/threads/t-2/", TEST_ORG_ID, { side: "user" });
    renderWithProviders(<LinkResolverPage kind="thread" id="t-2" />, { session: twoOrgs() });
    expect(await screen.findByRole("heading", { level: 1, name: "This link isn't available to your account" })).toBeInTheDocument();
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("no membership can see it: says so without details, offers the person's workspaces, passes axe", async () => {
    const asked = objectIn("/leads/lead-9/", "someone-else");
    const { container } = renderWithProviders(<LinkResolverPage kind="lead" id="lead-9" />, { session: twoOrgs() });
    expect(await screen.findByRole("heading", { level: 1, name: "This link isn't available to your account" })).toBeInTheDocument();
    expect(asked).toEqual([TEST_ORG_ID, OTHER_ORG_ID]);
    expect(screen.getByRole("link", { name: /Acme Realty/ })).toHaveAttribute("href", `/w/${TEST_ORG_ID}`);
    expect(mockReplace).not.toHaveBeenCalled();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("a malformed id makes no request", async () => {
    const asked = objectIn("/leads/:id/", TEST_ORG_ID);
    renderWithProviders(<LinkResolverPage kind="lead" id="a.b" />, { session: twoOrgs() });
    expect(await screen.findByRole("heading", { level: 1, name: "This link isn't available to your account" })).toBeInTheDocument();
    expect(asked).toEqual([]);
  });

  it("a server error stops probing and offers a retry", async () => {
    let calls = 0;
    server.use(http.get(apiUrl("/leads/lead-1/"), () => (calls++, apiError(503, "unavailable", "Service unavailable."))));
    renderWithProviders(<LinkResolverPage kind="lead" id="lead-1" />, { session: twoOrgs() });
    expect(await screen.findByRole("button", { name: /try again/i })).toBeInTheDocument();
    expect(calls).toBe(1);
    expect(mockReplace).not.toHaveBeenCalled();
  });

  it("signed out: goes to sign-in and comes back to the link", async () => {
    mockPath = "/leads/lead-1/tasks";
    mockSearch = "from=email";
    const queryClient = createTestQueryClient();
    queryClient.setQueryData(SESSION_QUERY_KEY, null);
    renderWithProviders(<LinkResolverPage kind="leadTasks" id="lead-1" />, { queryClient });
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith(`/login?next=${encodeURIComponent("/leads/lead-1/tasks?from=email")}`));
  });

  it("an account with no workspace sees the unavailable state without any object request", async () => {
    const asked = objectIn("/leads/lead-1/", TEST_ORG_ID);
    renderWithProviders(<LinkResolverPage kind="lead" id="lead-1" />, { session: makeSession({ account: "client" }) });
    expect(await screen.findByRole("heading", { level: 1, name: "This link isn't available to your account" })).toBeInTheDocument();
    expect(asked).toEqual([]);
  });
});
