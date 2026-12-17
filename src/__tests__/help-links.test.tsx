/**
 * UX-HELP-001: "Help for this page" links and the Home welcome. Every anchor the map uses must exist in
 * the public guide it points to, so renaming a heading breaks this test, not the user's link.
 */
import { fireEvent, screen } from "@testing-library/react";
import { axe } from "jest-axe";
import { getManual } from "@/features/docs/manuals";
import { allTargets, guideFor, helpHref } from "@/features/help/help-links";
import { WelcomeCard } from "@/features/help/WelcomeCard";
import { renderWithProviders } from "@/test/render";
import { TEST_ORG_ID, makeSession } from "@/test/fixtures";
import type { OrgRole } from "@/lib/session/types";

const ORG = "11111111-2222-4333-8444-555555555555";

describe("help links", () => {
  it("every target is a public guide with that section", () => {
    for (const { slug, anchor } of allTargets()) {
      const manual = getManual(slug);
      expect([slug, manual === null]).toEqual([slug, false]);
      if (anchor) expect([slug, anchor, manual!.html.includes(`id="${anchor}"`)]).toEqual([slug, anchor, true]);
    }
  });

  it("each role gets its own guide", () => {
    expect(guideFor("owner")).toBe("organization-admin-guide");
    expect(guideFor("org_admin")).toBe("organization-admin-guide");
    expect(guideFor("team_manager")).toBe("manager-guide");
    expect(guideFor("crm_operator")).toBe("manager-guide");
    expect(guideFor("agent")).toBe("agent-guide");
    expect(guideFor("freelance_agent")).toBe("agent-guide");
    expect(guideFor("viewer")).toBe("viewer-guide");
    expect(guideFor(null)).toBe("agent-guide");
  });

  it("picks the section for the page, longest match first, else the guide's top", () => {
    expect(helpHref(`/w/${ORG}/leads/abc`, "agent")).toBe("/docs/agent-guide#leads");
    expect(helpHref(`/w/${ORG}/leads/duplicates`, "crm_operator")).toBe("/docs/manager-guide#merge-duplicate-leads-team-managers-and-crm-operators");
    expect(helpHref(`/w/${ORG}/calendar`, "sales_manager")).toBe("/docs/agent-guide#viewings-calendar");
    expect(helpHref(`/w/${ORG}/settings/whatsapp`, "owner")).toBe("/docs/organization-admin-guide#connect-your-whatsapp-business-number");
    expect(helpHref(`/w/${ORG}/settings/branding`, "org_admin")).toBe("/docs/organization-admin-guide#settings");
    expect(helpHref(`/w/${ORG}`, "viewer")).toBe("/docs/viewer-guide#what-you-see");
    expect(helpHref(`/w/${ORG}/ai`, "viewer")).toBe("/docs/viewer-guide#what-you-see");
    expect(helpHref(`/w/${ORG}/calendar`, null)).toBe("/docs/agent-guide#viewings-calendar");
    expect(helpHref(`/w/${ORG}/notifications`, "agent")).toBe("/docs/agent-guide#home");
  });
});

describe("WelcomeCard", () => {
  beforeEach(() => window.localStorage.clear());

  it("shows the role's message and guide, and stays hidden once dismissed; accessible", async () => {
    const { container, unmount } = renderWithProviders(<WelcomeCard userId="u1" orgId={ORG} role="team_manager" />);
    expect(await screen.findByRole("heading", { name: "Welcome to RealTron AI" })).toBeInTheDocument();
    expect(screen.getByText(/Clear “Needs attention” first/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Read the guide for your role" })).toHaveAttribute("href", "/docs/manager-guide");
    expect(await axe(container)).toHaveNoViolations();
    fireEvent.click(screen.getByRole("button", { name: "Got it" }));
    expect(screen.queryByRole("heading", { name: "Welcome to RealTron AI" })).not.toBeInTheDocument();
    unmount();

    renderWithProviders(<WelcomeCard userId="u1" orgId={ORG} role="team_manager" />);
    expect(screen.queryByRole("heading", { name: "Welcome to RealTron AI" })).not.toBeInTheDocument();
  });

  it("is per person and workspace", () => {
    window.localStorage.setItem(`realtron.welcome.dismissed.u1.${ORG}`, "1");
    renderWithProviders(<WelcomeCard userId="u1" orgId="22222222-3333-4444-8555-666666666666" role={null} />);
    expect(screen.getByRole("link", { name: "Read the guide for your role" })).toHaveAttribute("href", "/docs/agent-guide");
  });
});

describe("WelcomeCard next steps (UX-J-002)", () => {
  beforeEach(() => window.localStorage.clear());
  const as = (role: OrgRole) => ({ session: makeSession({ account: "developer", role }), orgId: TEST_ORG_ID });

  it("owner: opens the setup guide in the app; the guide stays a link", async () => {
    renderWithProviders(<WelcomeCard userId="u1" orgId={TEST_ORG_ID} role="owner" />, as("owner"));
    expect(await screen.findByRole("link", { name: "Open the setup guide" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/onboarding`);
    expect(screen.getByRole("link", { name: "Read the guide for your role" })).toHaveAttribute("href", "/docs/organization-admin-guide");
  });

  it("agent: profile and viewing hours, the screens the message names", async () => {
    renderWithProviders(<WelcomeCard userId="u1" orgId={TEST_ORG_ID} role="agent" />, as("agent"));
    expect(await screen.findByRole("link", { name: "Fill in my profile" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/profile`);
    expect(screen.getByRole("link", { name: "Set viewing hours" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/availability`);
  });

  it("viewer: analytics; manager: no extra link (Needs attention is on the same page)", async () => {
    const { unmount } = renderWithProviders(<WelcomeCard userId="u1" orgId={TEST_ORG_ID} role="viewer" />, as("viewer"));
    expect(await screen.findByRole("link", { name: "Open analytics" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/analytics`);
    unmount();
    renderWithProviders(<WelcomeCard userId="u2" orgId={TEST_ORG_ID} role="team_manager" />, as("team_manager"));
    await screen.findByRole("heading", { name: "Welcome to RealTron AI" });
    expect(screen.getAllByRole("link")).toHaveLength(1);
  });

  it("no link to a screen the person can't open", async () => {
    renderWithProviders(<WelcomeCard userId="u1" orgId={TEST_ORG_ID} role="owner" />);
    await screen.findByRole("heading", { name: "Welcome to RealTron AI" });
    expect(screen.queryByRole("link", { name: "Open the setup guide" })).toBeNull();
  });
});
