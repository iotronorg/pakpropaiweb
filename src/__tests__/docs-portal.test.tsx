/**
 * Public user manuals (UX-DOC-002): only `visibility: public` files directly in docs/user-manuals are
 * served; internal guides never are; links, anchors and search work; raw HTML is escaped.
 */
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fireEvent, screen } from "@testing-library/react";
import { axe } from "jest-axe";
import { http, HttpResponse } from "msw";
import { buildSearchIndex, getManual, headingId, listManuals, neighbours, parseFrontMatter } from "@/features/docs/manuals";
import { DocsSearch, searchManuals } from "@/features/docs/DocsSearch";
import { renderWithProviders } from "@/test/render";
import { server, setupMswServer } from "@/test/server";

setupMswServer();

const PUBLIC = ["user-guide", "whatsapp-client-guide", "seller-guide", "organization-admin-guide", "manager-guide", "agent-guide", "viewer-guide", "faq"];

describe("manuals in the repository", () => {
  it("lists every public manual, in reading order, and nothing internal", () => {
    const slugs = listManuals().map((m) => m.slug);
    expect(slugs).toEqual(PUBLIC);
    expect(slugs).not.toContain("moderator-guide");
    expect(slugs).not.toContain("platform-admin-guide");
    expect(slugs).not.toContain("user-documentation-index");
  });

  it("never renders an internal guide, even by its slug", () => {
    expect(getManual("moderator-guide")).toBeNull();
    expect(getManual("platform-admin-guide")).toBeNull();
    expect(getManual("../internal/moderator-guide")).toBeNull();
  });

  it("every link between manuals resolves to a public page and an existing heading", () => {
    for (const slug of PUBLIC) {
      const manual = getManual(slug)!;
      for (const [, target, anchor] of manual.html.matchAll(/href="\/docs\/([a-z-]+)(?:#([^"]+))?"/g)) {
        expect(PUBLIC).toContain(target);
        if (anchor) expect(getManual(target)!.html).toContain(`id="${anchor}"`);
      }
      expect(manual.html).not.toMatch(/href="[^"]*\.md/);
      expect(manual.html).not.toContain("internal/");
    }
  });

  it("every screenshot exists, is captioned and is marked as sample data (UX-QA-001)", () => {
    let count = 0;
    for (const slug of PUBLIC) {
      const html = getManual(slug)!.html;
      for (const [, src, alt] of html.matchAll(/<img src="([^"]+)" alt="([^"]+)"/g)) {
        count += 1;
        expect(src).toMatch(/^\/help-images\/[a-z-]+\.png$/);
        expect([src, fs.existsSync(path.join(process.cwd(), "public", src))]).toEqual([src, true]);
        expect(alt).toMatch(/\(sample data\)$/);
        expect(html).toContain(`<span class="docs-shot-caption" aria-hidden="true">${alt}</span>`);
      }
    }
    expect(count).toBeGreaterThanOrEqual(18);
  });

  it("shows each screenshot in Arabic and Urdu when the reader uses them; the text stays English", () => {
    for (const locale of ["ar", "ur"]) {
      for (const slug of PUBLIC) {
        const english = getManual(slug)!.html;
        const html = getManual(slug, locale)!.html;
        const srcs = [...html.matchAll(/<img src="([^"]+)"/g)].map((m) => m[1]);
        for (const src of srcs) {
          expect(src).toMatch(new RegExp(`^/help-images/${locale}/[a-z-]+\\.png$`));
          expect([src, fs.existsSync(path.join(process.cwd(), "public", src))]).toEqual([src, true]);
        }
        expect(html.replace(new RegExp(`/help-images/${locale}/`, "g"), "/help-images/")).toBe(english);
      }
    }
    expect(getManual("agent-guide", "fr")!.html).toBe(getManual("agent-guide")!.html);
  });

  it("has a table of contents, a search index and neighbours", () => {
    const agent = getManual("agent-guide")!;
    expect(agent.toc.map((i) => i.text)).toContain("Viewings (Calendar)");
    const index = buildSearchIndex();
    expect(index.some((e) => e.slug === "agent-guide" && e.id === "viewings-calendar")).toBe(true);
    expect(index.every((e) => PUBLIC.includes(e.slug))).toBe(true);
    expect(neighbours("user-guide").prev).toBeNull();
    expect(neighbours("faq").next).toBeNull();
    expect(neighbours("agent-guide").prev?.slug).toBe("manager-guide");
  });
});

describe("rendering rules", () => {
  let root: string;
  let dir: string;
  beforeAll(() => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "manuals-"));
    dir = path.join(root, "docs", "user-manuals");
    fs.mkdirSync(path.join(dir, "internal"), { recursive: true });
    fs.writeFileSync(path.join(dir, "internal", "HIDDEN.md"), "---\ntitle: Hidden\nvisibility: public\n---\n# Hidden\n");
    const fm = (v: string, title: string) => `---\ntitle: ${title}\ndescription: d\ncategory: support\norder: 1\nvisibility: ${v}\nupdated: 2026-12-14\n---\n`;
    fs.writeFileSync(
      path.join(dir, "A_GUIDE.md"),
      fm("public", "A") +
        "# A\n\n## Get started (Setup guide)\n\n<script>alert(1)</script>\n\nSee [B](B_GUIDE.md#top) and [secret](SECRET.md) and [web](https://example.com).\n\n| x | y |\n|---|---|\n| 1 | [B](B_GUIDE.md) |\n\n## Get started (Setup guide)\n",
    );
    fs.writeFileSync(path.join(dir, "B_GUIDE.md"), fm("public", "B") + "# B\n\n## Top\n");
    fs.writeFileSync(path.join(dir, "SECRET.md"), fm("internal", "Secret") + "# Secret\n");
    fs.writeFileSync(path.join(dir, "NOTES.md"), "# No front-matter\n");
  });
  beforeEach(() => jest.spyOn(process, "cwd").mockReturnValue(root));
  afterEach(() => jest.restoreAllMocks());
  afterAll(() => fs.rmSync(root, { recursive: true, force: true }));

  it("serves only public files with front-matter, never anything in a sub-folder", () => {
    expect(listManuals().map((m) => m.slug)).toEqual(["a-guide", "b-guide"]);
    expect(getManual("secret")).toBeNull();
    expect(getManual("notes")).toBeNull();
    expect(getManual("hidden")).toBeNull();
  });

  it("escapes raw HTML, rewrites links, unlinks unpublished files and makes unique heading ids", () => {
    const { html, toc } = getManual("a-guide")!;
    expect(html).not.toContain("<script>");
    expect(html).toContain("&lt;script&gt;");
    expect(html).toContain('href="/docs/b-guide#top"');
    expect(html).not.toContain("SECRET");
    expect(html).toContain("secret");
    expect(html).toContain('rel="noopener noreferrer"');
    expect(html).toContain('<div class="docs-table"');
    expect(html).toContain('href="/docs/b-guide"');
    expect(html).not.toContain("<h1");
    expect(toc.map((i) => i.id)).toEqual(["get-started-setup-guide", "get-started-setup-guide-1"]);
  });

  it("parses front-matter and GitHub-style anchors", () => {
    expect(parseFrontMatter("no")).toBeNull();
    expect(parseFrontMatter("---\na: b: c\n---\nx")?.data.a).toBe("b: c");
    expect(headingId("The 24-hour WhatsApp window")).toBe("the-24-hour-whatsapp-window");
  });
});

describe("DocsSearch", () => {
  const index = [
    { slug: "agent-guide", manual: "Agent guide", id: "viewings-calendar", heading: "Viewings (Calendar)", text: "Set your viewing hours so clients can book." },
    { slug: "faq", manual: "FAQ", id: "", heading: "FAQ", text: "Viewing questions and other things." },
  ];

  it("ranks heading matches first and needs every word", () => {
    expect(searchManuals(index, "viewings").map((e) => e.slug)).toEqual(["agent-guide"]);
    expect(searchManuals(index, "viewing").map((e) => e.slug)).toEqual(["agent-guide", "faq"]);
    expect(searchManuals(index, "viewing nothing")).toEqual([]);
    expect(searchManuals(index, " ")).toEqual([]);
  });

  it("loads the index on first use and links to the section", async () => {
    server.use(http.get("*/docs/search-index", () => HttpResponse.json(index)));
    const { container } = renderWithProviders(<DocsSearch />);
    const box = screen.getByRole("searchbox", { name: "Search the guides" });
    fireEvent.focus(box);
    fireEvent.change(box, { target: { value: "viewing hours" } });
    const link = await screen.findByRole("link", { name: /Viewings \(Calendar\)/ });
    expect(link).toHaveAttribute("href", "/docs/agent-guide#viewings-calendar");
    expect(await axe(container)).toHaveNoViolations();
    fireEvent.change(box, { target: { value: "zzz" } });
    expect(await screen.findByText("Nothing found for “zzz”.")).toBeInTheDocument();
  });

  it("says so when the index can't be loaded", async () => {
    server.use(http.get("*/docs/search-index", () => new HttpResponse(null, { status: 500 })));
    renderWithProviders(<DocsSearch />);
    const box = screen.getByRole("searchbox");
    fireEvent.change(box, { target: { value: "viewing" } });
    expect(await screen.findByText("Search isn't available right now.")).toBeInTheDocument();
  });
});
