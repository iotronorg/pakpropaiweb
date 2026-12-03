/** Legal pages (KI-FE-097): every language has the same sections; links from sign-up and the cookie banner. */
import { screen } from "@testing-library/react";
import { axe } from "jest-axe";
import { CookieConsentBanner } from "@/components/CookieConsentBanner";
import { legalDoc } from "@/content/legal";
import { TermsNote } from "@/features/auth/parts";
import { LegalPage } from "@/features/legal/LegalPage";
import { renderWithProviders } from "@/test/render";

describe("legal pages", () => {
  it.each(["terms", "privacy"] as const)("%s: every language has the English sections and points", (kind) => {
    const shape = (l: string) => legalDoc(l, kind).sections.map((s) => [s.body?.length ?? 0, s.points?.length ?? 0, s.after?.length ?? 0]);
    expect(shape("ur")).toEqual(shape("en"));
    expect(shape("ar")).toEqual(shape("en"));
  });

  it("an unknown language falls back to English", () => {
    expect(legalDoc("fr", "terms").title).toBe("Terms of Service");
  });

  it.each([["terms", "legal@realtron.ai"], ["privacy", "privacy@realtron.ai"]] as const)("%s renders with headings and a contact link", async (kind, email) => {
    const { container } = renderWithProviders(<LegalPage doc={legalDoc("en", kind)} />);
    expect(screen.getByRole("heading", { level: 1, name: legalDoc("en", kind).title })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: email })).toHaveAttribute("href", `mailto:${email}`);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("sign-up links both pages in a new tab, so the form keeps its values", () => {
    renderWithProviders(<TermsNote />);
    for (const [name, href] of [["Terms of Service", "/terms"], ["Privacy Policy", "/privacy-policy"]]) {
      const link = screen.getByRole("link", { name });
      expect(link).toHaveAttribute("href", href);
      expect(link).toHaveAttribute("target", "_blank");
    }
  });

  it("the cookie banner links the privacy policy", () => {
    localStorage.clear();
    renderWithProviders(<CookieConsentBanner />);
    expect(screen.getAllByRole("link").every((l) => l.getAttribute("href") === "/privacy-policy")).toBe(true);
  });
});
