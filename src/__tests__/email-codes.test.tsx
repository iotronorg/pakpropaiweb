/** Codes by email, the backup for WhatsApp: sign in, password reset, and proving the address on Security. */
import { fireEvent, screen, waitFor } from "@testing-library/react";
import { axe } from "jest-axe";
import { http, HttpResponse } from "msw";
import { EmailCodesCard } from "@/features/account/EmailCodesCard";
import { ForgotPasswordPage } from "@/features/auth/ForgotPasswordPage";
import { LoginPage } from "@/features/auth/LoginPage";
import { LinkSignIn } from "@/features/consumer/LinkSignIn";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";
import ur from "@/messages/ur.json";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn(), prefetch: jest.fn() }),
  usePathname: () => "/login",
  useSearchParams: () => new URLSearchParams(),
}));
setupMswServer();

const PHONE = "+923001234567";
const type = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label, { selector: "input" }), { target: { value } });
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));

/** Records the bodies sent to one endpoint. */
function record(path: string, answer: () => Response = () => HttpResponse.json({})) {
  const sent: unknown[] = [];
  server.use(http.post(apiUrl(path), async ({ request }) => (sent.push(await request.json()), answer())));
  return sent;
}

it("every language has the same messages", () => {
  for (const m of [ar, ur]) {
    expect(Object.keys(m.auth.emailCode)).toEqual(Object.keys(en.auth.emailCode));
    expect(Object.keys(m.accountSecurity.emailCodes)).toEqual(Object.keys(en.accountSecurity.emailCodes));
  }
});

it("sign in: switches to email, checks the code there, and back to WhatsApp", async () => {
  const sent = record("/auth/otp/send/");
  const checked = record("/auth/otp/verify/", () => apiError(400, "auth.otp_invalid", "x"));
  renderWithProviders(<LoginPage />);
  fireEvent.mouseDown(screen.getByRole("tab", { name: "WhatsApp code" }), { button: 0 });
  type(/WhatsApp number/, PHONE);
  click("Send code");
  await screen.findByText("Check WhatsApp");
  click("Email me the code instead");
  expect(await screen.findByText("Check your email")).toBeInTheDocument();
  expect(sent).toEqual([{ phone: PHONE, purpose: "otp_login" }, { phone: PHONE, purpose: "otp_login", channel: "email" }]);
  type(/6-digit code/, "123456");
  click("Sign in");
  expect(await screen.findByText("That code is wrong or has expired.")).toBeInTheDocument();
  expect(checked).toEqual([{ phone: PHONE, code: "123456", channel: "email" }]);
  click("Send it on WhatsApp instead");
  expect(await screen.findByText("Check WhatsApp")).toBeInTheDocument();
});

it("says when codes by email are off, and stays on WhatsApp", async () => {
  let n = 0;
  record("/auth/otp/send/", () => (n++ ? apiError(409, "auth.email_unavailable", "x") : HttpResponse.json({})));
  renderWithProviders(<LinkSignIn reason="signed_out" />);
  type(/WhatsApp number/, PHONE);
  click("Send code");
  await screen.findByText("Check WhatsApp");
  click("Email me the code instead");
  expect(await screen.findByText("Codes by email aren't available right now.")).toBeInTheDocument();
  expect(screen.getByText("Check WhatsApp")).toBeInTheDocument();
});

it("password reset: the emailed code is confirmed as one", async () => {
  const asked = record("/auth/password/reset/request/");
  const confirmed = record("/auth/password/reset/confirm/", () => apiError(400, "bad_request", "x"));
  renderWithProviders(<ForgotPasswordPage />);
  type(/WhatsApp number/, PHONE);
  click("Send code");
  fireEvent.click(await screen.findByRole("button", { name: "Email me the code instead" }));
  await screen.findByText("Check your email");
  type(/6-digit code/, "123456");
  type(/^New password/, "Fresh!Pass2027");
  type(/^Confirm/, "Fresh!Pass2027");
  click("Save password and sign in");
  await waitFor(() => expect(confirmed).toEqual([{ phone: PHONE, code: "123456", new_password: "Fresh!Pass2027", channel: "email" }]));
  expect(asked).toEqual([{ phone: PHONE }, { phone: PHONE, channel: "email" }]);
});

describe("Security card", () => {
  const me = (over: object) => {
    const profile = { id: "u", phone: PHONE, email: "sara@mail.example", email_verified: false, has_password: true, ...over };
    server.use(http.get(apiUrl("/auth/me/"), () => HttpResponse.json(profile)));
    return profile;
  };

  it("asks for the password, then the code, then is on", async () => {
    const profile = me({});
    let n = 0;
    const asked = record("/auth/me/email/send-code/", () => (n++ ? HttpResponse.json({}) : apiError(400, "auth.password_wrong", "x")));
    const checked = record("/auth/me/email/verify/", () => ((profile.email_verified = true), HttpResponse.json({})));
    const { container } = renderWithProviders(<EmailCodesCard />);
    await screen.findByLabelText(/Current password for email codes/, { selector: "input" });
    expect(await axe(container)).toHaveNoViolations();
    click("Send a code to my email");
    expect(await screen.findByText("Enter your current password.")).toBeInTheDocument();
    type(/Current password for email codes/, "wrong");
    click("Send a code to my email");
    expect(await screen.findByText("Your current password is incorrect.")).toBeInTheDocument();
    type(/Current password for email codes/, "right");
    click("Send a code to my email");
    await screen.findByText("Check your email");
    type(/6-digit code/, "123456");
    click("Verify email");
    expect(await screen.findByText("On")).toBeInTheDocument();
    expect(asked).toEqual([{ current_password: "wrong" }, { current_password: "right" }]);
    expect(checked).toEqual([{ code: "123456" }]);
  });

  it("points to what is missing: an address or a password", async () => {
    me({ email: "" });
    const { unmount } = renderWithProviders(<EmailCodesCard />);
    expect(await screen.findByRole("link", { name: "your profile" })).toHaveAttribute("href", "/account");
    unmount();
    me({ has_password: false });
    renderWithProviders(<EmailCodesCard />);
    expect(await screen.findByRole("link", { name: "Set a password" })).toHaveAttribute("href", "/forgot-password?next=%2Faccount%2Fsecurity");
  });
});
