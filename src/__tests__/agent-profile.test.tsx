/** FE-ORG-007 My agent profile against backend shapes (pakpropai@6b40a04 apps/agents/views.py AgentMeView, AgentAvailabilityView). */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ToastProvider } from "@/components/ui/Toast";
import { AgentProfilePage } from "@/features/agent-profile";
import { diff, problems, toDraft, type AgentMe } from "@/features/agent-profile/api";
import type { OrgRole, Session } from "@/lib/session/types";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";
import { TEST_ORG_ID, makeSession } from "@/test/fixtures";

jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: jest.fn(), push: jest.fn() }),
  usePathname: () => "/w/org/profile",
  useSearchParams: () => new URLSearchParams(),
}));

setupMswServer();

const agent = (extra: Partial<AgentMe> = {}): AgentMe => ({
  id: 7, name: "Sara Agent", agent_type: "individual", employment_type: "internal", phone: "+971501112222", whatsapp_number: "", email: "sara@example.com",
  company_name: "", designation: "Consultant", bio: "Ten years in Dubai.", specializations: ["residential_buy"], cities: ["Dubai"], areas: ["Marina"],
  primary_city: "Dubai", license_number: "", is_verified: true, is_active: true, is_featured: false, availability_status: "available",
  registration_status: "approved", rejection_reason: "", organization: TEST_ORG_ID, organization_name: "Acme Realty", profile_photo: null,
  joined_at: "2026-01-15T09:00:00Z", ...extra,
});

function serve(a: AgentMe | null) {
  const patches: unknown[] = [];
  const statuses: unknown[] = [];
  let current = a;
  server.use(
    http.get(apiUrl("/agents/me/"), () => (current ? HttpResponse.json(current) : apiError(404, "not_found", "No agent profile linked to this account."))),
    http.patch(apiUrl("/agents/me/"), async ({ request }) => {
      const type = request.headers.get("content-type") ?? "";
      if (type.startsWith("multipart/")) {
        const form = await request.formData();
        patches.push({ photo: form.has("profile_photo") });
        current = { ...current!, profile_photo: "/media/agents/7/photo.webp" };
      } else {
        const body = (await request.json()) as Partial<AgentMe>;
        patches.push(body);
        current = { ...current!, ...body };
      }
      return HttpResponse.json(current);
    }),
    http.patch(apiUrl("/agents/me/availability/"), async ({ request }) => {
      const body = (await request.json()) as { availability_status: string };
      statuses.push(body);
      return HttpResponse.json(body);
    }),
  );
  return { patches, statuses };
}

function session(role: OrgRole, market?: string): Session {
  const s = makeSession({ role, account: role === "agent" ? "agent" : "developer", agentProfile: true });
  if (market) s.memberships[0]!.organization.market = market;
  return s;
}
const open = (role: OrgRole = "agent", market?: string, s?: Session) =>
  renderWithProviders(
    <ToastProvider>
      <AgentProfilePage orgId={TEST_ORG_ID} />
    </ToastProvider>,
    { session: s ?? session(role, market), orgId: TEST_ORG_ID },
  );

describe("agent profile", () => {
  it("shows what the organization set, read-only, and is accessible", async () => {
    serve(agent({ is_featured: true, is_active: false }));
    const { container } = open();
    expect(await screen.findByDisplayValue("Sara Agent")).toBeInTheDocument();
    expect(screen.getByText("Verified")).toBeInTheDocument();
    expect(screen.getByText("Featured")).toBeInTheDocument();
    expect(screen.getByText("Not receiving leads")).toBeInTheDocument();
    expect(screen.getByText("Acme Realty")).toBeInTheDocument();
    expect(screen.getByText("Employee")).toBeInTheDocument();
    expect(screen.getByDisplayValue("+971501112222")).toHaveAttribute("readonly");
    expect(screen.getByRole("link", { name: "Viewing hours" })).toHaveAttribute("href", `/w/${TEST_ORG_ID}/availability`);
    expect(screen.getByRole("link", { name: "Password and notifications" })).toHaveAttribute("href", "/account");
    expect(await axe(container)).toHaveNoViolations();
  });

  it("says why when the application was declined", async () => {
    serve(agent({ registration_status: "rejected", rejection_reason: "Licence expired", is_verified: false }));
    open();
    expect(await screen.findByText("Application declined")).toBeInTheDocument();
    expect(screen.getByText("Licence expired")).toBeInTheDocument();
    expect(screen.getByText("Not verified")).toBeInTheDocument();
  });

  it("explains an account without an agent profile", async () => {
    serve(null);
    open("owner");
    expect(await screen.findByText("No agent profile")).toBeInTheDocument();
  });

  it("is not offered to viewers (no request made)", async () => {
    let asked = false;
    server.use(http.get(apiUrl("/agents/me/"), () => ((asked = true), HttpResponse.json(agent()))));
    open("viewer");
    expect(screen.getByText("No agent profile")).toBeInTheDocument();
    await new Promise((r) => setTimeout(r, 50));
    expect(asked).toBe(false);
  });

  it("saves only what changed, lists included", async () => {
    const { patches } = serve(agent());
    open();
    const name = await screen.findByDisplayValue("Sara Agent");
    expect(screen.getByText("All changes saved")).toBeInTheDocument();
    fireEvent.change(name, { target: { value: "  Sara   Khan " } });
    fireEvent.change(screen.getByLabelText("Cities", { selector: "input" }), { target: { value: "Abu Dhabi" } });
    fireEvent.click(screen.getByRole("button", { name: "Add to Cities" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove Marina" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Luxury" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Residential sales" }));
    expect(screen.getByText("You have unsaved changes")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Profile saved")).toBeInTheDocument();
    expect(patches).toEqual([{ name: "Sara Khan", cities: ["Dubai", "Abu Dhabi"], areas: [], specializations: ["luxury"] }]);
    expect(await screen.findByDisplayValue("Sara Khan")).toBeInTheDocument();
  });

  it("Enter in a place field adds it instead of saving", async () => {
    const { patches } = serve(agent());
    open();
    const areas = await screen.findByLabelText("Areas and communities", { selector: "input" });
    fireEvent.change(areas, { target: { value: "JLT" } });
    fireEvent.keyDown(areas, { key: "Enter" });
    const list = screen.getByRole("list", { name: "Areas and communities" });
    expect(within(list).getByText("JLT")).toBeInTheDocument();
    expect(patches).toEqual([]);
  });

  it("checks fields before saving and shows the backend's field errors", async () => {
    const { patches } = serve(agent());
    server.use(
      http.patch(apiUrl("/agents/me/"), () => apiError(400, "validation_error", "Invalid input.", { license_number: ["Not a valid BRN."] })),
    );
    open();
    const name = await screen.findByDisplayValue("Sara Agent");
    fireEvent.change(name, { target: { value: " " } });
    fireEvent.change(screen.getByLabelText(/WhatsApp number/), { target: { value: "0501234" } });
    expect(screen.getByText("Required.")).toBeInTheDocument();
    expect(screen.getByText(/Use the international format/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(patches).toEqual([]);

    fireEvent.change(name, { target: { value: "Sara" } });
    fireEvent.change(screen.getByLabelText(/WhatsApp number/), { target: { value: "+971 50 123 4567" } });
    fireEvent.change(screen.getByLabelText("Licence or registration number"), { target: { value: "x" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Not a valid BRN.")).toBeInTheDocument();
    expect(screen.queryByText("Couldn't save your profile")).not.toBeInTheDocument();
  });

  it("languages and years: names become codes, picks and removals are saved (FBG-157)", async () => {
    const { patches } = serve(agent({ languages: ["Urdu", "en"], years_experience: 4 }));
    open();
    const list = await screen.findByRole("list", { name: "Languages you speak" });
    expect(within(list).getAllByRole("listitem").map((li) => li.textContent)).toEqual(["Urdu", "English"]);
    expect(screen.getByText("All changes saved")).toBeInTheDocument(); // a stored name is not an edit
    fireEvent.click(screen.getByRole("combobox", { name: "Languages you speak" }));
    fireEvent.click(await screen.findByRole("option", { name: "Arabic" }));
    fireEvent.click(screen.getByRole("button", { name: "Remove English" }));
    const years = screen.getByLabelText("Years of experience");
    for (const bad of ["", "71", "3.5", "-1"]) {
      fireEvent.change(years, { target: { value: bad } });
      expect(screen.getByText("Whole years, 0 to 70.")).toBeInTheDocument();
    }
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(patches).toEqual([]);
    fireEvent.change(years, { target: { value: "12" } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Profile saved")).toBeInTheDocument();
    expect(patches).toEqual([{ languages: ["ur", "ar"], years_experience: 12 }]);
  });

  it("a language the backend doesn't know is explained; ten at most", async () => {
    serve(agent({ languages: ["Kashmiri", "ur", "ar", "pa", "ps", "sd", "hi", "fa", "fr", "es"], years_experience: 0 }));
    server.use(
      http.patch(apiUrl("/agents/me/"), () =>
        HttpResponse.json(
          { detail: "Invalid.", error_info: { status: 400, code: "validation_error", message: "Invalid.", fields: { languages: ['"Kashmiri" is not a language code'] }, field_codes: { languages: "invalid_language" } } },
          { status: 400 },
        ),
      ),
    );
    open();
    expect(await screen.findByRole("combobox", { name: "Languages you speak" })).toBeDisabled();
    expect(screen.getByText("At most 10 languages.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Remove Spanish" }));
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText(/isn't a language we know/)).toBeInTheDocument();
  });

  it("an older backend without these fields: the card isn't shown", async () => {
    serve(agent());
    open();
    await screen.findByDisplayValue("Sara Agent");
    expect(screen.queryByText("Languages and experience")).not.toBeInTheDocument();
  });

  it("names the market's licence (BRN in the UAE)", async () => {
    serve(agent());
    open("agent", "AE");
    expect(await screen.findByLabelText("Broker Registration Number (BRN)")).toBeInTheDocument();
    expect(screen.getByText("Needed to publish")).toBeInTheDocument();
  });

  it("changes the status for new leads at once", async () => {
    const { statuses } = serve(agent());
    open();
    fireEvent.click(await screen.findByRole("radio", { name: /Busy/ }));
    expect(await screen.findByText("Status: Busy")).toBeInTheDocument();
    expect(statuses).toEqual([{ availability_status: "busy" }]);
    await waitFor(() => expect(screen.getByRole("radio", { name: /Busy/ })).toBeChecked());
  });

  it("falls back to the saved status when the change fails", async () => {
    serve(agent());
    server.use(http.patch(apiUrl("/agents/me/availability/"), () => apiError(500, "server_error", "Boom")));
    open();
    fireEvent.click(await screen.findByRole("radio", { name: /Busy/ }));
    expect(await screen.findByText("Couldn't change your status")).toBeInTheDocument();
    expect(screen.getByRole("radio", { name: /Available/ })).toBeChecked();
  });

  it("keeps unsaved edits when the status or photo changes", async () => {
    serve(agent());
    open();
    fireEvent.change(await screen.findByDisplayValue("Sara Agent"), { target: { value: "Sara K" } });
    fireEvent.click(screen.getByRole("radio", { name: /Offline/ }));
    expect(await screen.findByText("Status: Offline")).toBeInTheDocument();
    fireEvent.change(screen.getByTestId("photo-input"), { target: { files: [new File(["x"], "me.png", { type: "image/png" })] } });
    expect(await screen.findByText("Photo saved")).toBeInTheDocument();
    expect(screen.getByDisplayValue("Sara K")).toBeInTheDocument();
    expect(screen.getByText("You have unsaved changes")).toBeInTheDocument();
  });

  it("uploads a photo, refuses other files, and removes it after asking", async () => {
    const { patches } = serve(agent());
    open();
    await screen.findByDisplayValue("Sara Agent");
    const input = screen.getByTestId("photo-input");
    fireEvent.change(input, { target: { files: [new File(["x"], "cv.pdf", { type: "application/pdf" })] } });
    expect(screen.getByText("Choose a JPEG, PNG or WebP image.")).toBeInTheDocument();
    fireEvent.change(input, { target: { files: [new File(["x"], "me.png", { type: "image/png" })] } });
    expect(await screen.findByText("Photo saved")).toBeInTheDocument();
    expect(patches).toEqual([{ photo: true }]);
    expect(await screen.findByRole("img", { name: "Photo of Sara Agent" })).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Remove photo" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.click(within(dialog).getByRole("button", { name: "Remove photo" }));
    expect(await screen.findByText("Photo removed")).toBeInTheDocument();
    expect(patches[1]).toEqual({ profile_photo: null });
  });
});

describe("agent profile model", () => {
  it("sends a WhatsApp number without spaces and keeps the bio's line breaks", () => {
    const a = agent();
    const d = { ...toDraft(a), whatsapp_number: "+971 50-123 4567", bio: "Line one\nLine two " };
    expect(diff(a, d)).toEqual({ whatsapp_number: "+971501234567", bio: "Line one\nLine two" });
    expect(problems(d)).toEqual({});
    expect(problems({ ...d, email: "nope", designation: "x".repeat(101) })).toEqual({ email: "email", designation: "tooLong" });
  });
});
