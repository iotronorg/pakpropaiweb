/**
 * SCR-ORG-109 — AI provider settings (backend ADR-115): five providers, their states, test → save → use, coded
 * refusals, keys that are never shown or kept, and the way back to RealTron's AI.
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ToastProvider } from "@/components/ui/Toast";
import { AIProviderPage, SettingsPage, missingFields, providerBody, providerForm, type AIProvider, type AIProviderEnum, type AIProviderList } from "@/features/settings";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";
import { TEST_ORG_ID, makeSession } from "@/test/fixtures";
import type { OrgRole } from "@/lib/session/types";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn() }),
  usePathname: () => "/w/org/settings",
  useSearchParams: () => new URLSearchParams(""),
}));

setupMswServer();

const render = (ui: React.ReactElement, role: OrgRole = "owner") =>
  renderWithProviders(<ToastProvider>{ui}</ToastProvider>, { session: makeSession({ account: "client", role }), orgId: TEST_ORG_ID });

const SPEC: Record<AIProviderEnum, Pick<AIProvider, "api_key_required" | "base_url_mode" | "accepted_options"> & { can: [boolean, boolean, boolean] }> = {
  local: {
    api_key_required: false,
    base_url_mode: "required",
    accepted_options: ["api_format", "vision_model", "transcription_model", "embedding_model", "timeout_s"],
    can: [false, false, false],
  },
  gemini: { api_key_required: true, base_url_mode: "none", accepted_options: [], can: [true, true, true] },
  claude: { api_key_required: true, base_url_mode: "none", accepted_options: ["effort"], can: [true, false, false] },
  openai: { api_key_required: true, base_url_mode: "optional", accepted_options: ["transcription_model", "embedding_model"], can: [true, true, true] },
  deepseek: { api_key_required: true, base_url_mode: "none", accepted_options: [], can: [false, false, false] },
};

function provider(p: AIProviderEnum, over: Partial<AIProvider> = {}): AIProvider {
  const { can, ...spec } = SPEC[p];
  return {
    provider: p,
    state: "not_configured",
    is_active: false,
    has_api_key: false,
    key_hint: "",
    model: "",
    base_url: "",
    options: {},
    platform_for_missing: false,
    capabilities: { chat: true, tools: true, json: true, vision: can[0], transcription: can[1], embeddings: can[2] },
    last_error_code: "",
    last_tested_at: null,
    last_success_at: null,
    updated_at: null,
    usage: { calls: 0, tokens_in: 0, tokens_out: 0 },
    ...spec,
    ...over,
  };
}

const list = (...over: AIProvider[]): AIProviderList => {
  const results = (Object.keys(SPEC) as AIProviderEnum[]).map((p) => over.find((o) => o.provider === p) ?? provider(p));
  return { active: results.find((p) => p.is_active)?.provider ?? null, results };
};
const saved = (p: AIProviderEnum, over: Partial<AIProvider> = {}) =>
  provider(p, { state: "connected", has_api_key: true, key_hint: "wxyz", model: "m-1", updated_at: "2026-12-19T10:00:00Z", ...over });
const active = (p: AIProviderEnum, over: Partial<AIProvider> = {}) => saved(p, { state: "active", is_active: true, ...over });

const serve = (data: AIProviderList) => server.use(http.get(apiUrl("/ai/providers/"), () => HttpResponse.json(data)));
const card = (name: RegExp) => screen.findByRole("button", { name });
const type = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe("request helpers", () => {
  it("sends only what the provider accepts, and a key only when typed", () => {
    const f = { ...providerForm(saved("claude")), effort: "low" as const, vision_model: "x", base_url: "https://x" };
    expect(providerBody(saved("claude"), f)).toEqual({ model: "m-1", options: { effort: "low" }, platform_for_missing: false });
    expect(providerBody(saved("claude"), { ...f, api_key: " k " })).toMatchObject({ api_key: "k" });
  });

  it("asks for the key again when the address changes", () => {
    const p = saved("local", { base_url: "https://a.example.com" });
    const f = providerForm(p);
    expect(missingFields(p, f)).toEqual({});
    expect(missingFields(p, { ...f, base_url: "https://b.example.com" })).toEqual({ api_key: "required_for_new_address" });
    expect(missingFields(p, { ...f, timeout_s: "500" })).toEqual({ "options.timeout_s": "invalid" });
  });
});

describe("SCR-ORG-109 AI provider", () => {
  it("lists five providers with their state and says what stays with RealTron", async () => {
    serve(list(saved("openai"), provider("gemini", { state: "incomplete", updated_at: "2026-12-19T10:00:00Z" })));
    const { container } = render(<AIProviderPage orgId={TEST_ORG_ID} />);
    expect(await screen.findByText("You're using RealTron's AI")).toBeInTheDocument();
    expect(within(await card(/^OpenAI/)).getByText("Connected")).toBeInTheDocument();
    expect(within(await card(/^Google Gemini/)).getByText("Configuration incomplete")).toBeInTheDocument();
    for (const name of [/^Local AI/, /^Anthropic Claude/, /^DeepSeek/]) expect(within(await card(name)).getByText("Not configured")).toBeInTheDocument();
    expect(screen.getByText("Reading documents sent for verification")).toBeInTheDocument();
    fireEvent.click(await card(/^Local AI/));
    expect(await card(/^Local AI/)).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByLabelText(/Server address/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("tests, then switches after confirmation; the key is sent once and then gone", async () => {
    const calls: [string, Record<string, unknown>][] = [];
    serve(list());
    server.use(
      http.post(apiUrl("/ai/providers/claude/models/"), async ({ request }) => {
        calls.push(["models", (await request.json()) as Record<string, unknown>]);
        return HttpResponse.json({ results: [{ id: "claude-a", label: "Claude A" }] });
      }),
      http.post(apiUrl("/ai/providers/claude/test/"), async ({ request }) => {
        calls.push(["test", (await request.json()) as Record<string, unknown>]);
        return HttpResponse.json({ ok: true, code: "", message: "" });
      }),
      http.put(apiUrl("/ai/providers/claude/"), async ({ request }) => {
        calls.push(["save", (await request.json()) as Record<string, unknown>]);
        return HttpResponse.json(list(active("claude", { model: "claude-a" })));
      }),
    );
    render(<AIProviderPage orgId={TEST_ORG_ID} />);
    fireEvent.click(await card(/^Anthropic Claude/));
    fireEvent.click(screen.getByRole("button", { name: "Test connection" }));
    expect(screen.getAllByText("Required.")).toHaveLength(2);
    expect(calls).toEqual([]);

    expect(screen.getByLabelText(/API key/)).toHaveAttribute("type", "password");
    type(/API key/, "sk-ant-secret");
    fireEvent.click(screen.getByRole("button", { name: "Load models" }));
    fireEvent.click(await screen.findByRole("combobox", { name: /^Model/ }));
    fireEvent.click(await screen.findByRole("option", { name: /Claude A/ }));
    fireEvent.click(screen.getByRole("button", { name: "Test connection" }));
    expect(await screen.findByText("Connection works")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Use Anthropic Claude" }));
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText(/we don't switch to another provider for you/)).toBeInTheDocument();
    fireEvent.click(within(dialog).getByRole("button", { name: "Use Anthropic Claude" }));
    expect((await screen.findAllByText(/Anthropic Claude is in use/)).length).toBeGreaterThan(0);
    expect(calls.map(([k]) => k)).toEqual(["models", "test", "save"]);
    expect(calls[2][1]).toMatchObject({ api_key: "sk-ant-secret", model: "claude-a", activate: true });
    await waitFor(() => expect(screen.getByLabelText(/API key/)).toHaveValue(""));
    expect(screen.getByText("wxyz")).toBeInTheDocument();
    expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toContain("sk-ant-secret");
  });

  it("explains a refused switch and keeps what was typed", async () => {
    serve(list(active("openai"), saved("deepseek")));
    server.use(http.put(apiUrl("/ai/providers/deepseek/"), () => apiError(409, "ai_provider.quota", "x")));
    render(<AIProviderPage orgId={TEST_ORG_ID} />);
    fireEvent.click(await card(/^DeepSeek/));
    type(/^Model/, "other");
    fireEvent.click(screen.getByRole("button", { name: "Use DeepSeek" }));
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Use DeepSeek" }));
    expect(await screen.findByText(/no credit or quota left.*Nothing was changed/)).toBeInTheDocument();
    expect(screen.getByText("OpenAI is in use")).toBeInTheDocument();
    // Typed values stay while looking at another provider.
    fireEvent.click(await card(/^OpenAI/));
    fireEvent.click(await card(/^DeepSeek/));
    expect(screen.getByLabelText(/^Model/)).toHaveValue("other");
  });

  it("shows the server's field refusals in the reader's words", async () => {
    serve(list());
    server.use(
      http.post(apiUrl("/ai/providers/local/test/"), () =>
        HttpResponse.json(
          { error_info: { status: 400, code: "validation_error", message: "x", fields: { base_url: ["x"] }, field_codes: { base_url: "address_blocked" } } },
          { status: 400 },
        ),
      ),
    );
    render(<AIProviderPage orgId={TEST_ORG_ID} />);
    fireEvent.click(await card(/^Local AI/));
    type(/Server address/, "https://10.0.0.1");
    type(/^Model/, "llama");
    fireEvent.click(screen.getByRole("button", { name: "Test connection" }));
    expect(await screen.findByText(/This address isn't allowed/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Server address/)).toHaveAttribute("aria-invalid", "true");
  });

  it("says what is missing and asks before RealTron's AI fills in", async () => {
    let body: Record<string, unknown> = {};
    serve(list(active("claude")));
    server.use(
      http.put(apiUrl("/ai/providers/claude/"), async ({ request }) => {
        body = (await request.json()) as Record<string, unknown>;
        return HttpResponse.json(list(active("claude", { platform_for_missing: true })));
      }),
    );
    render(<AIProviderPage orgId={TEST_ORG_ID} />);
    expect(await screen.findByText("Clients are asked to type instead.")).toBeInTheDocument();
    const allow = screen.getByRole("switch", { name: /Let RealTron's AI do/ });
    expect(allow).toHaveAttribute("aria-checked", "false");
    fireEvent.click(allow);
    fireEvent.click(screen.getByRole("button", { name: "Test and save" }));
    expect(await screen.findByText("Settings saved.")).toBeInTheDocument();
    expect(body).toMatchObject({ platform_for_missing: true, activate: false });
    expect(body).not.toHaveProperty("api_key");
  });

  it("shows a provider that stopped working, and goes back to RealTron's AI", async () => {
    serve(list(active("openai", { last_error_code: "auth" })));
    server.use(http.post(apiUrl("/ai/providers/use-platform/"), () => HttpResponse.json(list(saved("openai")))));
    render(<AIProviderPage orgId={TEST_ORG_ID} />);
    expect(await screen.findByText("OpenAI is in use but not working")).toBeInTheDocument();
    expect(within(await card(/^OpenAI/)).getByText("Connection failed")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Remove settings" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Use RealTron's AI" }));
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Use RealTron's AI" }));
    expect(await screen.findByText("You're using RealTron's AI")).toBeInTheDocument();
  });

  it("removes stored settings after confirmation", async () => {
    let deleted = false;
    serve(list(saved("gemini")));
    server.use(http.delete(apiUrl("/ai/providers/gemini/"), () => ((deleted = true), HttpResponse.json(list()))));
    render(<AIProviderPage orgId={TEST_ORG_ID} />);
    fireEvent.click(await card(/^Google Gemini/));
    fireEvent.click(screen.getByRole("button", { name: "Remove settings" }));
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Remove" }));
    await waitFor(() => expect(deleted).toBe(true));
    await waitFor(async () => expect(within(await card(/^Google Gemini/)).getByText("Not configured")).toBeInTheDocument());
  });

  it("is for owners and org admins only", async () => {
    let asked = false;
    server.use(http.get(apiUrl("/ai/providers/"), () => ((asked = true), HttpResponse.json(list()))));
    render(<AIProviderPage orgId={TEST_ORG_ID} />, "agent");
    expect(await screen.findByText("You can't change the AI provider")).toBeInTheDocument();
    expect(asked).toBe(false);
  });

  it("is linked from Settings", async () => {
    render(<SettingsPage orgId={TEST_ORG_ID} />, "org_admin");
    expect(await screen.findByRole("link", { name: /AI provider/ })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/settings/ai-provider`);
  });
});
