/**
 * FE-ADMIN-014 AI console catalogue (SCR-ADM-022…024): prompts with their use and a link to the traces,
 * one prompt's template and versions, providers in failover order with today's price, price history and a
 * new price (checked locally, backend field errors and 409 under their fields), tools with their switch and
 * outcomes.
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { AiModelsPage, AiPromptDetailPage, AiPromptsPage, AiToolsPage } from "@/features/admin";
import { callOutcomes, checkPrice, type PriceInput } from "@/features/admin/ai-api";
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
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn() }),
  usePathname: () => "/admin/ai/x",
  useSearchParams: () => mockSearch,
}));
beforeEach(() => {
  mockReplace.mockReset();
  mockSearch = new URLSearchParams();
});

const staff = (role: PlatformRole) => makeSession({ account: "admin", platformRole: role });
const price: PriceInput = { model: "gpt-x-mini", effective_from: "2026-12-10", currency: "usd", input_per_mtok: "0.15", cached_per_mtok: "", output_per_mtok: "0.6" };

describe("helpers", () => {
  it("checks a price like the backend; outcomes most first", () => {
    expect(checkPrice(price)).toEqual({});
    expect(checkPrice({ ...price, model: " ", effective_from: "10/12/2026", currency: "US", input_per_mtok: "", output_per_mtok: "-1", cached_per_mtok: "abc" })).toEqual({
      model: "required", effective_from: "date", currency: "currency", input_per_mtok: "required", output_per_mtok: "number", cached_per_mtok: "number",
    });
    expect(checkPrice({ ...price, model: "x".repeat(81), input_per_mtok: "1000001" })).toEqual({ model: "tooLong", input_per_mtok: "number" });
    expect(callOutcomes({ ok: 3, error: 5, refused: 0 })).toEqual([["error", 5], ["ok", 3]]);
    expect(callOutcomes(undefined)).toEqual([]);
  });
});

describe("prompts", () => {
  it("lists prompts with their use; calls open the traces; the period goes to the backend", async () => {
    let params: URLSearchParams | null = null;
    server.use(
      http.get(apiUrl("/ai/ops/prompts/"), ({ request }) => {
        params = new URL(request.url).searchParams;
        return HttpResponse.json({ from: "2026-11-10", to: "2026-12-09", results: [
          { name: "property.score", version: 3, digest: "abc123", description: "Scores a listing", variables: ["market_name", "listing"], calls: 12, last_used: "2026-12-09T08:00:00Z" },
          { name: "fraud.check", version: 3, digest: "def456", description: "", variables: [], calls: 0, last_used: null },
        ] });
      }),
    );
    const { container } = renderWithProviders(<AiPromptsPage />, { session: staff("ai_admin") });
    expect(await screen.findByRole("heading", { name: "AI prompts", level: 1 })).toBeInTheDocument();
    const table = await screen.findByRole("table", { name: "AI prompts" });
    expect(within(table).getByRole("link", { name: "property.score" })).toHaveAttribute("href", "/admin/ai/prompts/property.score");
    expect(within(table).getByRole("link", { name: /12 calls with property.score/ })).toHaveAttribute("href", "/admin/ai/traces?days=30&prompt=property.score");
    expect(within(table).getByText("Not used")).toBeInTheDocument();
    expect(params!.get("from")).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("one prompt: template, variables, versions in use; unknown says so", async () => {
    server.use(
      http.get(apiUrl("/ai/ops/prompts/property.score/"), () =>
        HttpResponse.json({ name: "property.score", version: 3, digest: "abc123def4567890", description: "Scores a listing", variables: ["listing", "market_name"],
          template: "You are a {market_name} analyst.", versions_in_use: [
            { version: 3, digest: "abc123def4567890", current: true, calls: 10, first_used: "2026-12-01T00:00:00Z", last_used: "2026-12-09T00:00:00Z" },
            { version: 2, digest: "0000aaaa1111bbbb", current: false, calls: 2, first_used: "2026-11-01T00:00:00Z", last_used: "2026-11-30T00:00:00Z" },
          ] }),
      ),
      http.get(apiUrl("/ai/ops/prompts/nope/"), () => apiError(404, "not_found", "Unknown prompt.")),
    );
    const { container, unmount } = renderWithProviders(<AiPromptDetailPage name="property.score" />, { session: staff("super_admin") });
    expect(await screen.findByRole("heading", { name: "property.score", level: 1 })).toBeInTheDocument();
    expect(screen.getByText("You are a {market_name} analyst.")).toBeInTheDocument();
    expect(screen.getByText("market_name")).toBeInTheDocument();
    expect(screen.getByText("Current")).toBeInTheDocument();
    expect(screen.getByText("0000aaaa1111")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open the turns that used this prompt" })).toHaveAttribute("href", "/admin/ai/traces?days=30&prompt=property.score");
    expect(await axe(container)).toHaveNoViolations();
    unmount();
    renderWithProviders(<AiPromptDetailPage name="nope" />, { session: staff("super_admin") });
    expect(await screen.findByRole("heading", { name: "Prompt not found", level: 1 })).toBeInTheDocument();
  });
});

describe("models and prices", () => {
  function mocks() {
    const posted: unknown[] = [];
    let answer: "ok" | "exists" | "field" = "ok";
    server.use(
      http.get(apiUrl("/ai/ops/models/"), () =>
        HttpResponse.json({ from: "2026-12-03", to: "2026-12-09", results: [
          { provider: "openai", order: 1, configured: true, breaker_open: false, model: "gpt-x-mini",
            price: { currency: "USD", effective_from: "2026-12-01", input_per_mtok: 0.15, cached_per_mtok: 0.075, output_per_mtok: 0.6 },
            usage: { turns: 40, tokens_in: 12000, tokens_out: 3000, errors: 1 } },
          { provider: "gemini", order: 2, configured: false, breaker_open: false, model: "gemini-flash", price: null, usage: { turns: 0, tokens_in: 0, tokens_out: 0, errors: 0 } },
        ] }),
      ),
      http.get(apiUrl("/ai/ops/model-prices/"), () =>
        HttpResponse.json({ results: [{ id: 1, model: "gpt-x-mini", effective_from: "2026-12-01", currency: "USD", input_per_mtok: 0.15, cached_per_mtok: null, output_per_mtok: 0.6 }] }),
      ),
      http.post(apiUrl("/ai/ops/model-prices/"), async ({ request }) => {
        posted.push(await request.json());
        if (answer === "exists") return HttpResponse.json({ detail: "This model already has a price from that day.", code: "price.exists" }, { status: 409 });
        if (answer === "field") return apiError(400, "validation_error", "Invalid.", { currency: ["An ISO currency code."] });
        return HttpResponse.json({ id: 2, model: "gpt-x-mini", effective_from: "2026-12-10", currency: "USD", input_per_mtok: 0.15, cached_per_mtok: null, output_per_mtok: 0.6 }, { status: 201 });
      }),
    );
    return { posted, set: (a: typeof answer) => (answer = a) };
  }

  it("providers in order with today's price and use; price history", async () => {
    mocks();
    const { container } = renderWithProviders(<AiModelsPage />, { session: staff("ai_admin") });
    expect(await screen.findByRole("heading", { name: "openai", level: 3 })).toBeInTheDocument();
    expect(screen.getByText("Ready")).toBeInTheDocument();
    expect(screen.getByText("Not configured")).toBeInTheDocument();
    expect(screen.getByText("No price: costs not counted")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /40 turns on gpt-x-mini/ })).toHaveAttribute("href", "/admin/ai/traces?model=gpt-x-mini");
    expect(screen.getAllByText("USD 0.15 in · USD 0.60 out, per million tokens").length).toBeGreaterThan(0);
    expect(screen.getByText("Cached input USD 0.075")).toBeInTheDocument();
    expect(await screen.findByRole("table", { name: "Price history" })).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("adds a price: checked first, then the backend's 409 and field errors under their fields", async () => {
    const m = mocks();
    renderWithProviders(<AiModelsPage />, { session: staff("ai_admin") });
    fireEvent.click(await screen.findByRole("button", { name: "Add a price" }));
    const dialog = await screen.findByRole("dialog", { name: "Add a price" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Add price" }));
    expect(await within(dialog).findAllByText("Required.")).toHaveLength(3); // model, input, output
    expect(m.posted).toHaveLength(0);

    fireEvent.change(within(dialog).getByRole("combobox", { name: /^Model/ }), { target: { value: "gpt-x-mini" } });
    fireEvent.change(within(dialog).getByRole("textbox", { name: /^Input price/ }), { target: { value: "0.15" } });
    fireEvent.change(within(dialog).getByRole("textbox", { name: /^Output price/ }), { target: { value: "0.6" } });
    m.set("exists");
    fireEvent.click(within(dialog).getByRole("button", { name: "Add price" }));
    expect(await within(dialog).findByText(/already has a price from that day/)).toBeInTheDocument();
    expect(m.posted[0]).toMatchObject({ model: "gpt-x-mini", currency: "USD", input_per_mtok: "0.15", output_per_mtok: "0.6" });
    expect(m.posted[0]).not.toHaveProperty("cached_per_mtok");

    m.set("field");
    fireEvent.click(within(dialog).getByRole("button", { name: "Add price" }));
    expect(await within(dialog).findByText("An ISO currency code.")).toBeInTheDocument();

    m.set("ok");
    fireEvent.click(within(dialog).getByRole("button", { name: "Add price" }));
    expect(await screen.findByText("Price added for gpt-x-mini from 2026-12-10.")).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
});

describe("tools", () => {
  it("lists tools with effect, switch, markets and outcomes", async () => {
    server.use(
      http.get(apiUrl("/ai/ops/tools/"), () =>
        HttpResponse.json({ from: "2026-12-03", to: "2026-12-09", results: [
          { name: "create_enquiry", side_effect: "contact_share", requires_confirmation: true, flag: "feature_enquiries", enabled: false, markets: ["PK", "AE"], timeout_ms: 8000, parameters: ["listing_id", "message"], calls: { ok: 4, refused: 1 } },
          { name: "search_listings", side_effect: "none", requires_confirmation: false, flag: null, enabled: true, markets: [], timeout_ms: 2500, parameters: [], calls: {} },
        ] }),
      ),
    );
    const { container } = renderWithProviders(<AiToolsPage />, { session: staff("ai_admin") });
    const table = await screen.findByRole("table", { name: "AI tools" });
    await within(table).findByText("create_enquiry");
    expect(within(table).getByText("Shares contact details")).toBeInTheDocument();
    expect(within(table).getByText("Asks first")).toBeInTheDocument();
    expect(within(table).getByText("Off")).toBeInTheDocument();
    expect(within(table).getByText("PK, AE")).toBeInTheDocument();
    expect(within(table).getByText("All markets")).toBeInTheDocument();
    expect(within(table).getByText("always available")).toBeInTheDocument();
    expect(within(table).getByText("No calls")).toBeInTheDocument();
    expect(within(table).getByText("8 s")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });
});
