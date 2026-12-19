/**
 * Landing (UX-LND-001/002) pricing, header and copy rules (UX-LND-001, owner decision 2026-12-14): plans come from the public catalogue
 * `GET billing/plans/`; nothing hard-coded, null amounts read "Price to be announced", frozen
 * features (deal lock / escrow) never advertised.
 */
import { screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { Pricing } from "@/features/landing/Pricing";
import { LandingNav } from "@/features/landing/LandingNav";
import { fireEvent } from "@testing-library/react";
import en from "@/messages/en.json";
import ar from "@/messages/ar.json";
import ur from "@/messages/ur.json";
import type { PlanCatalogue } from "@/features/billing";
import { getManual } from "@/features/docs/manuals";
import { LANDING_GUIDE_LINKS } from "@/features/landing/links";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";

setupMswServer();

beforeAll(() => {
  // framer-motion's in-view helpers need an IntersectionObserver; jsdom has none.
  if (!("IntersectionObserver" in window)) {
    class IO {
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() { return []; }
    }
    Object.assign(window, { IntersectionObserver: IO });
  }
});

const CATALOGUE: PlanCatalogue = {
  current_plan: null,
  results: [
    { code: "trial", name: "Trial", limits: { max_agents: 2, max_inventory: 20, monthly_wa_tokens: 500 }, prices: [], upgradeable: false, contact_sales: false },
    { code: "basic", name: "Basic", limits: { max_agents: 10, max_inventory: 200, monthly_wa_tokens: 5000 }, prices: [{ currency: "USD", amount: 49, interval: "month", stripe: true }], upgradeable: true, contact_sales: false },
    { code: "professional", name: "Professional", limits: { max_agents: 50, max_inventory: 2000, monthly_wa_tokens: 50000 }, prices: [{ currency: "USD", amount: null, interval: "month", stripe: false }], upgradeable: true, contact_sales: false },
    { code: "enterprise", name: "Enterprise", limits: { max_agents: null, max_inventory: null, monthly_wa_tokens: null }, prices: [], upgradeable: true, contact_sales: true },
  ],
};

describe("Landing pricing", () => {
  it("shows the catalogue's plans, prices and limits, and nothing invented", async () => {
    server.use(http.get(apiUrl("/billing/plans/"), () => HttpResponse.json(CATALOGUE)));
    const { container } = renderWithProviders(<Pricing />);

    const basic = (await screen.findByRole("heading", { name: "Basic" })).closest("li")!;
    expect(within(basic).getByText(/49/)).toBeInTheDocument();
    const trial = screen.getByRole("heading", { name: "Trial" }).closest("li")!;
    expect(within(trial).getByText("Free")).toBeInTheDocument();
    const pro = screen.getByRole("heading", { name: "Professional" }).closest("li")!;
    expect(within(pro).getByText("Price to be announced")).toBeInTheDocument();
    const ent = screen.getByRole("heading", { name: "Enterprise" }).closest("li")!;
    expect(within(ent).getAllByText("No limit")).toHaveLength(3);

    expect(container).not.toHaveTextContent(/\$99|escrow|deal lock/i);
    for (const link of screen.getAllByRole("link")) expect(link).toHaveAttribute("href", "/register/organization");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("says so and offers a retry when the catalogue cannot be read", async () => {
    server.use(http.get(apiUrl("/billing/plans/"), () => apiError(503, "service_unavailable", "Service unavailable")));
    renderWithProviders(<Pricing />);
    expect(await screen.findByText(/Plans couldn.t be loaded/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Try again" })).toBeInTheDocument();
  });
});

describe("Landing header", () => {
  it("opens and closes the small-screen menu (button, Escape); links go to sections and help; accessible", async () => {
    const { container } = renderWithProviders(<LandingNav />);
    const toggle = screen.getByRole("button", { name: "Open menu" });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggle);
    expect(screen.getByRole("button", { name: "Close menu" })).toHaveAttribute("aria-expanded", "true");
    expect(screen.getAllByRole("link", { name: "Help" })[0]).toHaveAttribute("href", "/docs");
    expect(screen.getAllByRole("link", { name: "Start free trial" })[0]).toHaveAttribute("href", "/register/organization");
    expect(await axe(container)).toHaveNoViolations();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.getByRole("button", { name: "Open menu" })).toHaveAttribute("aria-expanded", "false");
  });
});

describe("Landing copy (owner decision 2026-12-14: nothing invented)", () => {
  const all = { en, ar, ur };
  it("has no figures, testimonials or frozen features in any language", () => {
    for (const [lang, messages] of Object.entries(all)) {
      const text = JSON.stringify(messages.landing);
      expect([lang, text]).not.toEqual([lang, expect.stringMatching(/escrow|deal.?lock|forecast|testimonial|voice call|syndicat|\d+\s?%|\d+\+|\$\d/i)]);
    }
  });
  it("doesn't promise property search on RealTron's own number", () => {
    expect(en.landing.faq.items.number.a).toMatch(/RealTron's own number only helps with accounts/);
    expect(JSON.stringify(en.landing.cta)).not.toMatch(/find a property|search/i);
    // The consumer page (found in UX-QA-001): searching is on an agency's number.
    expect(en.consumer.client.whatsappBody).toMatch(/^Message an agency's WhatsApp number to search/);
    expect(en.consumer.client.whatsappBody).toMatch(/RealTron's own number helps with your account/);
  });
});

describe("Landing redesign 2 (UX-LND-003)", () => {
  it("every help link opens a real guide, and a real heading when it names one", () => {
    for (const href of LANDING_GUIDE_LINKS) {
      const [path, id] = href.split("#");
      const manual = getManual(path.replace("/docs/", ""));
      expect([href, !!manual]).toEqual([href, true]);
      if (id) expect([href, manual!.toc.some((h) => h.id === id)]).toEqual([href, true]);
    }
  });

  it("has the same landing keys in every language", () => {
    const keys = (o: object, p = ""): string[] =>
      Object.entries(o).flatMap(([k, v]) => (v && typeof v === "object" ? keys(v, `${p}${k}.`) : [`${p}${k}`]));
    const expected = keys(en.landing).sort();
    expect(keys(ar.landing).sort()).toEqual(expected);
    expect(keys(ur.landing).sort()).toEqual(expected);
  });

  it("never names off-by-default automation as automatic without saying who switches it on", () => {
    // feature_auto_assign and feature_follow_up_automation are off by default (apps/config/models.py).
    expect(en.landing.tour.views.routing.note).toMatch(/switches on automatic assignment/);
    expect(JSON.stringify(en.landing)).not.toMatch(/automated follow-up|follows up automatically/i);
  });
});
