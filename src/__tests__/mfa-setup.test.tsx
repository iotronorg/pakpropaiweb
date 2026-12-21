/**
 * FE-AUTH-003 two-step verification setup (SCR-ACC-002 card, SCR-ACC-004, SCR-ACC-005, SCR-AUTH-006) against
 * pakpropai@b25ddb2 apps/users/mfa_views.py: status, enrolment signed in and with the enrolment challenge,
 * recovery codes (shown once, acknowledged), new codes, turning it off, and the account navigation.
 */
import { act, fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ToastProvider } from "@/components/ui/Toast";
import { AccountShell } from "@/features/account";
import { SecurityPage } from "@/features/account/SecurityPage";
import { MfaEnrolRequiredPage } from "@/features/auth/MfaEnrolRequiredPage";
import { MfaSetupPage } from "@/features/auth/MfaSetupPage";
import { MovePhonePage } from "@/features/auth/MovePhonePage";
import { RecoveryCodesPage } from "@/features/auth/RecoveryCodesPage";
import { groupKey, recoveryCodesFile, type MfaStatus } from "@/features/auth/mfa-api";
import { clearMfaChallenge, getMfaChallenge, setMfaChallenge } from "@/lib/session/mfa-challenge";
import { SESSION_QUERY_KEY } from "@/lib/session/use-session";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";
import { makeSession } from "@/test/fixtures";

const replace = jest.fn();
const push = jest.fn();
let pathname = "/account/security";
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace, push, prefetch: jest.fn() }),
  usePathname: () => pathname,
  useSearchParams: () => new URLSearchParams(),
}));

setupMswServer();
beforeEach(() => server.use(http.get(apiUrl("/auth/sessions/"), () => HttpResponse.json({ results: [] }))));
afterEach(() => {
  replace.mockReset();
  push.mockReset();
  clearMfaChallenge();
  pathname = "/account/security";
});

const owner = makeSession({ account: "developer", role: "owner" });
const agent = makeSession({ account: "agent" });
const CODES = ["abcde-fghjk", "mnpqr-stuvw", "xyz23-45678", "aaaaa-bbbbb", "ccccc-ddddd", "eeeee-fffff", "ggggg-hhhhh", "jjjjj-kkkkk", "mmmmm-nnnnn", "ppppp-qqqqq"];
const SETUP = { secret: "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP", otpauth_uri: "otpauth://totp/RealTron:x?secret=JBSW", qr_png: "data:image/png;base64,iVBORw0KGgo=" };
const USER = { id: "u-1", role: "developer", phone: "+971500000001", name: "Omar Owner" };

function mockStatus(s: Partial<MfaStatus>) {
  server.use(http.get(apiUrl("/auth/mfa/"), () => HttpResponse.json({ enabled: false, required: false, enforced: false, recovery_codes_remaining: 0, ...s })));
}

/** Setup + confirm endpoints, recording the bodies. */
function mockEnrol(confirm: (code: string) => Response = () => HttpResponse.json({ recovery_codes: CODES, user: USER })) {
  const sent: Array<[string, Record<string, string>]> = [];
  server.use(
    http.post(apiUrl("/auth/mfa/totp/setup/"), async ({ request }) => {
      sent.push(["setup", (await request.json()) as Record<string, string>]);
      return HttpResponse.json(SETUP);
    }),
    http.post(apiUrl("/auth/mfa/totp/confirm/"), async ({ request }) => {
      const body = (await request.json()) as Record<string, string>;
      sent.push(["confirm", body]);
      return confirm(body.code!);
    }),
  );
  return sent;
}

const inAccount = (ui: React.ReactElement, session: ReturnType<typeof makeSession> | null = owner) =>
  renderWithProviders(<ToastProvider>{ui}</ToastProvider>, { session });

describe("helpers", () => {
  it("groups the key in fours and writes a codes file", () => {
    expect(groupKey("JBSWY3DPEHPK3PXP")).toBe("JBSW Y3DP EHPK 3PXP");
    const file = recoveryCodesFile(["a-b", "c-d"], "+971500000001", new Date("2026-12-03T10:00:00Z"));
    expect(file).toContain("Account: +971500000001\nCreated: 2026-12-03");
    expect(file.trim().endsWith("a-b\nc-d")).toBe(true);
  });
});

describe("security page", () => {
  it("off and required for the role: warns and links to setup; accessible", async () => {
    mockStatus({ required: true });
    const { container } = inAccount(<SecurityPage />);
    expect(await screen.findByText("Your role requires two-step verification")).toBeInTheDocument();
    expect(screen.getByText("Off")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Set up two-step verification" })).toHaveAttribute("href", "/account/security/mfa/setup");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("on: codes left, new codes link; can't be turned off where required; low codes warn", async () => {
    mockStatus({ enabled: true, required: true, recovery_codes_remaining: 2 });
    const a = inAccount(<SecurityPage />);
    expect(await screen.findByText("You have 2 recovery codes left.")).toBeInTheDocument();
    expect(screen.getByText("Recovery codes running low")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "New recovery codes" })).toHaveAttribute("href", "/account/security/mfa/recovery-codes");
    expect(screen.queryByRole("button", { name: "Turn off" })).toBeNull();
    expect(screen.getByText(/can't be turned off/)).toBeInTheDocument();
    a.unmount();
    mockStatus({ enabled: true, recovery_codes_remaining: 10 });
    inAccount(<SecurityPage />, agent);
    expect(await screen.findByText("You have 10 recovery codes left.")).toBeInTheDocument();
    expect(screen.queryByText("Recovery codes running low")).toBeNull();
    expect(screen.getByRole("button", { name: "Turn off" })).toBeInTheDocument();
  });

  it("turn off: asks for a code, a wrong one stays in the dialog, then signed out everywhere", async () => {
    mockStatus({ enabled: true, recovery_codes_remaining: 10 });
    const sent: string[] = [];
    server.use(
      http.post(apiUrl("/auth/mfa/totp/disable/"), async ({ request }) => {
        const { code } = (await request.json()) as { code: string };
        sent.push(code);
        return code === "111111" ? new HttpResponse(null, { status: 204 }) : HttpResponse.json({ detail: "Invalid or already used code." }, { status: 400 });
      }),
      http.post(apiUrl("/auth/logout/"), () => apiError(401, "not_authenticated", "x")),
    );
    inAccount(<SecurityPage />, agent);
    fireEvent.click(await screen.findByRole("button", { name: "Turn off" }));
    const dialog = await screen.findByRole("dialog", { name: "Turn off two-step verification?" });
    fireEvent.click(within(dialog).getByRole("button", { name: "Turn off" }));
    expect(await within(dialog).findByText("Enter a code to confirm.")).toBeInTheDocument();
    const input = within(dialog).getByLabelText("Authenticator or recovery code");
    fireEvent.change(input, { target: { value: "000000" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Turn off" }));
    expect(await within(dialog).findByText(/wrong or was already used/)).toBeInTheDocument();
    fireEvent.change(input, { target: { value: "111111" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Turn off" }));
    expect(await screen.findByText("Two-step verification is off")).toBeInTheDocument();
    expect(sent).toEqual(["000000", "111111"]);
    fireEvent.click(screen.getByRole("button", { name: "Sign in again" }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith(`/login?next=${encodeURIComponent("/account/security")}`));
  });
});

describe("set up, signed in", () => {
  it("start on click → QR + key → first code → codes once, acknowledged → back to security", async () => {
    mockStatus({});
    const sent = mockEnrol();
    const { container } = inAccount(<MfaSetupPage />, agent);
    expect(sent).toEqual([]); // nothing created until Start
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    const qr = await screen.findByRole("img", { name: "QR code to add RealTron to your authenticator app" });
    expect(qr).toHaveAttribute("src", SETUP.qr_png);
    expect(screen.getByLabelText("Setup key")).toHaveTextContent("JBSW Y3DP EHPK 3PXP JBSW Y3DP EHPK 3PXP");
    expect(await axe(container)).toHaveNoViolations();
    fireEvent.change(screen.getByLabelText("6-digit code from the app"), { target: { value: "123 456" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    const list = await screen.findByRole("list", { name: "Recovery codes" });
    expect(within(list).getAllByRole("listitem")).toHaveLength(10);
    expect(sent).toEqual([["setup", {}], ["confirm", { code: "123456" }]]);
    const done = screen.getByRole("button", { name: "Done" });
    expect(done).toBeDisabled();
    fireEvent.click(screen.getByRole("checkbox", { name: "I've saved my recovery codes" }));
    fireEvent.click(done);
    await waitFor(() => expect(push).toHaveBeenCalledWith("/account/security"));
    expect(await screen.findByText("Two-step verification is on")).toBeInTheDocument();
  });

  it("the recovery codes stay on screen when the session is read again and says two-step is on (UX-J12)", async () => {
    mockEnrol();
    const { queryClient } = inAccount(<MfaSetupPage />, agent);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    fireEvent.change(await screen.findByLabelText("6-digit code from the app"), { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    await screen.findByRole("list", { name: "Recovery codes" });
    act(() => void queryClient.setQueryData(SESSION_QUERY_KEY, { ...agent, mfaEnabled: true }));
    expect(screen.getByRole("list", { name: "Recovery codes" })).toBeInTheDocument();
    // Leaving before they're saved is questioned by the browser; not after.
    const leave = () => !window.dispatchEvent(new Event("beforeunload", { cancelable: true }));
    expect(leave()).toBe(true);
    fireEvent.click(screen.getByRole("checkbox", { name: "I've saved my recovery codes" }));
    expect(leave()).toBe(false);
  });

  it("a wrong first code explains the clock; a lock says wait", async () => {
    let n = 0;
    mockEnrol(() => (++n === 1 ? HttpResponse.json({ detail: "Invalid code." }, { status: 400 }) : HttpResponse.json({ detail: "Too many" }, { status: 429 })));
    inAccount(<MfaSetupPage />, agent);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    const input = await screen.findByLabelText("6-digit code from the app");
    fireEvent.change(input, { target: { value: "000000" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    expect(await screen.findByText(/time on your phone is set automatically/)).toBeInTheDocument();
    fireEvent.change(input, { target: { value: "000000" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    expect(await screen.findByText("Wait 15 minutes, then try again.")).toBeInTheDocument();
  });

  it("already on: says so instead of starting", () => {
    inAccount(<MfaSetupPage />, { ...agent, mfaEnabled: true });
    expect(screen.getByText("Already on")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Start" })).toBeNull();
  });
});

describe("new recovery codes", () => {
  it("needs an authenticator code; a recovery code is refused; then shows the new set", async () => {
    const sent: string[] = [];
    server.use(
      http.post(apiUrl("/auth/mfa/recovery-codes/"), async ({ request }) => {
        const { code } = (await request.json()) as { code: string };
        sent.push(code);
        return code === "222222" ? HttpResponse.json({ recovery_codes: CODES }) : HttpResponse.json({ detail: "Invalid or already used code." }, { status: 400 });
      }),
    );
    inAccount(<RecoveryCodesPage />, { ...agent, mfaEnabled: true });
    expect(screen.getByText("Your current codes will stop working")).toBeInTheDocument();
    const input = screen.getByLabelText("6-digit code from the app");
    fireEvent.change(input, { target: { value: "000000" } });
    fireEvent.click(screen.getByRole("button", { name: "Create new codes" }));
    expect(await screen.findByText(/Recovery codes can't be used here/)).toBeInTheDocument();
    fireEvent.change(input, { target: { value: "222222" } });
    fireEvent.click(screen.getByRole("button", { name: "Create new codes" }));
    expect(await screen.findByRole("list", { name: "Recovery codes" })).toBeInTheDocument();
    expect(sent).toEqual(["000000", "222222"]);
  });

  it("MFA off: points to setup first", () => {
    inAccount(<RecoveryCodesPage />, agent);
    expect(screen.getByText("Recovery codes come with two-step verification. Set it up first.")).toBeInTheDocument();
  });
});

describe("move to a new phone (UX-J12)", () => {
  const on = { ...agent, mfaEnabled: true };
  function mockMove(confirm: (code: string) => Response = () => HttpResponse.json({ recovery_codes: CODES, user: USER })) {
    const sent: Array<[string, string]> = [];
    server.use(
      http.post(apiUrl("/auth/mfa/totp/replace/"), async ({ request }) => {
        const { code } = (await request.json()) as { code: string };
        sent.push(["start", code]);
        return code === "000000"
          ? HttpResponse.json({ detail: "Invalid or already used code.", attempts_remaining: 4 }, { status: 400 })
          : HttpResponse.json({ ...SETUP, method: "recovery", recovery_codes_remaining: 8 });
      }),
      http.post(apiUrl("/auth/mfa/totp/replace/confirm/"), async ({ request }) => {
        const { code } = (await request.json()) as { code: string };
        sent.push(["confirm", code]);
        return confirm(code);
      }),
    );
    return sent;
  }
  const label = "Authenticator or recovery code";

  it("a recovery code starting with digits → scan → first code → new codes → Security; accessible", async () => {
    const sent = mockMove();
    const { container } = inAccount(<MovePhonePage />, on);
    expect(await axe(container)).toHaveNoViolations();
    fireEvent.change(screen.getByLabelText(label), { target: { value: "000000" } });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByText(/a recovery code you haven't used/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(label), { target: { value: "23abc-fghjk" } });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    expect(await screen.findByRole("link", { name: "Open my authenticator app", hidden: true })).toHaveAttribute("href", SETUP.otpauth_uri);
    fireEvent.change(screen.getByLabelText("6-digit code from the app"), { target: { value: "123 456" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    expect(await screen.findByRole("list", { name: "Recovery codes" })).toBeInTheDocument();
    expect(sent).toEqual([["start", "000000"], ["start", "23abc-fghjk"], ["confirm", "123456"]]);
    fireEvent.click(screen.getByRole("checkbox", { name: "I've saved my recovery codes" }));
    fireEvent.click(screen.getByRole("button", { name: "Done" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/account/security"));
  });

  it("too late (409): says the old phone still works and starts again", async () => {
    mockMove(() => HttpResponse.json({ detail: "This took too long. Start again." }, { status: 409 }));
    inAccount(<MovePhonePage />, on);
    fireEvent.change(screen.getByLabelText(label), { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    fireEvent.change(await screen.findByLabelText("6-digit code from the app"), { target: { value: "654321" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    expect(await screen.findByText(/your old phone still works/)).toBeInTheDocument();
    expect(screen.getByLabelText(label)).toBeInTheDocument();
  });

  it("two-step off: points to set-up", () => {
    inAccount(<MovePhonePage />, agent);
    expect(screen.getByRole("link", { name: "Set up two-step verification" })).toHaveAttribute("href", "/account/security/mfa/setup");
  });
});

describe("enrolment required at sign-in", () => {
  it("without the challenge (reload): sign in again", () => {
    setMfaChallenge({ token: "verify-only", purpose: "verify", methods: ["totp"], next: null });
    renderWithProviders(<MfaEnrolRequiredPage />);
    expect(screen.getByRole("link", { name: "Back to sign in" })).toHaveAttribute("href", "/login");
    expect(getMfaChallenge()).not.toBeNull(); // a verify challenge isn't used or cleared here
  });

  it("clears a stale session, enrols with the challenge, shows codes, then signs in and routes", async () => {
    let loggedOut = 0;
    server.use(
      http.post(apiUrl("/auth/logout/"), () => ((loggedOut++), apiError(401, "not_authenticated", "x"))),
      http.get(apiUrl("/auth/me/"), () => apiError(401, "not_authenticated", "x")),
    );
    const sent = mockEnrol();
    setMfaChallenge({ token: "enrol-1", purpose: "enroll", methods: [], next: null });
    const { container } = renderWithProviders(<MfaEnrolRequiredPage />);
    await waitFor(() => expect(loggedOut).toBe(1));
    expect(screen.getByText(/needs two-step verification before you can sign in/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    fireEvent.change(await screen.findByLabelText("6-digit code from the app"), { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Confirm" }));
    await screen.findByRole("list", { name: "Recovery codes" });
    expect(sent).toEqual([["setup", { mfa_token: "enrol-1" }], ["confirm", { code: "123456", mfa_token: "enrol-1" }]]);
    fireEvent.click(screen.getByRole("checkbox", { name: "I've saved my recovery codes" }));
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/organization"));
    expect(getMfaChallenge()).toBeNull();
  });

  it("an expired challenge (401) asks to sign in again", async () => {
    server.use(
      http.post(apiUrl("/auth/logout/"), () => apiError(401, "not_authenticated", "x")),
      http.post(apiUrl("/auth/mfa/totp/setup/"), () => HttpResponse.json({ detail: "MFA session expired. Log in again." }, { status: 401 })),
    );
    setMfaChallenge({ token: "enrol-1", purpose: "enroll", methods: [], next: null });
    renderWithProviders(<MfaEnrolRequiredPage />);
    fireEvent.click(screen.getByRole("button", { name: "Start" }));
    expect(await screen.findByRole("link", { name: "Back to sign in" })).toBeInTheDocument();
    expect(getMfaChallenge()).toBeNull();
  });
});

describe("account navigation", () => {
  it("Security and Invitations, the current one marked", () => {
    pathname = "/account/security/mfa/setup";
    renderWithProviders(<AccountShell>content</AccountShell>, { session: owner });
    const nav = screen.getByRole("navigation", { name: "Account" });
    expect(within(nav).getByRole("link", { name: "Security" })).toHaveAttribute("aria-current", "page");
    expect(within(nav).getByRole("link", { name: "Invitations" })).not.toHaveAttribute("aria-current");
  });
});
