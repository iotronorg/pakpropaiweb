/**
 * FE-AI-002 Knowledge base (SCR-ORG-121), against `pakpropai@38f8bf6` `apps/ai/knowledge_views.py`.
 */
import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { axe } from "jest-axe";
import { http, HttpResponse } from "msw";
import { ToastProvider } from "@/components/ui/Toast";
import { KnowledgePage } from "@/features/knowledge";
import { checkKnowledge, isPreparing, knowledgeBody, newSource, type KnowledgeInput } from "@/features/knowledge/api";
import type { OrgRole } from "@/lib/session/types";
import { TEST_ORG_ID, makeSession } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";

setupMswServer();
beforeAll(() => {
  Element.prototype.hasPointerCapture = jest.fn(() => false);
  Element.prototype.releasePointerCapture = jest.fn();
  Element.prototype.scrollIntoView = jest.fn();
});

const LIMITS = { max_sources: 50, max_passages: 2000, max_chars_per_source: 40, max_pdf_pages: 300, max_pdf_bytes: 200 };
const FAQ = { source: "buyer-faq", market: "PK", title: "Buyer FAQ", language: "en", version: 3, effective_date: "2026-01-01", review_by: "2026-06-30", passages: 2, embedded: 2, updated_at: "2026-12-01T10:00:00Z" };
const NOTES = { ...FAQ, source: "notes", title: "Skyline notes", effective_date: null, review_by: null, embedded: 0 };

function show(role: OrgRole = "owner", rows: object[] = [FAQ, NOTES], limits = LIMITS) {
  const posted: Array<Record<string, unknown>> = [];
  const deleted: string[] = [];
  server.use(
    http.get(apiUrl("/ai/knowledge/"), () => HttpResponse.json({ results: rows, limits })),
    http.get(apiUrl("/ai/knowledge/buyer-faq/"), () =>
      HttpResponse.json({ results: [FAQ], passages: [{ market: "PK", position: 0, section: "Fees", content: "The booking fee is 5%.", embedded: true }] }),
    ),
    http.post(apiUrl("/ai/knowledge/"), async ({ request }) => {
      posted.push((await request.json()) as Record<string, unknown>);
      return HttpResponse.json({}, { status: 201 });
    }),
    http.delete(apiUrl("/ai/knowledge/:source/"), ({ request }) => {
      deleted.push(new URL(request.url).pathname.split("/").at(-2) + new URL(request.url).search);
      return new HttpResponse(null, { status: 204 });
    }),
  );
  const view = renderWithProviders(<ToastProvider><KnowledgePage orgId={TEST_ORG_ID} /></ToastProvider>, {
    session: { ...makeSession({ account: "developer", role }), timeZone: "Asia/Karachi" },
    orgId: TEST_ORG_ID,
  });
  return { ...view, posted, deleted };
}

const input = (p: Partial<KnowledgeInput>): KnowledgeInput => ({ title: "T", mode: "text", text: "x", file: null, language: "en", reviewBy: "", ...p });

describe("helpers", () => {
  it("a new document's key comes from its title and never replaces another", () => {
    expect(newSource("Résidence Skyline: FAQ!", [])).toBe("residence-skyline-faq");
    expect(newSource("Buyer FAQ", ["buyer-faq", "buyer-faq-2"])).toBe("buyer-faq-3");
    expect(newSource("Market. rules", [])).toBe("market-rules"); // "market." is reserved
    expect(newSource("عام سوالات", [], () => "abc123")).toBe("doc-abc123");
    expect(newSource("a".repeat(200), []).length).toBeLessThanOrEqual(100);
  });
  it("checks what is sent as the backend does", () => {
    const file = (name: string, text = "x") => new File([text], name);
    expect(checkKnowledge(input({ title: " ", text: " " }), LIMITS)).toEqual({ title: "required", text: "required" });
    expect(checkKnowledge(input({ text: "😀".repeat(40) }), LIMITS)).toEqual({});
    expect(checkKnowledge(input({ text: "x".repeat(41) }), LIMITS)).toEqual({ text: "tooLong" });
    expect(checkKnowledge(input({ mode: "file" }), LIMITS)).toEqual({ file: "required" });
    expect(checkKnowledge(input({ mode: "file", file: file("a.docx") }), LIMITS)).toEqual({ file: "fileType" });
    expect(checkKnowledge(input({ mode: "file", file: file("a.txt", "") }), LIMITS)).toEqual({ file: "fileEmpty" });
    expect(checkKnowledge(input({ mode: "file", file: file("a.txt", "x".repeat(161)) }), LIMITS)).toEqual({ file: "fileSize" });
    expect(checkKnowledge(input({ mode: "file", file: file("A.PDF", "x".repeat(161)) }), LIMITS)).toEqual({});
    expect(checkKnowledge(input({ mode: "file", file: file("A.PDF", "x".repeat(201)) }), LIMITS)).toEqual({ file: "fileSize" });
  });
  it("replacing keeps the key, market and start date; only what is chosen is sent", () => {
    expect(knowledgeBody(input({ reviewBy: "2027-01-01" }), "buyer-faq", FAQ)).toEqual({ source: "buyer-faq", title: "T", language: "en", text: "x", review_by: "2027-01-01", market: "PK", source_version: 4, effective_date: "2026-01-01" });
    const f = new File(["x"], "a.md");
    expect(knowledgeBody(input({ mode: "file", file: f, text: "left over" }), "t", null)).toEqual({ source: "t", title: "T", language: "en", file: f });
  });
  it("is being prepared only just after saving", () => {
    const at = Date.parse(NOTES.updated_at);
    expect(isPreparing(NOTES, at + 1000)).toBe(true);
    expect(isPreparing(NOTES, at + 3_600_000)).toBe(false);
    expect(isPreparing(FAQ, at)).toBe(false);
  });
});

describe("Knowledge base page", () => {
  it("shows the documents, their state and the limits; opens the passages", async () => {
    const { container } = show();
    expect((await screen.findAllByRole("button", { name: "Buyer FAQ" })).length).toBeGreaterThan(0);
    expect(screen.getByText("2 of 50 documents · 4 of 2,000 passages")).toBeInTheDocument();
    expect(screen.getAllByText("May be outdated").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Found by exact words only").length).toBeGreaterThan(0);
    expect(await axe(container)).toHaveNoViolations();
    fireEvent.click(screen.getAllByRole("button", { name: "Buyer FAQ" })[0]);
    const sheet = await screen.findByRole("dialog", { name: "Buyer FAQ" });
    expect(await within(sheet).findByText("The booking fee is 5%.")).toBeInTheDocument();
    expect(await axe(sheet)).toHaveNoViolations();
  });

  it.each(["viewer", "agent", "team_manager"] as OrgRole[])("is refused to a %s without asking the backend", async (role) => {
    show(role);
    expect(await screen.findByRole("heading", { level: 1, name: "The knowledge base isn't available to you" })).toBeInTheDocument();
  });

  it("adds a document, checking it first", async () => {
    const { posted } = show("org_admin");
    fireEvent.click(await screen.findByRole("button", { name: "Add document" }));
    const dialog = await screen.findByRole("dialog", { name: "Add a document" });
    const save = within(dialog).getByRole("button", { name: "Add document" });
    fireEvent.click(save);
    expect(await within(dialog).findAllByText("Required.")).toHaveLength(2);
    expect(within(dialog).getByLabelText(/Title/)).toHaveFocus();
    expect(await axe(dialog)).toHaveNoViolations();
    expect(posted).toHaveLength(0);
    fireEvent.change(within(dialog).getByLabelText(/Title/), { target: { value: " buyer faq" } });
    fireEvent.click(save);
    expect(await within(dialog).findByText(/already have a document with this title/)).toBeInTheDocument();
    fireEvent.change(within(dialog).getByLabelText(/Title/), { target: { value: "Buyer: FAQ" } });
    fireEvent.change(within(dialog).getByRole("textbox", { name: /^Text/ }), { target: { value: "# Fees\n5%" } });
    fireEvent.click(save);
    // The key is taken: the new document gets its own key instead of replacing the other.
    await waitFor(() => expect(posted).toEqual([{ source: "buyer-faq-2", title: "Buyer: FAQ", language: "en", text: "# Fees\n5%" }]));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("replaces a document, and shows the backend's reason under the field", async () => {
    show();
    server.use(http.post(apiUrl("/ai/knowledge/"), () => HttpResponse.json({ error_info: { status: 400, code: "validation_error", message: "Invalid input.", fields: { text: ["This splits into too many passages."] } } }, { status: 400 }), { once: true }));
    fireEvent.click((await screen.findAllByRole("button", { name: "Replace Buyer FAQ" }))[0]);
    const dialog = await screen.findByRole("dialog", { name: "Replace a document" });
    expect(within(dialog).getByLabelText(/Title/)).toHaveValue("Buyer FAQ");
    fireEvent.change(within(dialog).getByRole("textbox", { name: /^Text/ }), { target: { value: "new" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Replace document" }));
    expect(await within(dialog).findByText("This splits into too many passages.")).toBeInTheDocument();
  });

  it.each([
    ["no_text_layer", /it may be a scan/],
    ["encrypted", /locked with a password/],
    ["too_many_pages", /more than 300 pages/],
    ["not_a_pdf", /isn't a real PDF/],
    ["something_new", /The backend's words/],
  ])("says why a file was refused: %s (FBG-166)", async (code, text) => {
    show();
    server.use(http.post(apiUrl("/ai/knowledge/"), () => HttpResponse.json({ error_info: { status: 400, code: "validation_error", message: "Invalid input.", fields: { file: ["The backend's words"] }, field_codes: { file: code } } }, { status: 400 })));
    fireEvent.click(await screen.findByRole("button", { name: "Add document" }));
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText(/Title/), { target: { value: "Scan" } });
    fireEvent.click(within(dialog).getByRole("radio", { name: "Upload a file" }));
    fireEvent.change(within(dialog).getByLabelText(/^File/), { target: { files: [new File(["%PDF"], "a.pdf")] } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Add document" }));
    expect(await within(dialog).findByText(text)).toBeInTheDocument();
  });

  it.each([
    [409, { detail: "x", code: "knowledge_region_unsupported" }, /keeps its data in its own region/],
    [429, { detail: "x" }, /Too many documents saved/],
  ])("explains a %s", async (status, body, text) => {
    show();
    server.use(http.post(apiUrl("/ai/knowledge/"), () => HttpResponse.json(body, { status })));
    fireEvent.click((await screen.findAllByRole("button", { name: "Replace Buyer FAQ" }))[0]);
    const dialog = await screen.findByRole("dialog");
    fireEvent.change(within(dialog).getByRole("textbox", { name: /^Text/ }), { target: { value: "new" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Replace document" }));
    expect(await within(dialog).findByText(text)).toBeInTheDocument();
  });

  it("deletes a document in its market; one already gone counts as deleted", async () => {
    const { deleted } = show();
    const ask = async (name: string) => {
      fireEvent.click((await screen.findAllByRole("button", { name: `Delete ${name}` }))[0]);
      const dialog = await screen.findByRole("dialog", { name: "Delete this document?" });
      expect(dialog).toHaveTextContent(name);
      fireEvent.click(within(dialog).getByRole("button", { name: "Delete" }));
      await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    };
    await ask("Buyer FAQ");
    await waitFor(() => expect(screen.getByRole("heading", { level: 1 })).toHaveFocus());
    expect(deleted).toEqual(["buyer-faq?market=PK"]);
    server.use(http.delete(apiUrl("/ai/knowledge/:source/"), () => apiError(404, "not_found", "No such knowledge source.")));
    await ask("Skyline notes");
  });

  it("no more documents when full; an empty list invites one", async () => {
    const full = show("owner", [FAQ], { ...LIMITS, max_sources: 1 });
    expect(await screen.findByText(/Your knowledge base is full/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add document" })).toBeDisabled();
    full.unmount();
    show("owner", []);
    expect(await screen.findByText("No documents yet")).toBeInTheDocument();
  });
});
