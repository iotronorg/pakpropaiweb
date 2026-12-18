/** FE-AUTH-005: sign in, forgot password, organization and agent registration. */
import { keepPhoneForReset } from "@/features/auth/sign-in-draft";
import { signInIdentifier } from "@/features/auth/sign-in-identifier";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { axe } from "jest-axe";
import { http, HttpResponse } from "msw";
import { AgentRegisterPage, splitList } from "@/features/auth/AgentRegisterPage";
import { ForgotPasswordPage } from "@/features/auth/ForgotPasswordPage";
import { LoginPage } from "@/features/auth/LoginPage";
import { OrgRegisterPage } from "@/features/auth/OrgRegisterPage";
import { cleanCode, passwordIssue, passwordStrength, RESEND_SECONDS, ResendButton } from "@/features/auth/parts";
import { ApiError } from "@/lib/api/errors";
import { clearMfaChallenge, getMfaChallenge } from "@/lib/session/mfa-challenge";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";
import ur from "@/messages/ur.json";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";

const replace = jest.fn();
const push = jest.fn();
let search = "";
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace, push, prefetch: jest.fn() }),
  usePathname: () => "/login",
  useSearchParams: () => new URLSearchParams(search),
}));

setupMswServer();
afterEach(() => {
  replace.mockReset();
  push.mockReset();
  search = "";
  clearMfaChallenge();
});

const ME = { id: "u-1", role: "agent", phone: "+923001234567", name: "Bilal", memberships: [] };
const PHONE = "+923001234567";
const signedIn = () =>
  server.use(
    http.get(apiUrl("/auth/me/"), () => HttpResponse.json(ME)),
    http.get(apiUrl("/agents/me/"), () => apiError(404, "not_found", "x")),
  );
const type = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const click = (name: RegExp | string) => fireEvent.click(screen.getByRole("button", { name }));
const codeTab = () => fireEvent.mouseDown(screen.getByRole("tab", { name: "WhatsApp code" }), { button: 0 });

describe("rules", () => {
  it("passwords, codes and lists", () => {
    expect(passwordIssue("abc")).toBe("short");
    expect(passwordIssue("12345678")).toBe("numeric");
    expect(passwordIssue("abcd1234")).toBeNull();
    expect([passwordStrength("abcdefgh"), passwordStrength("abcd1234"), passwordStrength("Abcd1234!")]).toEqual([1, 2, 3]);
    expect(cleanCode("١٢٣ ۴۵۶۷")).toBe("123456");
    expect(splitList("Dubai, Sharjah، Ajman,")).toEqual(["Dubai", "Sharjah", "Ajman"]);
  });
  it("every language has the same messages", () => {
    const keys = (o: object, p = ""): string[] => Object.entries(o).flatMap(([k, v]) => (typeof v === "string" ? [p + k] : keys(v, `${p}${k}.`)));
    expect(keys(ur.auth)).toEqual(keys(en.auth));
    expect(keys(ar.auth)).toEqual(keys(en.auth));
  });
});

describe("sign in", () => {
  async function password(answer: () => Response) {
    server.use(http.post(apiUrl("/auth/login/"), answer));
    renderWithProviders(<LoginPage />);
    type(/Email or phone/, " a@b.co ");
    type2(screen.getByLabelText(/^Password/, { selector: "input" }), "Secret!123");
    click("Sign in");
  }
  it("sends trimmed details and opens the next link", async () => {
    search = "next=/w/x/leads";
    signedIn();
    let body: unknown;
    server.use(http.post(apiUrl("/auth/login/"), async ({ request }) => ((body = await request.json()), HttpResponse.json(ME))));
    const { container } = renderWithProviders(<LoginPage />);
    expect(await axe(container)).toHaveNoViolations();
    type(/Email or phone/, " a@b.co ");
    type2(screen.getByLabelText(/^Password/, { selector: "input" }), "Secret!123");
    click("Sign in");
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/w/x/leads"));
    expect(body).toEqual({ identifier: "a@b.co", password: "Secret!123" });
  });
  it.each([
    [401, /Wrong email, phone or password/],
    [403, /waiting for approval/],
    [400, /no password yet/],
    [500, /Something went wrong/],
  ])("explains a %s", async (status, text) => {
    await password(() => apiError(status, "x", "x"));
    expect(await screen.findByText(text)).toBeInTheDocument();
  });
  it("says how long to wait when throttled", async () => {
    await password(() => HttpResponse.json({ detail: "x" }, { status: 429, headers: { "Retry-After": "600" } }));
    expect(await screen.findByText(/Try again in 10 minutes/)).toBeInTheDocument();
  });
  it("reads the wait from the body when the header can't be read (FBG-088), seconds under a minute", async () => {
    await password(() => HttpResponse.json({ detail: "x", retry_after: 42 }, { status: 429 }));
    expect(await screen.findByText(/Try again in 42 seconds/)).toBeInTheDocument();
  });
  it("asks for both fields without calling the API", () => {
    renderWithProviders(<LoginPage />);
    click("Sign in");
    expect(screen.getByText(/Enter your email or phone and your password/)).toBeInTheDocument();
  });
  it("a phone typed without its plus, or a local number, is handled (UX-J12)", async () => {
    expect(signInIdentifier(" 92 300-1234567 ")).toBe("+923001234567");
    expect(signInIdentifier("0092 300 1234567")).toBe("+923001234567");
    expect(signInIdentifier("+92 (300) 1234567")).toBe("+923001234567");
    expect(signInIdentifier("0300 1234567")).toBe("03001234567");
    expect(signInIdentifier(" 1a@b.co ")).toBe("1a@b.co");
    server.use(http.post(apiUrl("/auth/login/"), () => apiError(401, "x", "x")));
    renderWithProviders(<LoginPage />);
    type(/Email or phone/, "0300 1234567");
    type2(screen.getByLabelText(/^Password/, { selector: "input" }), "Secret!123");
    click("Sign in");
    expect(await screen.findByText(/start with \+ and your country code/)).toBeInTheDocument();
  });
  it("no password yet: go to the WhatsApp code with the number filled in, or set one (UX-J12)", async () => {
    search = "next=/w/x";
    server.use(http.post(apiUrl("/auth/login/"), () => apiError(400, "x", "x")));
    renderWithProviders(<LoginPage />);
    type(/Email or phone/, "+92 300 1234567");
    type2(screen.getByLabelText(/^Password/, { selector: "input" }), "Secret!123");
    click("Sign in");
    expect(await screen.findByRole("link", { name: "Set a password" })).toHaveAttribute("href", "/forgot-password?next=%2Fw%2Fx");
    click("Use a WhatsApp code");
    expect(await screen.findByLabelText(/WhatsApp number/)).toHaveValue("300 1234567");
  });
  it("two-step verification and forced set-up keep the next link", async () => {
    search = "next=/w/x";
    await password(() => HttpResponse.json({ mfa_enrollment_required: true, mfa_token: "e1" }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/login/mfa/setup"));
    expect(getMfaChallenge(Date.now(), "enroll")).toMatchObject({ token: "e1", next: "/w/x" });
  });
  it("WhatsApp code: bad number, send, wrong code, then in", async () => {
    signedIn();
    let tries = 0;
    const sent: unknown[] = [];
    server.use(
      http.post(apiUrl("/auth/otp/send/"), async ({ request }) => (sent.push(await request.json()), HttpResponse.json({}))),
      http.post(apiUrl("/auth/otp/verify/"), () => (tries++ ? HttpResponse.json({ user: ME }) : apiError(400, "auth.otp_invalid", "x"))),
    );
    renderWithProviders(<LoginPage />);
    codeTab();
    type(/WhatsApp number/, "12");
    click("Send code");
    expect(await screen.findByText("Enter a valid phone number.")).toBeInTheDocument();
    type(/WhatsApp number/, PHONE);
    click("Send code");
    type2(await screen.findByLabelText(/6-digit code/), "111111");
    expect(sent).toEqual([{ phone: PHONE, purpose: "otp_login" }]);
    click("Sign in");
    expect(await screen.findByText(/wrong or has expired/)).toBeInTheDocument();
    type(/6-digit code/, "222222");
    click("Sign in");
    // This fixture agent has no organization: the page that explains it (no solo mode, UX-AUD-004).
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/403"));
  });
});
const type2 = (el: HTMLElement, value: string) => fireEvent.change(el, { target: { value } });

it("a new code can be asked for after a minute", async () => {
  jest.useFakeTimers();
  try {
    const onResend = jest.fn().mockResolvedValue(undefined);
    renderWithProviders(<ResendButton onResend={onResend} onError={jest.fn()} />);
    expect(screen.getByRole("button")).toBeDisabled();
    act(() => void jest.advanceTimersByTime(RESEND_SECONDS * 1000));
    expect(screen.getByRole("button", { name: "Send a new code" })).toBeEnabled();
    await act(async () => void click("Send a new code"));
    expect(onResend).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button")).toBeDisabled();
  } finally {
    jest.useRealTimers();
  }
});

it("after a 429 the new-code button waits the server's time (FBG-088)", async () => {
  jest.useFakeTimers();
  try {
    const onError = jest.fn();
    const onResend = jest.fn().mockRejectedValue(new ApiError({ status: 429, code: "throttled", message: "x", retryAfterSeconds: 300 }));
    renderWithProviders(<ResendButton onResend={onResend} onError={onError} />);
    act(() => void jest.advanceTimersByTime(RESEND_SECONDS * 1000));
    await act(async () => void click("Send a new code"));
    expect(onError).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "New code in 5 min" })).toBeDisabled();
    act(() => void jest.advanceTimersByTime(250 * 1000));
    expect(screen.getByRole("button", { name: "New code in 50 s" })).toBeDisabled();
  } finally {
    jest.useRealTimers();
  }
});

describe("forgot password", () => {
  async function toConfirm() {
    server.use(http.post(apiUrl("/auth/password/reset/request/"), () => HttpResponse.json({ detail: "ok" })));
    const view = renderWithProviders(<ForgotPasswordPage />);
    type(/WhatsApp number/, PHONE);
    click("Send code");
    await screen.findByLabelText(/6-digit code/);
    return view;
  }
  it("checks the form, never confirms the number has an account", async () => {
    const { container } = await toConfirm();
    expect(screen.getByText(/If .*has an account/)).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
    type(/^New password/, "123");
    type(/^Confirm password/, "456");
    click(/Save password/);
    for (const m of ["Enter all 6 digits.", "Use at least 8 characters.", "The passwords don't match."]) expect(screen.getByText(m)).toBeInTheDocument();
  });
  it("keeps the number typed at sign-in and where the person was going (UX-J12)", async () => {
    search = "next=/account/invites";
    keepPhoneForReset("+923001234567");
    server.use(
      http.post(apiUrl("/auth/password/reset/request/"), () => HttpResponse.json({})),
      http.post(apiUrl("/auth/password/reset/confirm/"), () => HttpResponse.json({ mfa_required: true, mfa_token: "m1", methods: ["totp"] })),
    );
    renderWithProviders(<ForgotPasswordPage />);
    expect(screen.getByRole("link", { name: "Back to sign in" })).toHaveAttribute("href", "/login?next=%2Faccount%2Finvites");
    expect(screen.getByLabelText(/WhatsApp number/)).toHaveValue("300 1234567");
    click("Send code");
    type2(await screen.findByLabelText(/6-digit code/), "123456");
    type(/^New password/, "Fresh!Pass2027");
    type(/^Confirm password/, "Fresh!Pass2027");
    click(/Save password/);
    await waitFor(() => expect(push).toHaveBeenCalledWith("/login/mfa"));
    expect(getMfaChallenge()).toMatchObject({ next: "/account/invites", passwordSaved: true });
  });
  it("an account that isn't active is told so, not that the code is wrong (UX-J12)", async () => {
    server.use(http.post(apiUrl("/auth/password/reset/confirm/"), () => apiError(403, "auth.account_deactivated", "x")));
    await toConfirm();
    type(/6-digit code/, "123456");
    type(/^New password/, "Fresh!Pass2027");
    type(/^Confirm password/, "Fresh!Pass2027");
    click(/Save password/);
    expect(await screen.findByText(/isn't active/)).toBeInTheDocument();
    expect(screen.queryByText(/wrong or has expired/)).toBeNull();
  });
  it("shows the server's password rule on the password (plain serializer errors)", async () => {
    server.use(http.post(apiUrl("/auth/password/reset/confirm/"), () => HttpResponse.json({ new_password: ["This password is too common."] }, { status: 400 })));
    await toConfirm();
    type(/6-digit code/, "123456");
    type(/^New password/, "password1");
    type(/^Confirm password/, "password1");
    click(/Save password/);
    // Django's reason in the page language (FBG-087).
    expect(await screen.findByText("That password is too common. Choose a less obvious one.")).toBeInTheDocument();
    expect(screen.getByLabelText(/6-digit code/)).toHaveValue("123456");
  });
});

describe("organization registration", () => {
  const markets = () => server.use(http.get(apiUrl("/markets/"), () => HttpResponse.json({ count: 1, results: [{ code: "PK" }, { code: "AE" }] })));
  async function fill(country = "Pakistan") {
    type(/Organization name/, " Apex ");
    fireEvent.click(screen.getByRole("combobox", { name: /Country(?! code)/ }));
    fireEvent.click(await screen.findByRole("option", { name: country }));
    type(/full name/, "Alice");
    type(/Work email/, "a@apex.co");
    type(/WhatsApp number/, PHONE);
    type(/^Create a password/, "Fresh!Pass2027");
    type(/^Confirm password/, "Fresh!Pass2027");
  }
  it("registers, verifies and signs in with credentials; MFA set-up continues", async () => {
    markets();
    let body: unknown;
    let credentials: string | undefined;
    server.use(
      http.post(apiUrl("/organizations/register/"), async ({ request }) => ((body = await request.json()), HttpResponse.json({ otp_required: true, phone: PHONE }, { status: 201 }))),
      http.post(apiUrl("/organizations/register/verify-otp/"), ({ request }) => {
        credentials = request.credentials;
        return HttpResponse.json({ mfa_enrollment_required: true, mfa_token: "e2" });
      }),
    );
    const { container } = renderWithProviders(<OrgRegisterPage />);
    expect(await axe(container)).toHaveNoViolations();
    await fill();
    click("Create workspace");
    type2(await screen.findByLabelText(/6-digit code/), "123456");
    expect(body).toEqual({ org_name: "Apex", org_type: "agency", country: "PK", admin_name: "Alice", email: "a@apex.co", phone: PHONE, password: "Fresh!Pass2027" });
    // A new code comes from auth/otp/send/ (FBG-086) after the minute; signing in stays offered.
    expect(screen.getByRole("button", { name: /New code in/ })).toBeDisabled();
    expect(screen.getByRole("link", { name: "sign in" })).toHaveAttribute("href", "/login");
    click("Verify and continue");
    await waitFor(() => expect(push).toHaveBeenCalledWith("/login/mfa/setup"));
    expect(credentials).toBe("include");
  });
  it("sends a new sign-up code with the org_registration purpose (FBG-086)", async () => {
    markets();
    const sent: unknown[] = [];
    server.use(
      http.post(apiUrl("/organizations/register/"), () => HttpResponse.json({ otp_required: true, phone: PHONE }, { status: 201 })),
      http.post(apiUrl("/auth/otp/send/"), async ({ request }) => (sent.push(await request.json()), HttpResponse.json({ message: "ok", phone: PHONE }))),
    );
    jest.useFakeTimers({ advanceTimers: true });
    try {
      renderWithProviders(<OrgRegisterPage />);
      await fill();
      click("Create workspace");
      await screen.findByLabelText(/6-digit code/);
      act(() => void jest.advanceTimersByTime(RESEND_SECONDS * 1000));
      await act(async () => void click("Send a new code"));
      await waitFor(() => expect(sent).toEqual([{ phone: PHONE, purpose: "org_registration" }]));
      expect(await screen.findByText(/New code requested/)).toBeInTheDocument();
    } finally {
      jest.useRealTimers();
    }
  });
  it("shows the backend's password reasons in the page language (FBG-087)", async () => {
    markets();
    server.use(
      http.post(apiUrl("/organizations/register/"), () =>
        apiError(400, "validation_error", "x", { password: ["The password is too similar to the email address.", "This password is too common.", "Something new."] }),
      ),
    );
    renderWithProviders(<OrgRegisterPage />);
    await fill();
    click("Create workspace");
    expect(
      await screen.findByText("That password is too close to your name, email or phone. That password is too common. Choose a less obvious one. Something new."),
    ).toBeInTheDocument();
  });
  it("marks empty fields, warns about countries without settings, shows server field errors", async () => {
    markets();
    server.use(http.post(apiUrl("/organizations/register/"), () => apiError(400, "validation_error", "x", { phone: ["An account with this phone already exists."] })));
    renderWithProviders(<OrgRegisterPage />);
    click("Create workspace");
    expect(screen.getAllByText("Fill this in.")).toHaveLength(3);
    await fill("Saudi Arabia");
    expect(screen.getByText(/don't have local settings/)).toBeInTheDocument();
    click("Create workspace");
    expect(await screen.findByText(/phone already exists/)).toBeInTheDocument();
  });
});

describe("agent registration", () => {
  function account() {
    type(/full name/, "Bilal");
    type(/WhatsApp number/, PHONE);
    type(/^Create a password/, "Fresh!Pass2027");
    type(/^Confirm password/, "Fresh!Pass2027");
    click("Continue");
  }
  it("account → profile → code → application sent (no sign-in)", async () => {
    let body: Record<string, unknown> = {};
    server.use(
      http.post(apiUrl("/agents/register/"), async ({ request }) => ((body = (await request.json()) as Record<string, unknown>), HttpResponse.json({ otp_required: true, phone: PHONE }, { status: 201 }))),
      http.post(apiUrl("/auth/registration/verify-otp/"), () => HttpResponse.json({ detail: "ok" })),
    );
    const { container } = renderWithProviders(<AgentRegisterPage />);
    account();
    expect(await axe(container)).toHaveNoViolations();
    type(/Years of experience/, "x");
    click("Send application");
    expect(screen.getByText(/whole number/)).toBeInTheDocument();
    type(/Years of experience/, "5");
    type(/Other cities/, "Lahore, Karachi");
    fireEvent.click(screen.getByRole("checkbox", { name: "Luxury" }));
    click("Send application");
    type2(await screen.findByLabelText(/6-digit code/), "123456");
    expect(body).toMatchObject({ name: "Bilal", phone: PHONE, years_experience: 5, cities: ["Lahore", "Karachi"], specializations: ["luxury"], agent_type: "individual" });
    expect(body).not.toHaveProperty("confirm");
    click("Verify number");
    expect(await screen.findByRole("heading", { name: "Application sent" })).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });
  it("a reload keeps waiting for the code (KI-FE-100); another number starts again", async () => {
    let verified: unknown;
    sessionStorage.setItem("realtron_agent_code_phone", PHONE);
    server.use(http.post(apiUrl("/auth/registration/verify-otp/"), async ({ request }) => ((verified = await request.json()), HttpResponse.json({ detail: "ok" }))));
    const first = renderWithProviders(<AgentRegisterPage />);
    click("Use another number");
    expect(await screen.findByLabelText(/full name/)).toBeInTheDocument();
    expect(sessionStorage.getItem("realtron_agent_code_phone")).toBeNull();
    first.unmount();

    sessionStorage.setItem("realtron_agent_code_phone", PHONE);
    renderWithProviders(<AgentRegisterPage />);
    expect(screen.getByText(PHONE)).toBeInTheDocument();
    type2(await screen.findByLabelText(/6-digit code/), "123456");
    click("Verify number");
    expect(await screen.findByRole("heading", { name: "Application sent" })).toBeInTheDocument();
    expect(verified).toEqual({ phone: PHONE, code: "123456" });
    expect(sessionStorage.getItem("realtron_agent_code_phone")).toBeNull();
  });
  it("a server error on the account step goes back to it, keeping what was typed", async () => {
    server.use(http.post(apiUrl("/agents/register/"), () => apiError(400, "validation_error", "x", { phone: ["An account with this phone number already exists."] })));
    renderWithProviders(<AgentRegisterPage />);
    account();
    click("Send application");
    expect(await screen.findByText(/already exists/)).toBeInTheDocument();
    expect(screen.getByLabelText(/full name/)).toHaveValue("Bilal");
  });
});
