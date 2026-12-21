/**
 * FE-AUTH-006: no user data saved in the browser; legacy pages read the session; password reset signs in
 * through the same steps as any sign-in.
 */
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

import { http, HttpResponse } from "msw";
import * as Sentry from "@sentry/nextjs";
import ForgotPasswordPage from "@/app/forgot-password/page";
import { Providers } from "@/app/providers";
import { Sidebar } from "@/components/layout/Sidebar";
import { clearMfaChallenge, getMfaChallenge } from "@/lib/session/mfa-challenge";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";

const replace = jest.fn();
const push = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace, push, prefetch: jest.fn() }),
  usePathname: () => "/agent",
  useSearchParams: () => new URLSearchParams(),
}));

// The legacy sidebar animates with framer-motion, whose reduced-motion listener jsdom rejects.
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
  localStorage.clear();
});

const ME = { id: "u-1", role: "agent", phone: "+971500000004", name: "Bilal Agent", memberships: [] };

it("removes user data older versions saved", async () => {
  server.use(http.get(apiUrl("/auth/csrf/"), () => HttpResponse.json({})));
  localStorage.setItem("realtron-auth", "x");
  localStorage.setItem("pakprop-auth", "x");
  render(<Providers locale="en" messages={{}}>x</Providers>);
  await waitFor(() => expect(localStorage.getItem("realtron-auth")).toBeNull());
  expect(localStorage.getItem("pakprop-auth")).toBeNull();
});

it("the legacy sidebar shows no menu until the session loads, then the agent's, never the admin's", async () => {
  server.use(
    http.get(apiUrl("/auth/me/"), () => HttpResponse.json(ME)),
    http.get(apiUrl("/agents/me/"), () => apiError(404, "not_found", "x")),
    http.get(apiUrl("/notifications/"), () => HttpResponse.json({ results: [], unread_count: 0 })),
  );
  const { container } = renderWithProviders(<Sidebar />);
  const links = () => [...container.querySelectorAll("a")].map((a) => a.getAttribute("href"));
  expect(links()).toEqual(["/w"]);
  await screen.findByText("Bilal Agent");
  expect(links().some((h) => h?.startsWith("/agent"))).toBe(true);
  expect(links().some((h) => h?.startsWith("/admin"))).toBe(false);
  expect(Sentry.setUser).toHaveBeenLastCalledWith({ id: "u-1" });
  expect(JSON.stringify({ ...localStorage })).not.toContain("+971");
});

describe("password reset", () => {
  async function reset(answer: () => Response) {
    server.use(
      http.post(apiUrl("/auth/password/reset/request/"), () => HttpResponse.json({ detail: "ok" })),
      http.post(apiUrl("/auth/password/reset/confirm/"), answer),
      http.get(apiUrl("/auth/me/"), () => HttpResponse.json(ME)),
      http.get(apiUrl("/agents/me/"), () => apiError(404, "not_found", "x")),
    );
    const { container } = renderWithProviders(<ForgotPasswordPage />);
    fireEvent.change(container.querySelector("input")!, { target: { value: "+971500000004" } });
    fireEvent.submit(container.querySelector("form")!);
    fireEvent.change(await screen.findByLabelText(/6-digit code/), { target: { value: "123456" } });
    for (const label of [/^New password/, /^Confirm password/]) fireEvent.change(screen.getByLabelText(label), { target: { value: "Fresh!Pass2027" } });
    fireEvent.submit(container.querySelector("form")!);
  }
  it("signs in and goes to the user's home", async () => {
    await reset(() => HttpResponse.json(ME));
    // ME is an agent with no organization: the page that explains it (no solo mode, UX-AUD-004).
    await waitFor(() => expect(replace).toHaveBeenCalledWith("/403"));
  });
  it("two-step verification continues at the second step", async () => {
    await reset(() => HttpResponse.json({ mfa_required: true, mfa_token: "t1", methods: ["totp"] }));
    await waitFor(() => expect(push).toHaveBeenCalledWith("/login/mfa"));
    expect(getMfaChallenge(Date.now(), "verify")?.token).toBe("t1");
  });
  it("a wrong code says so", async () => {
    await reset(() => apiError(400, "bad_request", "Invalid code."));
    await screen.findByText(/That code is wrong or has expired/);
  });
});
