/**
 * FE-AUTH-002 two-step sign-in (SCR-AUTH-002) against pakpropai@b25ddb2 apps/users/mfa.py login_response +
 * mfa_views.MfaVerifyView: the challenge handed from /login in memory, TOTP and recovery codes, wrong-code,
 * expired-challenge and lockout answers, and the shared post-sign-in routing.
 */
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { MfaPage } from "@/features/auth/MfaPage";
import { cleanAnyCode, cleanCode } from "@/features/auth/parts";
import LoginPage from "@/app/login/page";
import { parseLoginResponse } from "@/lib/session/login-response";
import { MFA_CHALLENGE_TTL_MS, clearMfaChallenge, getMfaChallenge, setMfaChallenge } from "@/lib/session/mfa-challenge";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";

const replace = jest.fn();
const push = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace, push, prefetch: jest.fn() }),
  usePathname: () => "/login/mfa",
  useSearchParams: () => new URLSearchParams(),
}));

// The legacy sign-in page animates with framer-motion, whose reduced-motion listener jsdom rejects.
jest.mock("framer-motion", () => {
  const React = jest.requireActual<typeof import("react")>("react");
  const strip = ({ initial, animate, exit, transition, variants, whileHover, whileTap, layout, ...rest }: Record<string, unknown>) => (
    void [initial, animate, exit, transition, variants, whileHover, whileTap, layout], rest
  );
  const motion = new Proxy(
    {},
    {
      get: (_t, tag: string) => {
        const C = React.forwardRef((p: Record<string, unknown>, ref) => React.createElement(tag, { ...strip(p), ref }));
        C.displayName = `motion.${tag}`;
        return C;
      },
    },
  );
  return { motion, AnimatePresence: ({ children }: { children: React.ReactNode }) => children, useReducedMotion: () => true };
});

setupMswServer();
afterEach(() => {
  replace.mockReset();
  push.mockReset();
  clearMfaChallenge();
});

const USER = { id: "u-1", role: "developer", phone: "+971500000001", name: "Omar Owner" };

/** Verify endpoint + a signed-out session lookup (so routing falls back to the legacy home). */
function mockVerify(answer: (code: string) => Response) {
  const sent: Array<Record<string, string>> = [];
  server.use(
    http.post(apiUrl("/auth/mfa/verify/"), async ({ request }) => {
      const body = (await request.json()) as Record<string, string>;
      sent.push(body);
      return answer(body.code!);
    }),
    http.get(apiUrl("/auth/me/"), () => apiError(401, "not_authenticated", "x")),
  );
  return sent;
}
const ok = (method: "totp" | "recovery" = "totp", left = 10, user: object = USER) =>
  HttpResponse.json({ user, method, recovery_codes_remaining: left });

const challenge = (next: string | null = null, methods: Array<"totp" | "recovery_code"> = ["totp", "recovery_code"]) =>
  setMfaChallenge({ token: "challenge-1", purpose: "verify", methods, next });

describe("challenge handling", () => {
  it("login responses carry the token and methods; a missing token is unexpected", () => {
    expect(parseLoginResponse({ mfa_required: true, mfa_token: "t", methods: ["totp", "recovery_code", "sms"] })).toEqual({
      kind: "mfa_required", token: "t", methods: ["totp", "recovery_code"],
    });
    expect(parseLoginResponse({ mfa_required: true, mfa_token: "t" })).toEqual({ kind: "mfa_required", token: "t", methods: ["totp", "recovery_code"] });
    expect(parseLoginResponse({ mfa_required: true })).toEqual({ kind: "unexpected" });
  });

  it("the in-memory challenge expires with the backend's 5 minutes", () => {
    setMfaChallenge({ token: "t", purpose: "verify", methods: ["totp"], next: null }, 1_000);
    expect(getMfaChallenge(1_000 + MFA_CHALLENGE_TTL_MS - 1)?.token).toBe("t");
    expect(getMfaChallenge(1_000 + MFA_CHALLENGE_TTL_MS)).toBeNull();
    expect(getMfaChallenge(1_000)).toBeNull(); // cleared once expired
    expect(cleanCode("12 34-56789")).toBe("123456");
    expect(cleanCode("١٢٣۴۵۶")).toBe("123456"); // Arabic and Persian keyboards
    // A recovery code may start with digits; nothing is cut or dropped (UX-J12).
    expect(cleanAnyCode("23abc-defgh")).toBe("23abc-defgh");
  });
});

describe("two-step page", () => {
  it("without a challenge (reload, new tab): explains and links back to sign in", () => {
    renderWithProviders(<MfaPage />);
    expect(screen.getByText("Sign in again")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to sign in" })).toHaveAttribute("href", "/login");
  });

  it("authenticator code: digits only, posts token + code, clears the challenge, goes to `next`; accessible", async () => {
    const sent = mockVerify(() => ok());
    challenge("/w/11111111-2222-4333-8444-555555555555/leads");
    const { container } = renderWithProviders(<MfaPage />);
    expect(await axe(container)).toHaveNoViolations();
    const input = screen.getByLabelText("Verification code");
    const verify = screen.getByRole("button", { name: "Verify" });
    fireEvent.change(input, { target: { value: "12 34a5" } });
    expect(input).toHaveValue("12345");
    expect(verify).toBeDisabled();
    fireEvent.change(input, { target: { value: "123456" } });
    fireEvent.click(verify);
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/w/11111111-2222-4333-8444-555555555555/leads"));
    expect(sent).toEqual([{ mfa_token: "challenge-1", code: "123456" }]);
    expect(getMfaChallenge()).toBeNull();
  });

  it("without `next`: the legacy home for the account (no session workspace)", async () => {
    mockVerify(() => ok());
    challenge();
    renderWithProviders(<MfaPage />);
    fireEvent.change(screen.getByLabelText("Verification code"), { target: { value: "654321" } });
    fireEvent.click(screen.getByRole("button", { name: "Verify" }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/organization"));
  });

  it("wrong codes keep the challenge and warn with the backend's own count; none left shows the lock (FBG-076)", async () => {
    let left = 5;
    const sent = mockVerify(() => {
      left -= 1;
      return HttpResponse.json({ detail: "Invalid or already used code.", attempts_remaining: left }, { status: 400 });
    });
    challenge();
    renderWithProviders(<MfaPage />);
    const attempt = async () => {
      fireEvent.change(screen.getByLabelText("Verification code"), { target: { value: "000000" } });
      fireEvent.click(screen.getByRole("button", { name: "Verify" }));
      await screen.findByText("That code didn't work");
    };
    await attempt();
    expect(screen.getByText(/Codes can be used only once/)).toBeInTheDocument();
    await attempt();
    await attempt();
    expect(await screen.findByText(/2 more wrong codes lock sign-in for 15 minutes/)).toBeInTheDocument();
    expect(sent.map((s) => s.mfa_token)).toEqual(["challenge-1", "challenge-1", "challenge-1"]);
    expect(getMfaChallenge()).not.toBeNull();
    await attempt();
    expect(await screen.findByText(/1 more wrong code locks sign-in/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Verification code"), { target: { value: "000000" } });
    fireEvent.click(screen.getByRole("button", { name: "Verify" }));
    expect(await screen.findByText("Too many attempts")).toBeInTheDocument();
    expect(screen.queryByLabelText("Verification code")).toBeNull();
    expect(sent).toHaveLength(5);
    expect(replace).not.toHaveBeenCalled();
  });

  it("expired challenge (401): sign in again; lockout (429): wait as long as the answer says", async () => {
    mockVerify(() => HttpResponse.json({ detail: "MFA session expired. Log in again." }, { status: 401 }));
    challenge();
    const a = renderWithProviders(<MfaPage />);
    fireEvent.change(screen.getByLabelText("Verification code"), { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Verify" }));
    expect(await screen.findByText("Sign in again")).toBeInTheDocument();
    expect(getMfaChallenge()).toBeNull();
    a.unmount();

    mockVerify(() => HttpResponse.json({ detail: "Too many attempts.", retry_after: 301 }, { status: 429 }));
    challenge();
    renderWithProviders(<MfaPage />);
    fireEvent.change(screen.getByLabelText("Verification code"), { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Verify" }));
    expect(await screen.findByText("Too many attempts")).toBeInTheDocument();
    expect(screen.getByText(/Wait 6 minutes/)).toBeInTheDocument();
  });

  it("recovery code: switch, send as typed (trimmed), say how many remain, then continue", async () => {
    const sent = mockVerify(() => ok("recovery", 2));
    challenge();
    renderWithProviders(<MfaPage />);
    fireEvent.click(screen.getByRole("button", { name: "Use a recovery code instead" }));
    fireEvent.change(screen.getByLabelText("Recovery code"), { target: { value: "  abcde-fghjk " } });
    fireEvent.click(screen.getByRole("button", { name: "Verify" }));
    expect(await screen.findByText("Recovery code used")).toBeInTheDocument();
    expect(screen.getByText("You have 2 recovery codes left.")).toBeInTheDocument();
    expect(sent[0]).toEqual({ mfa_token: "challenge-1", code: "abcde-fghjk" });
    expect(replace).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Continue" }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/organization"));
  });

  it("after a recovery code: the new phone can be set up right away; not after the last code (UX-J12)", async () => {
    mockVerify(() => ok("recovery", 9));
    challenge("/w/11111111-2222-4333-8444-555555555555/leads");
    const a = renderWithProviders(<MfaPage />);
    const use = () => {
      fireEvent.click(screen.getByRole("button", { name: "Use a recovery code instead" }));
      fireEvent.change(screen.getByLabelText("Recovery code"), { target: { value: "23abc-fghjk" } });
      fireEvent.click(screen.getByRole("button", { name: "Verify" }));
    };
    use();
    fireEvent.click(await screen.findByRole("button", { name: "Set up my new phone" }));
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/account/security/mfa/move"));
    a.unmount();
    mockVerify(() => ok("recovery", 0));
    challenge();
    renderWithProviders(<MfaPage />);
    use();
    expect(await screen.findByText(/That was your last recovery code/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Set up my new phone" })).toBeNull();
  });

  it("a server error isn't called a wrong code: the code stays, to send again (UX-J12)", async () => {
    mockVerify(() => HttpResponse.json({ detail: "x" }, { status: 503 }));
    challenge();
    renderWithProviders(<MfaPage />);
    fireEvent.change(screen.getByLabelText("Verification code"), { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Verify" }));
    expect(await screen.findByText("We couldn't check the code")).toBeInTheDocument();
    expect(screen.queryByText("That code didn't work")).toBeNull();
    expect(screen.getByLabelText("Verification code")).toHaveValue("123456");
  });

  it("says the step is over when its 5 minutes end, and signing in again keeps the destination (UX-J12)", () => {
    jest.useFakeTimers();
    try {
      challenge("/w/11111111-2222-4333-8444-555555555555/leads");
      renderWithProviders(<MfaPage />);
      act(() => void jest.advanceTimersByTime(MFA_CHALLENGE_TTL_MS));
      expect(screen.getByText("Sign in again")).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Back to sign in" })).toHaveAttribute(
        "href",
        `/login?next=${encodeURIComponent("/w/11111111-2222-4333-8444-555555555555/leads")}`,
      );
    } finally {
      jest.useRealTimers();
    }
  });

  it("an account with nowhere to go and no invites is told so", async () => {
    mockVerify(() => ok("totp", 10, { ...USER, role: "client" }));
    challenge();
    renderWithProviders(<MfaPage />);
    fireEvent.change(screen.getByLabelText("Verification code"), { target: { value: "123456" } });
    fireEvent.click(screen.getByRole("button", { name: "Verify" }));
    expect(await screen.findByText(/no workspace on the web yet/)).toBeInTheDocument();
    expect(replace).not.toHaveBeenCalled();
  });
});

describe("sign-in page hand-off", () => {
  it("a password sign-in that needs a second step stores the challenge in memory and opens /login/mfa", async () => {
    server.use(http.post(apiUrl("/auth/login/"), () => HttpResponse.json({ mfa_required: true, mfa_token: "from-login", methods: ["totp", "recovery_code"] })));
    renderWithProviders(<LoginPage />);
    fireEvent.change(await screen.findByLabelText(/Email or phone/), { target: { value: "+971500000001" } });
    fireEvent.change(screen.getByLabelText(/^Password/, { selector: "input" }), { target: { value: "secret-pass" } });
    fireEvent.submit(screen.getByLabelText(/^Password/, { selector: "input" }).closest("form")!);
    await waitFor(() => expect(push).toHaveBeenCalledWith("/login/mfa"));
    expect(getMfaChallenge()).toMatchObject({ token: "from-login", methods: ["totp", "recovery_code"], next: null });
    expect(screen.queryByText(/Wrong email, phone or password/)).toBeNull();
    // never in storage
    expect(JSON.stringify({ ...localStorage, ...sessionStorage })).not.toContain("from-login");
  });

  it("enrolment required: an enroll challenge (not usable for verify) and /login/mfa/setup", async () => {
    server.use(http.post(apiUrl("/auth/login/"), () => HttpResponse.json({ mfa_enrollment_required: true, mfa_token: "enrol-from-login" })));
    renderWithProviders(<LoginPage />);
    fireEvent.change(await screen.findByLabelText(/Email or phone/), { target: { value: "+971500000001" } });
    fireEvent.change(screen.getByLabelText(/^Password/, { selector: "input" }), { target: { value: "secret-pass" } });
    fireEvent.submit(screen.getByLabelText(/^Password/, { selector: "input" }).closest("form")!);
    await waitFor(() => expect(push).toHaveBeenCalledWith("/login/mfa/setup"));
    expect(getMfaChallenge(Date.now(), "enroll")).toMatchObject({ token: "enrol-from-login" });
    expect(getMfaChallenge(Date.now(), "verify")).toBeNull();
    expect(screen.queryByText(/contact support/i)).toBeNull();
  });
});
