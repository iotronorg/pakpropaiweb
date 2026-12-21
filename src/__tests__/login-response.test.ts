/**
 * Sign-in response shapes (backend @ 0dc22d9): password login returns the user
 * object itself, OTP verify returns { user }, MFA returns a challenge. Before the
 * fix the login page read `res.data.user` for password login → every password
 * sign-in showed "Invalid credentials" (KI-FE-030).
 */
import { parseLoginResponse } from "@/lib/session/login-response";

const user = { id: "u1", phone: "+923000000101", name: "Owner", role: "developer" };

describe("parseLoginResponse", () => {
  it("password login: bare user object", () => {
    expect(parseLoginResponse(user)).toEqual({ kind: "signed_in", user });
  });
  it("OTP verify: { user }", () => {
    expect(parseLoginResponse({ user })).toEqual({ kind: "signed_in", user });
  });
  it("MFA challenge and enforced enrolment are not sign-ins (and drop the token)", () => {
    expect(parseLoginResponse({ mfa_required: true, mfa_token: "t", methods: ["totp"] })).toEqual({ kind: "mfa_required", token: "t", methods: ["totp"] });
    expect(parseLoginResponse({ mfa_enrollment_required: true, mfa_token: "t" })).toEqual({ kind: "mfa_enrollment_required", token: "t" });
  });
  it("anything else is unexpected", () => {
    expect(parseLoginResponse(null)).toEqual({ kind: "unexpected" });
    expect(parseLoginResponse({ detail: "ok" })).toEqual({ kind: "unexpected" });
  });
});
