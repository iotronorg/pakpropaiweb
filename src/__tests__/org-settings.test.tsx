/**
 * FE-ORG-002 organization settings — profile + licence (SCR-ORG-100/105), branding (SCR-ORG-101),
 * features (SCR-ORG-104) — against backend shapes (pakpropai@b25ddb2 apps/organizations/views.py
 * OrganizationMeView, OrgConfigView/OrgConfigKeyView, theme_views.OrgThemeView), plus the colour helpers
 * and the white-label tokens the root layout writes.
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ToastProvider } from "@/components/ui/Toast";
import {
  BrandingPage,
  FeaturesPage,
  OrgProfilePage,
  SettingsPage,
  cleanProfileValue,
  effectiveBrand,
  orderedFeatureKeys,
  profileDiff,
  profileProblems,
  toOrgProfileDraft,
  type OrgFeatures,
  type OrgProfile,
  type OrgTheme,
} from "@/features/settings";
import { MIN_BRAND_CONTRAST, WHITE, brandTokens, contrastRatio, nearestPassingShade, normalizeHex, passesBrandContrast } from "@/lib/color";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";
import { OTHER_ORG_ID, TEST_ORG_ID, makeSession } from "@/test/fixtures";
import type { AccountType, OrgRole } from "@/lib/session/types";
import { SESSION_QUERY_KEY, useSession } from "@/lib/session/use-session";

function SessionObserver() {
  useSession();
  return null;
}

jest.mock("server-only", () => ({}));
// eslint-disable-next-line @typescript-eslint/no-require-imports -- after the server-only mock
const { buildCssVars, themeFromApi, workspaceBrandCss, workspaceBrandVars } = require("@/lib/theme") as typeof import("@/lib/theme");

setupMswServer();

const PROFILE: OrgProfile = {
  id: TEST_ORG_ID, name: "Acme Realty", slug: "acme-realty", org_type: "agency", plan: "trial", phone: "+97141234567",
  email: "hello@acme.ae", website: "https://acme.ae", logo: null, brand_color: "#1B4F72", country: "AE", language: "en",
  measurement_system: "imperial", city: "Dubai", address: "Bay Square 4", license_number: "", is_active: true, is_verified: false,
  agent_count: 3, lead_count: 10, property_count: 4, created_at: "2026-11-01T00:00:00Z", updated_at: "2026-12-01T00:00:00Z",
};

const as = (role: OrgRole, account: AccountType = "developer") => ({ ...makeSession({ account, role }), timeZone: "Asia/Dubai" });
const page = (ui: React.ReactElement, session = as("owner")) =>
  renderWithProviders(<ToastProvider>{ui}</ToastProvider>, { session, orgId: TEST_ORG_ID });

/** The session is refetched after saves; keep the cached one (the request never answers) and count it. */
function holdSession() {
  const calls = { n: 0 };
  server.use(
    http.get(apiUrl("/auth/me/"), () => {
      calls.n++;
      return new Promise<Response>(() => {});
    }),
  );
  return calls;
}

describe("colour helpers", () => {
  it("contrast ratios follow WCAG and the RealTron brand passes", () => {
    expect(contrastRatio("#000000", WHITE)).toBeCloseTo(21, 1);
    expect(contrastRatio(WHITE, WHITE)).toBeCloseTo(1, 5);
    expect(passesBrandContrast("#2E44C8")).toBe(true);
    expect(passesBrandContrast("#7FB3FF")).toBe(false);
  });

  it("nearestPassingShade darkens just enough; brand text stays readable on the subtle tint", () => {
    const fixed = nearestPassingShade("#7FB3FF");
    expect(contrastRatio(fixed, WHITE)).toBeGreaterThanOrEqual(MIN_BRAND_CONTRAST);
    expect(contrastRatio(fixed, WHITE)).toBeLessThan(MIN_BRAND_CONTRAST + 0.3);
    expect(nearestPassingShade("#2E44C8")).toBe("#2E44C8");
    const t = brandTokens("#0F766E");
    expect(contrastRatio(t.fg, t.subtle)).toBeGreaterThanOrEqual(MIN_BRAND_CONTRAST);
    expect(normalizeHex("abc")).toBe("#AABBCC");
    expect(normalizeHex("#12345")).toBeNull();
  });

  it("the layout applies only a saved theme that passes, with higher specificity than tokens.css", () => {
    const base = { primary_color: "#0F766E", secondary_color: "#4F46E5", accent_color: "#0891B2", logo_url: "" };
    expect(workspaceBrandVars(base)).toEqual([]); // backend defaults: nothing saved
    expect(workspaceBrandVars({ ...base, custom: true, primary_color: "#7FB3FF" })).toEqual([]); // too light
    const css = workspaceBrandCss({ ...base, custom: true });
    expect(css.startsWith(":root:root{--ds-brand-solid:#0F766E;")).toBe(true);
    expect(css).toContain("--ds-brand-fg:");
  });

  it("only #RRGGBB colours from the theme API reach the page's <style> (KI-FE-129)", () => {
    const evil = "#000}</style><script>alert(1)</script>";
    const theme = themeFromApi({ primary_color: evil, secondary_color: "red;x:y", accent_color: 7, logo_url: null, updated_at: "2026-12-01" });
    expect(theme).toEqual({ custom: true, primary_color: "#2563EB", secondary_color: "#4F46E5", accent_color: "#0891B2", logo_url: "" });
    expect(buildCssVars(theme)).not.toMatch(/[<>{}]/);
    expect(themeFromApi({ primary_color: "#0f766e" }).primary_color).toBe("#0f766e");
  });
});

describe("profile helpers", () => {
  it("diff sends changed, cleaned fields only — never plan, country or status", () => {
    const draft = { ...toOrgProfileDraft(PROFILE), name: " Acme Homes ", website: "acmehomes.ae", phone: "+971 4 765 4321" };
    expect(profileDiff(PROFILE, draft)).toEqual({ name: "Acme Homes", website: "https://acmehomes.ae", phone: "+97147654321" });
    // "acme.ae" is the saved "https://acme.ae" once cleaned: nothing to send.
    expect(profileDiff(PROFILE, { ...toOrgProfileDraft(PROFILE), website: "acme.ae" })).toEqual({});
    expect(profileDiff(PROFILE, toOrgProfileDraft(PROFILE))).toEqual({});
    expect(cleanProfileValue("brand_color", "#1b4f72")).toBe("#1B4F72");
  });

  it("checks mirror the backend: required name, E.164 phone, email, URL, hex colour, market licence pattern", () => {
    const ok = toOrgProfileDraft(PROFILE);
    expect(profileProblems(ok)).toEqual({});
    const bad = { ...ok, name: " ", phone: "0501234567", email: "nope", website: "not a site", brand_color: "blue", license_number: "AB12" };
    expect(profileProblems(bad, { pattern: "\\d{3,10}" })).toEqual({
      name: "required", phone: "phone", email: "email", website: "website", brand_color: "color", license_number: "licence",
    });
  });
});

/* ── Profile page ───────────────────────────────────────────────────────── */

function mockProfile(opts: { get?: () => Response; patch?: (body: Record<string, unknown>) => Response } = {}) {
  const sent: Array<Record<string, unknown> | "multipart"> = [];
  let current = { ...PROFILE };
  server.use(
    http.get(apiUrl("/organizations/me/"), () => (opts.get ? opts.get() : HttpResponse.json(current))),
    http.patch(apiUrl("/organizations/me/"), async ({ request }) => {
      if ((request.headers.get("content-type") ?? "").startsWith("multipart/")) {
        sent.push("multipart");
        current = { ...current, logo: "/media/org_logos/acme.png", updated_at: "2026-12-03T10:00:00Z" };
        return HttpResponse.json(current);
      }
      const body = (await request.json()) as Record<string, unknown>;
      sent.push(body);
      if (opts.patch) return opts.patch(body);
      current = { ...current, ...body, updated_at: "2026-12-03T10:00:00Z" } as OrgProfile;
      return HttpResponse.json(current);
    }),
  );
  return sent;
}

describe("Organization profile", () => {
  it("owner: edits details and saves only what changed; the session is refreshed", async () => {
    // As in the workspace layout, something observes the session: its refetch (never answered here) must
    // not hold back the save confirmation (found live in s13: the form remounted and the toast was lost).
    const session = holdSession();
    const sent = mockProfile();
    const { container } = page(
      <>
        <SessionObserver />
        <OrgProfilePage orgId={TEST_ORG_ID} />
      </>,
    );
    const name = await screen.findByRole("textbox", { name: /Organization name/ });
    expect(name).toHaveValue("Acme Realty");
    expect(screen.getByText("United Arab Emirates", { exact: false })).toBeInTheDocument();
    expect(screen.getByText("Real estate agency")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    fireEvent.change(name, { target: { value: "Acme Homes" } });
    fireEvent.change(screen.getByRole("textbox", { name: /Website/ }), { target: { value: "acmehomes.ae" } });
    expect(screen.getByText("You have unsaved changes")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await screen.findByText("Profile saved");
    expect(sent).toEqual([{ name: "Acme Homes", website: "https://acmehomes.ae" }]);
    expect(await screen.findByText("All changes saved")).toBeInTheDocument();
    expect(session.n).toBeGreaterThan(0);
  });

  it("AE: the agency ORN is checked against the market's rule before sending; server field errors land on the field", async () => {
    const sent = mockProfile({ patch: () => apiError(400, "validation_error", "Invalid input.", { license_number: ["Not a valid Office Registration Number (ORN) (e.g. 12345)."] }) });
    page(<OrgProfilePage orgId={TEST_ORG_ID} />);
    const orn = await screen.findByRole("textbox", { name: /Office Registration Number/ });
    expect(screen.getByText("Needed to publish")).toBeInTheDocument();
    fireEvent.change(orn, { target: { value: "ORN-1" } });
    expect(screen.getByText(/Not a valid Office Registration Number \(ORN\) \(for example 12345\)/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(sent).toEqual([]);

    fireEvent.change(orn, { target: { value: "98765" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await screen.findByText(/e\.g\. 12345/);
    expect(sent).toEqual([{ license_number: "98765" }]);
  });

  it("no licence card in a market without a firm licence rule (PK)", async () => {
    mockProfile({ get: () => HttpResponse.json({ ...PROFILE, country: "PK", measurement_system: "pk_traditional" }) });
    page(<OrgProfilePage orgId={TEST_ORG_ID} />);
    await screen.findByRole("textbox", { name: /Organization name/ });
    await screen.findByText("Asia/Karachi");
    expect(screen.queryByText("Agency licence")).not.toBeInTheDocument();
  });

  it("never shows another organization's profile (backend answered the caller's own org — FBG-072)", async () => {
    mockProfile({ get: () => HttpResponse.json({ ...PROFILE, id: OTHER_ORG_ID, name: "My Other Agency" }) });
    page(<OrgProfilePage orgId={TEST_ORG_ID} />, as("org_admin"));
    expect(await screen.findByText("This profile can't be opened")).toBeInTheDocument();
    expect(screen.queryByText("My Other Agency")).not.toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
  });

  it("refused (403): explained, no form", async () => {
    mockProfile({ get: () => HttpResponse.json(null, { status: 403 }) });
    page(<OrgProfilePage orgId={TEST_ORG_ID} />, as("owner", "client"));
    expect(await screen.findByText("Only owners and admins can change this")).toBeInTheDocument();
  });

  it("logo: a wrong file type is refused before upload; a good one is sent as multipart", async () => {
    const sent = mockProfile();
    const { container } = page(<OrgProfilePage orgId={TEST_ORG_ID} />);
    await screen.findByRole("button", { name: "Upload logo" });
    const input = container.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, { target: { files: [new File(["x"], "logo.gif", { type: "image/gif" })] } });
    expect(screen.getByText("Use a JPEG, PNG or WebP image.")).toBeInTheDocument();
    expect(sent).toEqual([]);
    fireEvent.change(input, { target: { files: [new File(["x"], "logo.png", { type: "image/png" })] } });
    expect(await screen.findByRole("img", { name: "Acme Realty logo" })).toHaveAttribute("src", expect.stringContaining("/media/org_logos/acme.png"));
    expect(sent).toEqual(["multipart"]);
  });

  it("roles without org.settings see why", () => {
    page(<OrgProfilePage orgId={TEST_ORG_ID} />, as("team_manager"));
    expect(screen.getByText("You can't change the organization profile")).toBeInTheDocument();
  });
});

/* ── Branding ───────────────────────────────────────────────────────────── */

const DEFAULT_THEME: OrgTheme = { primary_color: "#2563EB", secondary_color: "#4F46E5", accent_color: "#0891B2", logo_url: "" };

function mockTheme(theme: OrgTheme = DEFAULT_THEME) {
  const sent: unknown[] = [];
  let current = theme;
  server.use(
    http.get(apiUrl("/organizations/me/theme/"), () => HttpResponse.json(current)),
    http.put(apiUrl("/organizations/me/theme/"), async ({ request }) => {
      const body = (await request.json()) as OrgTheme;
      sent.push(body);
      current = { ...body, updated_at: "2026-12-03T10:00:00Z" };
      return HttpResponse.json(current);
    }),
  );
  return sent;
}

describe("Branding", () => {
  it("effectiveBrand: nothing saved → RealTron; too light → RealTron and flagged; else the saved colour", () => {
    expect(effectiveBrand(DEFAULT_THEME)).toEqual({ color: "#2E44C8", custom: false, rejected: false });
    expect(effectiveBrand({ ...DEFAULT_THEME, primary_color: "#7FB3FF", updated_at: "x" })).toMatchObject({ rejected: true, custom: false });
    expect(effectiveBrand({ ...DEFAULT_THEME, primary_color: "#0f766e", updated_at: "x" })).toEqual({ color: "#0F766E", custom: true, rejected: false });
  });

  it("a colour under 4.5:1 can't be saved; the suggested shade can, and the other theme values are sent back unchanged", async () => {
    const sent = mockTheme({ ...DEFAULT_THEME, logo_url: "https://cdn.example.com/l.png" });
    const { container } = page(<BrandingPage orgId={TEST_ORG_ID} />);
    const box = await screen.findByRole("textbox", { name: "Brand colour" });
    expect(box).toHaveValue("#2E44C8");
    expect(screen.getByText("Using RealTron's colours.")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();

    fireEvent.change(box, { target: { value: "#7FB3FF" } });
    expect(screen.getByText(/too low/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save colour" })).toBeDisabled();
    const suggestion = nearestPassingShade("#7FB3FF");
    fireEvent.click(screen.getByRole("button", { name: `Use ${suggestion} instead` }));
    expect(box).toHaveValue(suggestion);
    expect(screen.getByText(/readable/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save colour" }));
    await screen.findByText("Brand colour saved");
    expect(sent).toEqual([{ primary_color: suggestion, secondary_color: "#4F46E5", accent_color: "#0891B2", logo_url: "https://cdn.example.com/l.png" }]);
  });

  it("an older saved colour that fails contrast is flagged and loaded for fixing", async () => {
    mockTheme({ ...DEFAULT_THEME, primary_color: "#7FB3FF", updated_at: "2026-11-01T00:00:00Z" });
    page(<BrandingPage orgId={TEST_ORG_ID} />);
    expect(await screen.findByText("Your saved colour is too light")).toBeInTheDocument();
    expect(screen.getByRole("textbox", { name: "Brand colour" })).toHaveValue("#7FB3FF");
  });

  it("org admins can open branding (membership-based endpoint)", async () => {
    mockTheme();
    page(<BrandingPage orgId={TEST_ORG_ID} />, as("org_admin", "client"));
    expect(await screen.findByRole("textbox", { name: "Brand colour" })).toBeInTheDocument();
  });
});

/* ── Features ───────────────────────────────────────────────────────────── */

const CONFIG: OrgFeatures = {
  features: {
    feature_property_search: true, feature_property_listing: true, feature_tax_advice: false, feature_loan_eligibility: true,
    feature_scam_check: true, feature_document_verification: true, feature_property_audit: true, feature_talk_to_agent: true,
    feature_deal_lock: false, feature_voice_messages: false, feature_follow_up_automation: true, feature_auto_assign: true,
  },
  overrides: ["feature_voice_messages"],
  allowed_keys: [
    "feature_auto_assign", "feature_deal_lock", "feature_document_verification", "feature_follow_up_automation", "feature_loan_eligibility",
    "feature_property_audit", "feature_property_listing", "feature_property_search", "feature_scam_check", "feature_talk_to_agent",
    "feature_tax_advice", "feature_voice_messages",
  ],
  platform_only_keys: ["feature_deal_lock"],
};

function mockConfig(get?: () => Response) {
  const sent: Array<[string, unknown]> = [];
  const current = structuredClone(CONFIG);
  server.use(
    http.get(apiUrl("/organizations/me/config/"), () => (get ? get() : HttpResponse.json(current))),
    http.patch(apiUrl("/organizations/me/config/"), async ({ request }) => {
      const body = (await request.json()) as Record<string, boolean>;
      sent.push(["patch", body]);
      for (const [k, v] of Object.entries(body)) {
        current.features[k] = v;
        if (!current.overrides.includes(k)) current.overrides.push(k);
      }
      return HttpResponse.json({ features: current.features });
    }),
    http.delete(apiUrl("/organizations/me/config/:key/"), ({ params }) => {
      sent.push(["delete", params.key]);
      current.overrides = current.overrides.filter((k) => k !== params.key);
      return HttpResponse.json({ detail: "reset" });
    }),
  );
  return sent;
}

describe("Features", () => {
  it("orders client-facing features first", () => {
    expect(orderedFeatureKeys(CONFIG).slice(0, 3)).toEqual(["feature_property_search", "feature_property_listing", "feature_talk_to_agent"]);
  });

  it("switches save at once, reset goes back to the default, and the session (flags → capabilities) is refreshed", async () => {
    holdSession();
    const sent = mockConfig();
    const { container, queryClient } = page(<FeaturesPage orgId={TEST_ORG_ID} />);
    const search = await screen.findByRole("switch", { name: /Property search/ });
    expect(search).toHaveAttribute("aria-checked", "true");
    expect(await axe(container)).toHaveNoViolations();

    fireEvent.click(search);
    await screen.findByText("Property search turned off");
    expect(sent).toEqual([["patch", { feature_property_search: false }]]);
    // The workspace layout observes the session, so invalidating it refetches the flags there.
    await waitFor(() => expect(queryClient.getQueryState(SESSION_QUERY_KEY)?.isInvalidated).toBe(true));

    const voice = screen.getByRole("switch", { name: /Voice messages/ }).closest("li") as HTMLElement;
    expect(within(voice).getByText("Your setting")).toBeInTheDocument();
    fireEvent.click(within(voice).getByRole("button", { name: /Use RealTron's default for Voice messages/ }));
    await screen.findByText("Voice messages follows RealTron's default again");
    expect(sent[sent.length - 1]).toEqual(["delete", "feature_voice_messages"]);
  });

  it("a platform-only feature that is off can't be switched on", async () => {
    mockConfig();
    page(<FeaturesPage orgId={TEST_ORG_ID} />);
    const deal = await screen.findByRole("switch", { name: /Deal lock/ });
    expect(deal).toBeDisabled();
    expect(screen.getByText("Set by RealTron")).toBeInTheDocument();
  });

  it("refused (403): explained", async () => {
    mockConfig(() => HttpResponse.json(null, { status: 403 }));
    page(<FeaturesPage orgId={TEST_ORG_ID} />, as("owner", "client"));
    expect(await screen.findByText("Only owners and admins can change this")).toBeInTheDocument();
  });
});

/* ── Hub ────────────────────────────────────────────────────────────────── */

describe("Settings hub (FE-ORG-002)", () => {
  it("owner: profile, branding and features open in /w; the rest stays on the old page", async () => {
    const { container } = renderWithProviders(<SettingsPage orgId={TEST_ORG_ID} />, { session: as("owner"), orgId: TEST_ORG_ID });
    expect(screen.getByRole("link", { name: /Organization profile/ })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/settings/profile`);
    expect(screen.getByRole("link", { name: /Branding/ })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/settings/branding`);
    expect(screen.getByRole("link", { name: /^Features/ })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/settings/features`);
    expect(screen.getByRole("link", { name: /Plan, payments, team and notifications/ })).toHaveAttribute("href", "/organization/settings");
    expect(await axe(container)).toHaveNoViolations();
  });
});
