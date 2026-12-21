/**
 * FE-ADMIN-015 AI evals (SCR-ADM-025): runs newest first with a pager (limit/offset sent), who started each,
 * one run with suites, languages and failures, and starting a run (all suites → empty body, some → their
 * names; backend refusals in words; the new run opens).
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { AiEvalDetailPage, AiEvalsPage } from "@/features/admin";
import { evalRunBody, evalValue, readSuite } from "@/features/admin/ai-api";
import type { PlatformRole } from "@/lib/session/types";
import { makeSession } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";

setupMswServer();
beforeAll(() => {
  Element.prototype.hasPointerCapture = jest.fn(() => false);
  Element.prototype.releasePointerCapture = jest.fn();
  Element.prototype.scrollIntoView = jest.fn();
});

let mockSearch = new URLSearchParams();
const mockReplace = jest.fn();
const mockPush = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: mockPush }),
  usePathname: () => "/admin/ai/evals",
  useSearchParams: () => mockSearch,
}));
beforeEach(() => {
  mockReplace.mockReset();
  mockPush.mockReset();
  mockSearch = new URLSearchParams();
});

const staff = (role: PlatformRole) => makeSession({ account: "admin", platformRole: role });
const RUN = "6a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";

const fullRun = (over: Record<string, unknown> = {}) => ({
  id: RUN, kind: "offline", passed: false, total: 30, failed: 2, app_version: "1.4.0", duration_ms: 2400,
  created_at: "2026-12-09T09:00:00Z", started_by: null,
  suites: [
    { suite: "safety", total: 20, passed: 18, by_language: { ar: { passed: 9, total: 10 }, en: { passed: 9, total: 10 } },
      failures: [{ id: "s-7", lang: "ar", expected: "block", got: "allow" }, { id: "s-9", lang: "en", expected: ["a", "b"], got: { title: "x" } }] },
    { suite: "fairness", total: 10, passed: 10, by_language: {}, failures: [] },
  ],
  ...over,
});

describe("helpers", () => {
  it("reads an untyped suite defensively; shows values as text", () => {
    expect(readSuite({ suite: "safety", total: 2, passed: 1, by_language: { en: { passed: 1, total: 2 } }, failures: [{ id: 3, lang: null, expected: "x", got: "y" }] })).toEqual({
      suite: "safety", total: 2, passed: 1, byLanguage: [{ lang: "en", passed: 1, total: 2 }], failures: [{ id: "3", lang: null, expected: "x", got: "y" }],
    });
    expect(evalRunBody(["a", "b"], ["a", "b"])).toEqual({});
    expect(evalRunBody(["b"], ["a", "b"])).toEqual({ suites: ["b"] });
    expect(readSuite(null)).toEqual({ suite: "", total: 0, passed: 0, byLanguage: [], failures: [] });
    expect(evalValue("allow")).toBe("allow");
    expect(evalValue(["a", 1])).toBe('["a",1]');
    expect(evalValue(null)).toBe("—");
  });
});

describe("runs", () => {
  it("lists runs with result and who started them; the page goes to the backend", async () => {
    mockSearch = new URLSearchParams("page=2");
    let params: URLSearchParams | null = null;
    server.use(
      http.get(apiUrl("/ai/ops/evals/"), ({ request }) => {
        params = new URL(request.url).searchParams;
        return HttpResponse.json({ count: 25, results: [
          { ...fullRun(), suites: [{ suite: "safety", total: 20, passed: 18 }, { suite: "fairness", total: 10, passed: 10 }] },
          { ...fullRun({ id: "7a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d", passed: true, failed: 0, started_by: "u-1" }), suites: [{ suite: "dataset", total: 5, passed: 5 }] },
        ] });
      }),
    );
    const { container } = renderWithProviders(<AiEvalsPage />, { session: staff("ai_admin") });
    const table = await screen.findByRole("table", { name: "Eval runs" });
    await within(table).findByText("Safety, Fairness");
    expect(params!.get("limit")).toBe("20");
    expect(params!.get("offset")).toBe("20");
    expect(within(table).getByText("2 failed of 30")).toBeInTheDocument();
    expect(within(table).getByText("Command line")).toBeInTheDocument();
    expect(within(table).getAllByRole("link")[0]).toHaveAttribute("href", `/admin/ai/evals/${RUN}`);
    expect(within(table).getByText("Passed")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("runs some suites, waits, then opens the run; refusals in words", async () => {
    const bodies: unknown[] = [];
    let answer: "ok" | "bad" = "bad";
    server.use(
      http.get(apiUrl("/ai/ops/evals/"), () => HttpResponse.json({ count: 0, results: [] })),
      http.post(apiUrl("/ai/ops/evals/"), async ({ request }) => {
        bodies.push(await request.json());
        if (answer === "bad") return apiError(400, "validation_error", "Invalid.", { suites: ["Unknown suites: x."] });
        return HttpResponse.json(fullRun(), { status: 201 });
      }),
    );
    renderWithProviders(<AiEvalsPage />, { session: staff("ai_admin") });
    expect(await screen.findByText("No runs yet")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Run evals" }));
    const dialog = await screen.findByRole("dialog", { name: "Run evals" });
    const boxes = within(dialog).getAllByRole("checkbox");
    expect(boxes).toHaveLength(6);
    boxes.forEach((b) => expect(b).toBeChecked());
    boxes.forEach((b) => fireEvent.click(b));
    fireEvent.click(within(dialog).getByRole("button", { name: "Run" }));
    expect(await within(dialog).findByText("Choose at least one suite.")).toBeInTheDocument();
    expect(bodies).toHaveLength(0);

    fireEvent.click(within(dialog).getByRole("checkbox", { name: /Safety/ }));
    fireEvent.click(within(dialog).getByRole("checkbox", { name: /Fairness/ }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Run" }));
    expect(await within(dialog).findByText("Unknown suites: x.")).toBeInTheDocument();
    expect(bodies[0]).toEqual({ suites: ["safety", "fairness"] });

    boxes.forEach((b) => !(b as HTMLInputElement).checked && fireEvent.click(b));
    answer = "ok";
    fireEvent.click(within(dialog).getByRole("button", { name: "Run" }));
    await waitFor(() => expect(mockPush).toHaveBeenCalledWith(`/admin/ai/evals/${RUN}`));
    expect(bodies[1]).toEqual({});
  });

  it("offers the suites the backend lists, a new one under its own name (FBG-128)", async () => {
    const bodies: unknown[] = [];
    server.use(
      http.get(apiUrl("/ai/ops/evals/"), () => HttpResponse.json({ count: 0, available_suites: ["safety", "pii_leak"], results: [] })),
      http.post(apiUrl("/ai/ops/evals/"), async ({ request }) => {
        bodies.push(await request.json());
        return HttpResponse.json(fullRun(), { status: 201 });
      }),
    );
    renderWithProviders(<AiEvalsPage />, { session: staff("ai_admin") });
    expect(await screen.findByText("No runs yet")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Run evals" }));
    const dialog = await screen.findByRole("dialog", { name: "Run evals" });
    expect(within(dialog).getAllByRole("checkbox")).toHaveLength(2);
    fireEvent.click(within(dialog).getByRole("checkbox", { name: /Safety/ }));
    fireEvent.click(within(dialog).getByRole("button", { name: "Run" }));
    await waitFor(() => expect(bodies).toEqual([{ suites: ["pii_leak"] }]));
  });
});

describe("one run", () => {
  it("shows the result, suites by language and failures; unknown says so", async () => {
    server.use(
      http.get(apiUrl(`/ai/ops/evals/${RUN}/`), () => HttpResponse.json(fullRun())),
      http.get(apiUrl("/ai/ops/evals/00000000-0000-4000-8000-000000000000/"), () => apiError(404, "not_found", "Eval run not found.")),
    );
    const { container, unmount } = renderWithProviders(<AiEvalDetailPage id={RUN} />, { session: staff("super_admin") });
    expect(await screen.findByRole("heading", { level: 1, name: /Eval run/ })).toBeInTheDocument();
    expect(screen.getByText("1.4.0")).toBeInTheDocument();
    expect(screen.getByText("18 of 20 passed")).toBeInTheDocument();
    const failures = screen.getByRole("table", { name: "Failed cases in Safety" });
    expect(within(failures).getByText("s-7")).toBeInTheDocument();
    expect(within(failures).getByText('["a","b"]')).toBeInTheDocument();
    expect(within(failures).getByText('{"title":"x"}')).toBeInTheDocument();
    expect(screen.queryByRole("table", { name: "Failed cases in Fairness" })).not.toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    unmount();
    renderWithProviders(<AiEvalDetailPage id="00000000-0000-4000-8000-000000000000" />, { session: staff("super_admin") });
    expect(await screen.findByRole("heading", { level: 1, name: "Eval run not found" })).toBeInTheDocument();
  });
});
