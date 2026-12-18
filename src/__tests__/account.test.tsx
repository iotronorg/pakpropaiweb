/**
 * FE-ACC-001 part 1 — profile (SCR-ACC-001), password (SCR-ACC-003) and notification preferences (SCR-ACC-006)
 * against pakpropai@b25ddb2 MeView / SessionSerializer, PasswordChangeView, NotificationPreferencesView.
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { delay, http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ToastProvider } from "@/components/ui/Toast";
import { AccountShell } from "@/features/account";
import { NotificationsPage } from "@/features/account/NotificationsPage";
import { ProfilePage } from "@/features/account/ProfilePage";
import { SecurityPage } from "@/features/account/SecurityPage";
import { formatCnic, maskId, profileChanges, toDraft, type MyProfile, type NotificationPrefs } from "@/features/account/account-api";
import { localeToApply } from "@/lib/session/post-sign-in";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";
import { makeSession } from "@/test/fixtures";

const replace = jest.fn();
const push = jest.fn();
let pathname = "/account";
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace, push, prefetch: jest.fn() }),
  usePathname: () => pathname,
  useSearchParams: () => new URLSearchParams(),
}));
const setLocale = jest.fn();
jest.mock("@/i18n/setLocale", () => ({ setLocale: (l: string) => setLocale(l) }));

setupMswServer();
beforeEach(() => server.use(http.get(apiUrl("/auth/sessions/"), () => HttpResponse.json({ results: [] }))));
afterEach(() => {
  replace.mockReset();
  push.mockReset();
  setLocale.mockReset();
  pathname = "/account";
});

const AE: MyProfile = {
  id: "u-1", phone: "+971500000004", name: "Bilal Agent", email: "", role: "agent", locale: "", time_zone: "",
  effective_time_zone: "Asia/Dubai", cnic: null, ntn: null, is_filer: false,
};
const PK: MyProfile = { ...AE, phone: "+923001234567", cnic: "35202-1234567-1", ntn: "", effective_time_zone: "Asia/Karachi" };
const agent = makeSession({ account: "agent" });

function mockProfile(p: MyProfile) {
  const patches: Array<Record<string, unknown>> = [];
  let current = { ...p };
  server.use(
    http.get(apiUrl("/auth/me/"), () => HttpResponse.json(current)),
    http.patch(apiUrl("/auth/me/"), async ({ request }) => {
      const body = (await request.json()) as Record<string, unknown>;
      patches.push(body);
      current = { ...current, ...body } as MyProfile;
      return HttpResponse.json(current);
    }),
  );
  return patches;
}
const page = (ui: React.ReactElement) => renderWithProviders(<ToastProvider>{ui}</ToastProvider>, { session: agent });

describe("helpers", () => {
  it("formats and masks IDs; sends only changed, trimmed fields", () => {
    expect(formatCnic("3520212345671")).toBe("35202-1234567-1");
    expect(formatCnic("35202-12")).toBe("35202-12");
    expect(maskId("35202-1234567-1")).toBe("•••••-•••••••-1");
    const saved = toDraft(PK);
    expect(profileChanges(saved, { ...saved, name: " Bilal A ", cnic: "x" }, false)).toEqual({ name: "Bilal A" });
    expect(profileChanges(saved, { ...saved, is_filer: true }, true)).toEqual({ is_filer: true });
  });
});

describe("saved language at sign-in", () => {
  it("applies the account's language only when the browser shows another one", () => {
    expect(localeToApply("ar", "en")).toBe("ar");
    expect(localeToApply("ar", null)).toBe("ar");
    expect(localeToApply("ar", "ar")).toBeNull();
    expect(localeToApply("en", null)).toBeNull(); // default already
    expect(localeToApply("", "ur")).toBeNull(); // automatic: keep the browser's
    expect(localeToApply("fr", "en")).toBeNull();
  });
});

describe("profile", () => {
  it("non-Pakistani account: details, language, time zone, no tax section; saves only what changed; accessible", async () => {
    const patches = mockProfile(AE);
    const { container } = page(<ProfilePage />);
    const name = await screen.findByLabelText(/Full name/);
    expect(screen.queryByText("Tax details (Pakistan)")).toBeNull();
    expect(screen.getByText("Times are shown in Gulf Standard Time.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
    expect(await axe(container)).toHaveNoViolations();
    fireEvent.change(name, { target: { value: "Bilal Khan" } });
    fireEvent.change(screen.getByLabelText(/^Email/), { target: { value: "bilal@" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Enter a valid email address.")).toBeInTheDocument();
    expect(patches).toEqual([]);
    fireEvent.change(screen.getByLabelText(/^Email/), { target: { value: "bilal@example.com" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Profile saved")).toBeInTheDocument();
    expect(patches).toEqual([{ name: "Bilal Khan", email: "bilal@example.com" }]);
    expect(setLocale).not.toHaveBeenCalled();
  });

  it("time zone: pick one, re-picking it keeps it, 'follow my organization' clears it", async () => {
    const patches = mockProfile({ ...AE, time_zone: "Asia/Karachi" });
    page(<ProfilePage />);
    await screen.findByLabelText(/Full name/);
    const tz = screen.getByRole("combobox", { name: /Time zone/ });
    fireEvent.click(tz);
    fireEvent.change(await screen.findByPlaceholderText("Search time zones…"), { target: { value: "Karachi" } });
    fireEvent.click(await screen.findByRole("option", { name: /^Asia\/Karachi/ }));
    expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled(); // unchanged, not cleared
    fireEvent.click(tz);
    fireEvent.click(await screen.findByRole("option", { name: "Follow my organization's market" }));
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await screen.findByText("Profile saved");
    expect(patches).toEqual([{ time_zone: "" }]);
  });

  it("a server field error shows on the field", async () => {
    mockProfile(AE);
    // as the backend sends it: DRF validation through attach_envelope (fields in error_info)
    server.use(http.patch(apiUrl("/auth/me/"), () => apiError(400, "validation_error", "Use an IANA time zone, e.g. Asia/Karachi.", { time_zone: ["Use an IANA time zone, e.g. Asia/Karachi."] })));
    page(<ProfilePage />);
    fireEvent.change(await screen.findByLabelText(/Full name/), { target: { value: "B" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Use an IANA time zone, e.g. Asia/Karachi.")).toBeInTheDocument();
  });

  it("a new language is saved, then applied by reloading in it", async () => {
    const patches = mockProfile(AE);
    page(<ProfilePage />);
    await screen.findByLabelText(/Full name/);
    fireEvent.click(screen.getByRole("combobox", { name: /Language/ }));
    fireEvent.click(await screen.findByRole("option", { name: "العربية" }));
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(setLocale).toHaveBeenCalledWith("ar"));
    expect(patches).toEqual([{ locale: "ar" }]);
  });

  it("Pakistani account: CNIC masked until revealed, formatted while typing, checked before saving", async () => {
    const patches = mockProfile(PK);
    page(<ProfilePage />);
    await screen.findByText("Tax details (Pakistan)");
    expect(screen.getByText("•••••-•••••••-1")).toBeInTheDocument();
    expect(screen.queryByDisplayValue("35202-1234567-1")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Show and edit" }));
    const cnic = screen.getByLabelText(/^CNIC/);
    expect(cnic).toHaveValue("35202-1234567-1");
    fireEvent.change(cnic, { target: { value: "4210112" } });
    expect(cnic).toHaveValue("42101-12");
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Use the format 35202-1234567-1.")).toBeInTheDocument();
    fireEvent.change(cnic, { target: { value: "4210112345679" } });
    fireEvent.click(screen.getByRole("switch", { name: "Active tax filer" }));
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await screen.findByText("Profile saved");
    expect(patches).toEqual([{ cnic: "42101-1234567-9", is_filer: true }]);
  });
});

describe("password", () => {
  function mockPassword(answer: (body: Record<string, string>) => Response) {
    const sent: Array<Record<string, string>> = [];
    server.use(
      http.get(apiUrl("/auth/mfa/"), () => HttpResponse.json({ enabled: false, required: false, enforced: false, recovery_codes_remaining: 0 })),
      http.post(apiUrl("/auth/password/change/"), async ({ request }) => {
        const body = (await request.json()) as Record<string, string>;
        sent.push(body);
        return answer(body);
      }),
      http.post(apiUrl("/auth/logout/"), () => apiError(401, "not_authenticated", "x")),
    );
    return sent;
  }
  const fill = (current: string, next: string, confirm = next) => {
    fireEvent.change(screen.getByLabelText("Current password"), { target: { value: current } });
    fireEvent.change(screen.getByLabelText(/^New password/), { target: { value: next } });
    fireEvent.change(screen.getByLabelText("Confirm new password"), { target: { value: confirm } });
    fireEvent.click(screen.getByRole("button", { name: "Change password" }));
  };

  it("checks before sending; shows the backend's answers; success signs out everywhere", async () => {
    const sent = mockPassword((b) =>
      // as the backend sends them: hand-built 400s, envelope added by the middleware without `fields`
      b.current_password === "wrong"
        ? HttpResponse.json({ detail: "Current password is incorrect.", error_info: { status: 400, code: "bad_request", message: "Current password is incorrect." } }, { status: 400 })
        : b.new_password === "password123"
          ? HttpResponse.json({ new_password: ["This password is too common."], error_info: { status: 400, code: "bad_request", message: "This password is too common." } }, { status: 400 })
          : HttpResponse.json({ detail: "Password updated." }),
    );
    const { container } = page(<SecurityPage />);
    expect(screen.getByRole("link", { name: "Forgot password" })).toHaveAttribute("href", "/forgot-password?next=%2Faccount%2Fsecurity");
    expect(await axe(container)).toHaveNoViolations();
    fill("old-pass-1", "1234567890");
    expect(await screen.findByText("Don't use only numbers.")).toBeInTheDocument();
    fill("old-pass-1", "new-pass-22", "new-pass-23");
    expect(await screen.findByText("The passwords don't match.")).toBeInTheDocument();
    expect(sent).toEqual([]);
    fill("wrong", "new-pass-22");
    expect(await screen.findByText("Your current password is incorrect.")).toBeInTheDocument();
    fill("old-pass-1", "password123");
    expect(await screen.findByText("That password is too common. Choose a less obvious one.")).toBeInTheDocument(); // FBG-087, page language
    fill("old-pass-1", "new-pass-22");
    expect(await screen.findByText("Password changed")).toBeInTheDocument();
    expect(sent.at(-1)).toEqual({ current_password: "old-pass-1", new_password: "new-pass-22" });
    fireEvent.click(screen.getByRole("button", { name: "Sign in again" }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith(`/login?next=${encodeURIComponent("/account/security")}`));
  });
});

describe("notification preferences", () => {
  const PREFS: NotificationPrefs = {
    whatsapp_enabled: true, sms_enabled: true, email_enabled: true, push_enabled: true, lead_updates: true, appointment_reminders: true,
    deal_updates: true, report_ready: true, saved_searches: true, marketing: true, updated_at: "2026-12-03T08:00:00Z",
  };

  it("WhatsApp and email only; each switch saves at once; a failure rolls back with a message; accessible", async () => {
    mockProfile(AE); // no email
    const sent: Array<Record<string, boolean>> = [];
    let fail = false;
    let current = { ...PREFS };
    server.use(
      http.get(apiUrl("/auth/me/notification-preferences/"), () => HttpResponse.json(current)),
      http.patch(apiUrl("/auth/me/notification-preferences/"), async ({ request }) => {
        const body = (await request.json()) as Record<string, boolean>;
        sent.push(body);
        if (fail) {
          await delay(100);
          return apiError(500, "server_error", "x");
        }
        current = { ...current, ...body };
        return HttpResponse.json(current);
      }),
    );
    const { container } = page(<NotificationsPage />);
    const whatsapp = await screen.findByRole("switch", { name: "WhatsApp" });
    expect(screen.queryByRole("switch", { name: /SMS|Push/ })).toBeNull();
    expect(await screen.findByText(/Add an email address in your/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    fireEvent.click(screen.getByRole("switch", { name: "News and offers" }));
    await waitFor(() => expect(sent).toEqual([{ marketing: false }]));
    expect(screen.getByRole("switch", { name: "News and offers" })).toHaveAttribute("aria-checked", "false");
    fail = true;
    fireEvent.click(whatsapp);
    await waitFor(() => expect(whatsapp).toHaveAttribute("aria-checked", "false")); // shown before the answer
    expect(await screen.findByText("Couldn't save that change")).toBeInTheDocument();
    await waitFor(() => expect(whatsapp).toHaveAttribute("aria-checked", "true")); // rolled back
  });
});

describe("account navigation", () => {
  it("Profile is current only on /account itself", () => {
    const a = renderWithProviders(<AccountShell>x</AccountShell>, { session: agent });
    const nav = () => screen.getByRole("navigation", { name: "Account" });
    expect(within(nav()).getByRole("link", { name: "Profile" })).toHaveAttribute("aria-current", "page");
    a.unmount();
    pathname = "/account/notifications";
    renderWithProviders(<AccountShell>x</AccountShell>, { session: agent });
    expect(within(nav()).getByRole("link", { name: "Profile" })).not.toHaveAttribute("aria-current");
    expect(within(nav()).getByRole("link", { name: "Notifications" })).toHaveAttribute("aria-current", "page");
  });
});
