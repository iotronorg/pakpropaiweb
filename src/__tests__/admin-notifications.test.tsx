/**
 * FE-ADMIN-019 console notifications (SCR-ADM-047) against pakpropai@fdd14d2
 * apps/notifications/views.py — the same per-person list as SCR-ORG-004 with the console's links
 * (`consoleNotificationHref`), the console bell, and WhatsApp marks removed from the text.
 */
import { fireEvent, screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ToastProvider } from "@/components/ui/Toast";
import { NotificationsAdminPage } from "@/features/admin";
import { ConsoleNotificationBell, type Notification } from "@/features/notifications";
import { consoleNotificationHref, plainMessage } from "@/features/notifications/links";
import { makeSession } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ push: jest.fn(), replace: jest.fn(), prefetch: jest.fn() }),
  usePathname: () => "/admin/notifications",
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

setupMswServer();

const ORG = "33333333-3333-4333-8333-333333333333";
const row = (id: string, extra: Partial<Notification> = {}): Notification => ({
  id, title: `Title ${id}`, message: `Message ${id}`, channel: "whatsapp", status: "failed", is_read: false,
  created_at: "2026-12-09T08:00:00Z", sent_at: null, ...extra,
});

function mockApi(rows: Notification[]) {
  let data = rows.map((r) => ({ ...r }));
  const marks: unknown[] = [];
  server.use(
    http.get(apiUrl("/notifications/"), ({ request }) => {
      const u = new URL(request.url);
      const list = u.searchParams.get("unread") === "true" ? data.filter((r) => !r.is_read) : data;
      const limit = Number(u.searchParams.get("limit") ?? 50);
      return HttpResponse.json({ count: list.length, unread_count: data.filter((r) => !r.is_read).length, results: list.slice(0, limit) });
    }),
    http.post(apiUrl("/notifications/mark-read/"), async ({ request }) => {
      const body = (await request.json()) as { ids?: string[] };
      marks.push(body);
      data = data.map((r) => (!body.ids || body.ids.includes(r.id) ? { ...r, is_read: true } : r));
      return HttpResponse.json({ marked_read: 1 });
    }),
  );
  return marks;
}

const ops = makeSession({ account: "admin", platformRole: "ops_admin" });
const aiAdmin = makeSession({ account: "admin", platformRole: "ai_admin" });
const render = (ui: React.ReactElement, session = ops) => renderWithProviders(<ToastProvider>{ui}</ToastProvider>, { session });

describe("consoleNotificationHref", () => {
  it("opens moderation only for moderators; /w paths only in the person's own organizations", () => {
    expect(consoleNotificationHref({ path: "/moderation" }, [], true)).toBe("/moderation");
    expect(consoleNotificationHref({ path: "/moderation/" }, [], true)).toBe("/moderation");
    expect(consoleNotificationHref({ path: "/moderation" }, [], false)).toBeNull();
    expect(consoleNotificationHref({ path: "/leads/abc", organization_id: ORG }, [ORG], false)).toBe(`/w/${ORG}/leads/abc`);
    expect(consoleNotificationHref({ path: "/leads/abc", organization_id: ORG }, [], true)).toBeNull();
    expect(consoleNotificationHref({ path: "/leads/abc" }, [ORG], true)).toBeNull();
    expect(consoleNotificationHref({ path: null }, [], true)).toBeNull();
    expect(consoleNotificationHref({ path: "https://evil.example/moderation" }, [], true)).toBeNull();
  });

  it("console paths of platform alerts open when the person can see that page (FBG-131)", () => {
    const can = (p: string) => p.startsWith("/admin/system");
    expect(consoleNotificationHref({ path: "/admin/system/security" }, [], false, can)).toBe("/admin/system/security");
    expect(consoleNotificationHref({ path: "/admin/system/config/" }, [], false, can)).toBe("/admin/system/config");
    expect(consoleNotificationHref({ path: "/admin/compliance/privacy" }, [], false, can)).toBeNull();
    expect(consoleNotificationHref({ path: "/admin/system/security" }, [], false)).toBeNull(); // no predicate: never
    expect(consoleNotificationHref({ path: "/admin/system/../users" }, [], false, () => true)).toBeNull();
    expect(consoleNotificationHref({ path: "/admin/system?x=1" }, [], false, () => true)).toBeNull();
  });
});

describe("plainMessage", () => {
  it("drops WhatsApp marks around words and keeps everything else", () => {
    expect(plainMessage("🚨 *Guardrail blocked a prompt_injection attempt.*\n\nPhone: `+923001234567`")).toBe(
      "🚨 Guardrail blocked a prompt_injection attempt.\n\nPhone: +923001234567",
    );
    expect(plainMessage("✅ *Your Report is Ready*")).toBe("✅ Your Report is Ready");
    expect(plainMessage("_soon_ and ~old~ and ```block```")).toBe("soon and old and block");
    expect(plainMessage("snake_case_name stays, 2 * 3 * 4 stays")).toBe("snake_case_name stays, 2 * 3 * 4 stays");
  });
});

describe("console notifications page", () => {
  it("lists alerts in plain text, links moderation, untitled rows get a heading; no axe violations", async () => {
    const marks = mockApi([
      row("a", { title: "🚨 Security Alert: Prompt Injection", message: "🚨 *Guardrail blocked a prompt_injection attempt.*\n\nOrganization: `none`" }),
      row("b", { title: "Moderation overdue", message: "3 item(s) passed the review deadline.", path: "/moderation" }),
      row("c", { title: "", message: "RTBF erasure failed permanently for request 9.", is_read: true }),
    ]);
    const view = render(<NotificationsAdminPage />);
    expect(await screen.findByRole("heading", { level: 1, name: "Notifications" })).toBeInTheDocument();
    expect(screen.getByText(/as a platform admin/)).toBeInTheDocument();
    expect(await screen.findByText(/Guardrail blocked a prompt_injection attempt\./)).toBeInTheDocument();
    expect(screen.queryByText(/\*Guardrail/)).not.toBeInTheDocument();
    // An ops alert has no target: not a link.
    expect(screen.queryByRole("link", { name: /Security Alert/ })).not.toBeInTheDocument();
    // Untitled rows get a generic heading.
    expect(screen.getByText("Notification")).toBeInTheDocument();
    // ops_admin moderates globally: the overdue row opens the queue and is marked read.
    const link = screen.getByRole("link", { name: /Moderation overdue/ });
    expect(link).toHaveAttribute("href", "/moderation");
    fireEvent.click(link);
    expect(await screen.findByText("Notification")).toBeInTheDocument();
    await screen.findByRole("tab", { name: "Unread (1)" });
    expect(marks).toContainEqual({ ids: ["b"] });
    expect(await axe(view.container)).toHaveNoViolations();
  });

  it("platform alerts: translated heading by event, own words below, open the console page the person can see", async () => {
    mockApi([
      row("s", { event: "security.guardrail_violation", title: "Security alert: prompt injection", message: "Guardrail blocked a prompt_injection attempt.", path: "/admin/system/security" }),
      row("e", { event: "compliance.erasure_failed", title: "Erasure failed", message: "Right-to-erasure request 9 failed permanently: OSError.", path: "/admin/compliance/privacy" }),
    ]);
    render(<NotificationsAdminPage />);
    // ops admin: security events are theirs (admin.audit), privacy operations are not.
    const security = await screen.findByRole("link", { name: /Security alert: the assistant blocked an attempt/ });
    expect(security).toHaveAttribute("href", "/admin/system/security");
    expect(screen.getByText(/Security alert: prompt injection/)).toBeInTheDocument();
    expect(screen.getByText("Erasure request failed")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Erasure request failed/ })).not.toBeInTheDocument();
  });

  it("a non-moderator's overdue row is not a link; console wording when empty; errors retry", async () => {
    mockApi([row("b", { title: "Moderation overdue", path: "/moderation" })]);
    const first = render(<NotificationsAdminPage />, aiAdmin);
    expect(await screen.findByText("Moderation overdue")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Moderation overdue/ })).not.toBeInTheDocument();
    first.unmount();

    mockApi([]);
    const second = render(<NotificationsAdminPage />);
    expect(await screen.findByText(/Operations alerts, security alerts/)).toBeInTheDocument();
    second.unmount();

    server.use(http.get(apiUrl("/notifications/"), () => apiError(500, "server.error", "Something broke.")));
    render(<NotificationsAdminPage />);
    expect(await screen.findByRole("button", { name: /try again/i })).toBeInTheDocument();
  });
});

describe("console bell", () => {
  it("shows the unread count and links to the console page", async () => {
    mockApi([row("a", { title: "Ops alert" }), row("b", { title: "Moderation overdue", path: "/moderation" })]);
    render(<ConsoleNotificationBell />);
    const bell = await screen.findByRole("button", { name: "Notifications, 2 unread" });
    fireEvent.click(bell);
    const list = await screen.findByRole("list", { name: "Recent notifications" });
    expect(within(list).getByRole("link", { name: /Moderation overdue/ })).toHaveAttribute("href", "/moderation");
    expect(screen.getByRole("link", { name: "See all notifications" })).toHaveAttribute("href", "/admin/notifications");
  });
});
