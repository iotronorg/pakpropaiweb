/**
 * FE-ACC-001 part 2: privacy (SCR-ACC-009), data export (SCR-ACC-010) and account deletion, with the answers
 * pakpropai@b25ddb2 gives (checked live).
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ToastProvider } from "@/components/ui/Toast";
import { AccountDeletedPage } from "@/features/account/AccountDeletedPage";
import { ExportPage } from "@/features/account/ExportPage";
import { PrivacyPage } from "@/features/account/PrivacyPage";
import { deleteBlock, exportState, type DataExport, type Memory } from "@/features/account/privacy-api";
import { SESSION_QUERY_KEY } from "@/lib/session/use-session";
import type { Session } from "@/lib/session/types";
import { createTestQueryClient, renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";
import { makeSession, TEST_ORG_ID } from "@/test/fixtures";
import en from "@/messages/en.json";
import ar from "@/messages/ar.json";
import ur from "@/messages/ur.json";

const replace = jest.fn();
const push = jest.fn();
let search = "";
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace, push, prefetch: jest.fn() }),
  usePathname: () => "/account/privacy",
  useSearchParams: () => new URLSearchParams(search),
}));

setupMswServer();
afterEach(() => {
  replace.mockReset();
  push.mockReset();
  search = "";
  localStorage.clear();
});

const agent = makeSession({ account: "agent", role: "agent" });
const item = (id: string, key: string, value: unknown, source: "stated" | "inferred" = "stated") => ({
  id, market: "AE", key, value, source, confidence: 1, updated_at: "2026-12-03T08:00:00Z",
});

const consents = [
  { purpose: "marketing", is_active: true, editable: true },
  { purpose: "analytics", is_active: true, editable: true },
  { purpose: "ai_memory", is_active: false, editable: false },
  { purpose: "ai_processing", is_active: true, editable: true },
  { purpose: "future_purpose", is_active: true, editable: true },
];

function mockMemory(start: Partial<Memory> = {}) {
  let current: Memory = { consent: false, consent_text: "x", items: [], ...start };
  const calls: string[] = [];
  server.use(
    http.get(apiUrl("/compliance/export/"), () => HttpResponse.json({ results: [] })),
    http.get(apiUrl("/compliance/consent/"), () => HttpResponse.json({ results: consents })),
    http.get(apiUrl("/me/preferences/"), () => HttpResponse.json(current)),
    http.put(apiUrl("/me/preferences/consent/"), async ({ request }) => {
      const { consent } = (await request.json()) as { consent: boolean };
      calls.push(`consent ${consent}`);
      current = { ...current, consent, items: consent ? current.items : [] };
      return HttpResponse.json(current);
    }),
    http.delete(apiUrl("/me/preferences/"), () => {
      calls.push("forget all");
      return new HttpResponse(null, { status: 204 });
    }),
    http.delete(apiUrl("/me/preferences/:id/"), ({ params }) => {
      calls.push(`forget ${String(params.id)}`);
      return new HttpResponse(null, { status: 204 });
    }),
  );
  return calls;
}

function page(ui: React.ReactElement, session: Session = agent) {
  const queryClient = createTestQueryClient();
  queryClient.setQueryData(SESSION_QUERY_KEY, session);
  // Keep the given session: tests don't exercise the bootstrap here.
  queryClient.setQueryDefaults(SESSION_QUERY_KEY, { staleTime: Infinity });
  return { ...renderWithProviders(<ToastProvider>{ui}</ToastProvider>, { session, queryClient }), queryClient };
}

describe("choices (FBG-083)", () => {
  it("each choice is saved at once; AI memory and unknown purposes aren't listed here", async () => {
    mockMemory();
    const sent: unknown[] = [];
    server.use(
      http.post(apiUrl("/compliance/consent/"), async ({ request }) => {
        const b = (await request.json()) as { purpose: string; revoke: boolean };
        sent.push(b);
        return HttpResponse.json({ purpose: b.purpose, is_active: !b.revoke });
      }),
    );
    page(<PrivacyPage />);
    const ai = await screen.findByRole("switch", { name: "AI replies to my messages" });
    await screen.findByRole("switch", { name: "Remember my preferences" });
    expect(screen.getAllByRole("switch")).toHaveLength(4);
    fireEvent.click(ai);
    await waitFor(() => expect(ai).toHaveAttribute("aria-checked", "false"));
    await waitFor(() => expect(ai).toBeEnabled());
    fireEvent.click(ai);
    await waitFor(() => expect(ai).toHaveAttribute("aria-checked", "true"));
    expect(sent).toEqual([{ purpose: "ai_processing", revoke: true }, { purpose: "ai_processing", revoke: false }]);
  });

  it("a failed change says so and stays as it was", async () => {
    mockMemory();
    server.use(http.post(apiUrl("/compliance/consent/"), () => apiError(500, "server_error", "x")));
    page(<PrivacyPage />);
    const sw = await screen.findByRole("switch", { name: "Marketing messages" });
    fireEvent.click(sw);
    await screen.findByText("Couldn't save that change");
    expect(sw).toHaveAttribute("aria-checked", "true");
  });
});

describe("AI memory", () => {
  it("turns on at once; turning off asks first; accessible", async () => {
    const calls = mockMemory();
    const { container } = page(<PrivacyPage />);
    const sw = await screen.findByRole("switch", { name: "Remember my preferences" });
    expect(await axe(container)).toHaveNoViolations();
    fireEvent.click(sw);
    await screen.findByText("Nothing is remembered yet.");
    expect(calls).toEqual(["consent true"]);
    fireEvent.click(sw);
    const dialog = await screen.findByRole("dialog");
    expect(calls).toEqual(["consent true"]);
    fireEvent.click(within(dialog).getByRole("button", { name: "Turn off and delete" }));
    await waitFor(() => expect(sw).toHaveAttribute("aria-checked", "false"));
    expect(calls).toEqual(["consent true", "consent false"]);
  });

  it("shows each item in words, never raw data; forgets one, then all", async () => {
    const calls = mockMemory({
      consent: true,
      items: [
        item("a", "purpose", "sale"),
        item("b", "price", { max: 2000000, currency: "AED", period: "total" }, "inferred"),
        item("c", "bedrooms", { min: 2 }),
        item("d", "location", { location_ids: [4, 9] }),
        item("e", "amenities_preferred", ["swimming_pool", "gym"]),
        item("f", "furnishing", "semi_furnished"),
        item("g", "pets_allowed", true),
        item("h", "something_new", { odd: 1 }),
      ],
    });
    const { container } = page(<PrivacyPage />);
    const list = await screen.findByRole("list", { name: "What the AI remembers" });
    const text = list.textContent ?? "";
    for (const part of ["For sale", "Up to AED 2,000,000", "2 or more", "2 places", "swimming pool, gym", "Partly furnished", "Yes", "something new: Saved", "Worked out from your activity"]) {
      expect(text.replace(/ /g, " ")).toContain(part);
    }
    expect(text).not.toMatch(/[{}]/);
    expect(await axe(container)).toHaveNoViolations();
    fireEvent.click(screen.getByRole("button", { name: "Forget Bedrooms" }));
    await waitFor(() => expect(screen.queryByText("2 or more")).toBeNull());
    fireEvent.click(screen.getByRole("button", { name: "Forget everything" }));
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Forget everything" }));
    await screen.findByText("Nothing is remembered yet.");
    expect(calls).toEqual(["forget c", "forget all"]);
  });

  it("a failed switch says so and stays as it was", async () => {
    mockMemory();
    server.use(http.put(apiUrl("/me/preferences/consent/"), () => apiError(500, "server_error", "x")));
    page(<PrivacyPage />);
    const sw = await screen.findByRole("switch", { name: "Remember my preferences" });
    fireEvent.click(sw);
    await screen.findByText("Couldn't save that change");
    expect(sw).toHaveAttribute("aria-checked", "false");
  });
});

describe("data export", () => {
  const EXP: DataExport = { id: "ex-1", status: "ready", requested_at: "2026-12-03T08:00:00Z", expires_at: "2099-12-10T08:00:00Z" };
  const mockExport = (e: Partial<DataExport> = {}) => server.use(http.get(apiUrl("/compliance/export/ex-1/"), () => HttpResponse.json({ ...EXP, ...e })));

  it("a past end date counts as expired before the cleanup runs", () => {
    expect(exportState(EXP, new Date("2026-12-04"))).toBe("ready");
    expect(exportState(EXP, new Date("2100-01-01"))).toBe("expired");
    expect(exportState({ ...EXP, status: "pending", expires_at: null })).toBe("pending");
  });

  it("requesting opens the status page", async () => {
    mockMemory();
    server.use(http.post(apiUrl("/compliance/export/"), () => HttpResponse.json({ id: "ex-1", status: "pending" }, { status: 202 })));
    page(<PrivacyPage />);
    fireEvent.click(screen.getByRole("button", { name: "Request my data" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/account/privacy/exports/ex-1"));
  });

  it("earlier files are listed with their state (FBG-084)", async () => {
    mockMemory();
    server.use(http.get(apiUrl("/compliance/export/"), () => HttpResponse.json({ results: [EXP, { ...EXP, id: "ex-0", status: "expired", expires_at: null }] })));
    const { container } = page(<PrivacyPage />);
    const items = within(await screen.findByRole("list", { name: "Your data files" })).getAllByRole("listitem");
    expect(within(items[0]).getByRole("link")).toHaveAttribute("href", "/account/privacy/exports/ex-1");
    expect(items[0]).toHaveTextContent("Ready");
    expect(items[1]).toHaveTextContent("Deleted");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("ready: downloads the file; a file removed meanwhile is explained", async () => {
    mockExport();
    const created: Blob[] = [];
    URL.createObjectURL = (b) => (created.push(b as Blob), "blob:x");
    URL.revokeObjectURL = jest.fn();
    const click = jest.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => undefined);
    server.use(http.get(apiUrl("/compliance/export/ex-1/download/"), () => HttpResponse.json({ user: {} })));
    const { container } = page(<ExportPage id="ex-1" />);
    const button = await screen.findByRole("button", { name: "Download file" });
    expect(await axe(container)).toHaveNoViolations();
    fireEvent.click(button);
    await waitFor(() => expect(created).toHaveLength(1));
    server.use(http.get(apiUrl("/compliance/export/ex-1/download/"), () => apiError(404, "not_found", "x")));
    mockExport({ status: "expired", expires_at: null });
    fireEvent.click(screen.getByRole("button", { name: "Download file" }));
    await screen.findByText("The file is no longer available.");
    await screen.findByText("This file was deleted");
    click.mockRestore();
  });

  it("preparing, slow, and expired with a new request", async () => {
    mockExport({ status: "processing", expires_at: null, requested_at: new Date().toISOString() });
    const a = page(<ExportPage id="ex-1" />);
    await screen.findByText(/updates by itself/);
    a.unmount();
    mockExport({ status: "pending", expires_at: null, requested_at: new Date(Date.now() - 3_600_000).toISOString() });
    const b = page(<ExportPage id="ex-1" />);
    await screen.findByText(/longer than usual/);
    b.unmount();
    mockExport({ status: "expired", expires_at: null });
    server.use(http.post(apiUrl("/compliance/export/"), () => HttpResponse.json({ id: "ex-2", status: "pending" }, { status: 202 })));
    page(<ExportPage id="ex-1" />);
    fireEvent.click(await screen.findByRole("button", { name: "Request a new file" }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/account/privacy/exports/ex-2"));
  });

  it("an unknown request is explained", async () => {
    server.use(http.get(apiUrl("/compliance/export/ex-1/"), () => apiError(404, "not_found", "x")));
    page(<ExportPage id="ex-1" />);
    await screen.findByText(/can't find this request/);
  });
});

describe("delete account", () => {
  function mockDelete(answer: () => Response, logoutOk = true) {
    let calls = 0;
    mockMemory();
    server.use(
      http.delete(apiUrl("/compliance/my-data/"), () => {
        calls += 1;
        return answer();
      }),
      http.post(apiUrl("/auth/logout/"), () => (logoutOk ? HttpResponse.json({ detail: "Logged out." }) : apiError(401, "authentication_failed", "User is inactive"))),
    );
    return () => calls;
  }
  async function confirmWith(word: string) {
    if (!screen.queryByRole("dialog")) fireEvent.click(screen.getByRole("button", { name: "Delete my account" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Type DELETE to confirm"), { target: { value: word } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Delete for good" }));
  }
  const queued = () => HttpResponse.json({ id: "d-1", status: "pending" }, { status: 202 });

  it("nothing is sent until the word is typed", async () => {
    const calls = mockDelete(queued);
    page(<PrivacyPage />);
    await confirmWith("yes");
    await screen.findByText("Type DELETE to confirm.");
    expect(calls()).toBe(0);
    await confirmWith(" delete ");
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/login/account-deleted"));
    expect(calls()).toBe(1);
  });

  it("a refused sign-out doesn't stop it: the answer already cleared the cookies (FBG-085)", async () => {
    mockDelete(queued, false);
    page(<PrivacyPage />);
    await confirmWith("DELETE");
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/login/account-deleted"));
  });

  it("a refusal is explained and the account stays", async () => {
    mockDelete(() => apiError(409, "account.reservation_open", "Any text."));
    page(<PrivacyPage />);
    await confirmWith("DELETE");
    await screen.findByText(/You have a reservation in progress/);
    expect(replace).not.toHaveBeenCalled();
    expect(deleteBlock("account.owns_organization")).toBe("owner");
    expect(deleteBlock("account.staff")).toBe("staff");
    expect(deleteBlock("account.blocked")).toBeNull();
  });

  it("owners get a link to their team instead of the button; admins are told who can do it", async () => {
    mockMemory();
    const a = page(<PrivacyPage />, makeSession({ role: "owner" }));
    expect(screen.queryByRole("button", { name: "Delete my account" })).toBeNull();
    expect(screen.getByRole("link", { name: "Open the team of Acme Realty" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/team`);
    a.unmount();
    page(<PrivacyPage />, makeSession({ account: "admin" }));
    expect(screen.queryByRole("button", { name: "Delete my account" })).toBeNull();
    expect(screen.getByText("An administrator removes staff accounts.")).toBeInTheDocument();
  });

  it("the final page drops this tab's data", () => {
    const a = page(<AccountDeletedPage />);
    expect(a.queryClient.getQueryData(SESSION_QUERY_KEY)).toBeUndefined();
  });
});

it("every language has the same privacy texts", () => {
  const keys = (o: object, p = ""): string[] => Object.entries(o).flatMap(([k, v]) => (typeof v === "object" ? keys(v, `${p}${k}.`) : [`${p}${k}`]));
  expect(keys(ar.accountPrivacy)).toEqual(keys(en.accountPrivacy));
  expect(keys(ur.accountPrivacy)).toEqual(keys(en.accountPrivacy));
});
