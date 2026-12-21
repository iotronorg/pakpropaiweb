/** FBG-080 session list, FBG-078 agent licence, FBG-074 tenant theme, against pakpropai@c045d69. */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ToastProvider } from "@/components/ui/Toast";
import { LicenceCard } from "@/features/account/LicenceCard";
import { SessionsCard } from "@/features/account/SessionsCard";
import { deviceName, type SignedInSession } from "@/features/account/sessions-api";
import { fetchTenantTheme, PLATFORM_DEFAULTS, THEME_TIMEOUT_MS } from "@/lib/theme";
import { makeSession } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";

jest.mock("server-only", () => ({}));

setupMswServer();

const CHROME = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";
const row = (id: string, device: string, current = false): SignedInSession => ({
  id, device, ip: "203.0.113.7", created_at: "2026-12-01T08:00:00Z", last_used_at: "2026-12-03T08:00:00Z", expires_at: "2026-12-30T08:00:00Z", current,
});
const show = (ui: React.ReactElement) => renderWithProviders(<ToastProvider>{ui}</ToastProvider>, { session: makeSession({ account: "agent" }) });

function mockSessions(start: SignedInSession[]) {
  let rows = start;
  const calls: string[] = [];
  server.use(
    http.get(apiUrl("/auth/sessions/"), () => HttpResponse.json({ results: rows })),
    http.delete(apiUrl("/auth/sessions/"), () => {
      calls.push("others");
      rows = rows.filter((r) => r.current);
      return HttpResponse.json({ ended: 1 });
    }),
    http.delete(apiUrl("/auth/sessions/:id/"), ({ params }) => {
      calls.push(String(params.id));
      rows = rows.filter((r) => r.id !== params.id);
      return new HttpResponse(null, { status: 204 });
    }),
  );
  return calls;
}

describe("sessions", () => {
  it("names devices; unknown ones aren't guessed", () => {
    expect(deviceName(CHROME)).toEqual({ browser: "Chrome", system: "Mac" });
    expect(deviceName(IPHONE)).toEqual({ browser: "Safari", system: "iPhone" });
    expect(deviceName(`${CHROME} Edg/140.0`).browser).toBe("Edge");
    expect(deviceName("curl/8")).toEqual({ browser: null, system: null });
  });

  it("ends one, then every other; this device has no sign-out here; accessible", async () => {
    const calls = mockSessions([row("a", CHROME, true), row("b", IPHONE), row("c", "curl/8")]);
    const { container } = show(<SessionsCard />);
    const items = within(await screen.findByRole("list", { name: "Where you're signed in" })).getAllByRole("listitem");
    expect(items[0]).toHaveTextContent("Chrome on Mac");
    expect(items[0]).toHaveTextContent("This device");
    expect(within(items[0]).queryByRole("button")).toBeNull();
    expect(await axe(container)).toHaveNoViolations();
    fireEvent.click(screen.getByRole("button", { name: /^Sign out Safari on iPhone/ }));
    await waitFor(() => expect(screen.queryByText("Safari on iPhone")).toBeNull());
    fireEvent.click(screen.getByRole("button", { name: "Sign out everywhere else" }));
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Sign out everywhere else" }));
    await waitFor(() => expect(screen.queryByText("Unknown device")).toBeNull());
    expect(calls).toEqual(["b", "others"]);
  });

  it("no 'everywhere else' when this device isn't known, since it would be signed out too", async () => {
    mockSessions([row("b", IPHONE), row("c", CHROME)]);
    show(<SessionsCard />);
    await screen.findByText("Safari on iPhone");
    expect(screen.queryByRole("button", { name: "Sign out everywhere else" })).toBeNull();
  });
});

describe("agent licence", () => {
  it("saves the number; the market's format error lands on the field", async () => {
    const sent: unknown[] = [];
    server.use(
      http.get(apiUrl("/agents/me/"), () => HttpResponse.json({ license_number: "" })),
      http.patch(apiUrl("/agents/me/"), async ({ request }) => {
        const b = (await request.json()) as { license_number: string };
        sent.push(b);
        return b.license_number === "abc" ? apiError(400, "validation_error", "Invalid input.", { license_number: ["Not a valid BRN."] }) : HttpResponse.json(b);
      }),
    );
    show(<LicenceCard />);
    const input = await screen.findByLabelText("Licence number");
    fireEvent.change(input, { target: { value: "abc" } });
    fireEvent.click(screen.getByRole("button", { name: "Save licence" }));
    await screen.findByText("Not a valid BRN.");
    fireEvent.change(input, { target: { value: " 45123 " } });
    fireEvent.click(screen.getByRole("button", { name: "Save licence" }));
    await screen.findByText("Licence number saved");
    expect(input).toHaveValue("45123");
    expect(sent).toEqual([{ license_number: "abc" }, { license_number: "45123" }]);
  });
});

it("the tenant theme is asked for by the visitor's domain, without the port (FBG-074)", async () => {
  const real = global.fetch;
  const f = jest.fn().mockResolvedValue({ ok: true, json: async () => ({ primary_color: "#0F766E", updated_at: "x" }) });
  global.fetch = f as unknown as typeof fetch;
  try {
    expect((await fetchTenantTheme("Homes.Example.com:3000")).custom).toBe(true);
    expect(String(f.mock.calls[0][0])).toMatch(/\/theme\/\?domain=homes\.example\.com$/);
  } finally {
    global.fetch = real;
  }
});

it("a malformed Host is not passed on and is not its own cache entry (QA-FE-006)", async () => {
  const real = global.fetch;
  const f = jest.fn().mockResolvedValue({ ok: true, json: async () => ({}) });
  global.fetch = f as unknown as typeof fetch;
  try {
    for (const host of ["evil.example/../x", "a b.example", "x".repeat(300) + ".example", "homes.example.com\\@evil", "[::1]:3000"]) {
      await fetchTenantTheme(host);
    }
    for (const call of f.mock.calls) expect(String(call[0])).toMatch(/\/theme\/$/);
    await fetchTenantTheme("xn--homes-9ra.example.com:443");
    expect(String(f.mock.calls.at(-1)![0])).toMatch(/\?domain=xn--homes-9ra\.example\.com$/);
  } finally {
    global.fetch = real;
  }
});

describe("the tenant theme read on the server (QA-FE-003)", () => {
  const real = global.fetch;
  const env = { ...process.env };
  afterEach(() => {
    global.fetch = real;
    process.env = { ...env };
    jest.useRealTimers();
  });

  it("uses the server's own address for the API when one is set", async () => {
    process.env.API_INTERNAL_URL = "http://api.internal:8000/api/v1";
    process.env.NEXT_PUBLIC_API_URL = "https://api.example.com/api/v1";
    const f = jest.fn().mockResolvedValue({ ok: true, json: async () => ({}) });
    global.fetch = f as unknown as typeof fetch;
    await fetchTenantTheme("homes.example.com");
    expect(String(f.mock.calls[0][0])).toMatch(/^http:\/\/api\.internal:8000\/api\/v1\/theme\//);
  });

  it("treats an empty address as unset (docker-compose.prod.yml passes one)", async () => {
    process.env.API_INTERNAL_URL = "";
    process.env.NEXT_PUBLIC_API_URL = "https://api.example.com/api/v1";
    const f = jest.fn().mockResolvedValue({ ok: true, json: async () => ({}) });
    global.fetch = f as unknown as typeof fetch;
    await fetchTenantTheme("homes.example.com");
    expect(String(f.mock.calls[0][0])).toMatch(/^https:\/\/api\.example\.com\/api\/v1\/theme\//);
  });

  it("gives up on a slow API and serves the platform colours", async () => {
    let signal: AbortSignal | undefined;
    global.fetch = jest.fn((_url: unknown, init?: RequestInit) => {
      signal = init?.signal ?? undefined;
      return new Promise((_resolve, reject) =>
        signal?.addEventListener("abort", () => reject(signal?.reason)));
    }) as unknown as typeof fetch;
    const started = Date.now();
    const theme = await fetchTenantTheme("homes.example.com");
    expect(signal).toBeDefined();
    expect(theme).toEqual(PLATFORM_DEFAULTS);
    expect(Date.now() - started).toBeLessThan(THEME_TIMEOUT_MS + 1500);
  }, THEME_TIMEOUT_MS + 5000);
});
