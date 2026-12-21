/**
 * Public user manuals for `/docs` (UX-DOC-002). Source: `docs/user-manuals/*.md`.
 *
 * Only files directly in that folder whose front-matter says `visibility: public` are served. The
 * `internal/` folder is never read, so internal guides (moderators, platform admins) can't leak even
 * if their front-matter is wrong. Pages are generated at build time.
 */
import fs from "node:fs";
import path from "node:path";
import { Marked, type Tokens } from "marked";

/** Display order of categories; a manual with an unknown category goes last. */
export const CATEGORIES = ["getting-started", "clients", "owners", "professionals", "support"] as const;
export type Category = (typeof CATEGORIES)[number];

export type ManualMeta = {
  slug: string;
  title: string;
  description: string;
  audience: string;
  category: Category;
  order: number;
  updated: string;
};

export type TocItem = { id: string; text: string; level: 2 | 3 };

export type Manual = ManualMeta & { html: string; toc: TocItem[] };

export type SearchEntry = { slug: string; manual: string; id: string; heading: string; text: string };

/** `USER_GUIDE.md` → `user-guide`. */
export function slugForFile(file: string): string {
  return file.replace(/\.md$/i, "").toLowerCase().replace(/_/g, "-");
}

/** Heading anchors, the same way GitHub makes them, so links in the Markdown work on both. */
export function headingId(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\- _]/gu, "")
    .replace(/ /g, "-");
}

/** Simple `key: value` front-matter. Returns null when the file has none. */
export function parseFrontMatter(source: string): { data: Record<string, string>; body: string } | null {
  const match = /^---\n([\s\S]*?)\n---\n?/.exec(source);
  if (!match) return null;
  const data: Record<string, string> = {};
  for (const line of match[1].split("\n")) {
    const i = line.indexOf(":");
    if (i > 0) data[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return { data, body: source.slice(match[0].length) };
}

function toMeta(file: string, data: Record<string, string>): ManualMeta | null {
  if (data.visibility !== "public" || !data.title) return null;
  const category = (CATEGORIES as readonly string[]).includes(data.category) ? (data.category as Category) : "support";
  return {
    slug: slugForFile(file),
    title: data.title,
    description: data.description ?? "",
    audience: data.audience ?? "",
    category,
    order: Number(data.order) || 99,
    updated: data.updated ?? "",
  };
}

type Source = { meta: ManualMeta; body: string };

/**
 * The folder is written out in full at each call so the build traces only `docs/user-manuals`, not
 * the whole project (tests point `process.cwd()` at a fixture).
 */
function readSources(): Source[] {
  if (!fs.existsSync(path.join(process.cwd(), "docs", "user-manuals"))) return [];
  const sources: Source[] = [];
  for (const entry of fs.readdirSync(path.join(process.cwd(), "docs", "user-manuals"), { withFileTypes: true })) {
    if (!entry.isFile() || !entry.name.toLowerCase().endsWith(".md")) continue;
    const parsed = parseFrontMatter(fs.readFileSync(path.join(process.cwd(), "docs", "user-manuals", entry.name), "utf8"));
    const meta = parsed && toMeta(entry.name, parsed.data);
    if (meta) sources.push({ meta, body: parsed.body });
  }
  return sources.sort(
    (a, b) =>
      CATEGORIES.indexOf(a.meta.category) - CATEGORIES.indexOf(b.meta.category) ||
      a.meta.order - b.meta.order ||
      a.meta.title.localeCompare(b.meta.title),
  );
}

/** Public manuals in reading order (category, then `order`). */
export function listManuals(): ManualMeta[] {
  return readSources().map((s) => s.meta);
}

function escapeHtml(text: string): string {
  return text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** `AGENT_GUIDE.md#viewings` → `/docs/agent-guide#viewings`; links to unpublished files lose their link. */
function rewriteHref(href: string, published: Set<string>): string | null {
  if (/^(https?:|mailto:|#)/i.test(href)) return href;
  const [file, anchor] = href.split("#");
  if (!file.toLowerCase().endsWith(".md") || file.includes("/")) return null;
  const slug = slugForFile(file);
  if (!published.has(slug)) return null;
  return `/docs/${slug}${anchor ? `#${anchor}` : ""}`;
}

/** Plain text of inline Markdown (for the search index and heading ids). */
function plain(markdown: string): string {
  return markdown
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1")
    .replace(/[*_`>|]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * The screenshot in the reader's language when one was taken (`public/help-images/{locale}/`), else
 * the English one. Only the pictures change: the manuals themselves are English for now.
 */
export function localizedShot(href: string, locale: string): string {
  const name = /^\/help-images\/([a-z0-9-]+\.png)$/.exec(href)?.[1];
  if (!name || locale === "en" || !/^[a-z]{2}$/.test(locale)) return href;
  return fs.existsSync(path.join(process.cwd(), "public", "help-images", locale, name)) ? `/help-images/${locale}/${name}` : href;
}

function render(body: string, published: Set<string>, locale: string): { html: string; toc: TocItem[] } {
  const toc: TocItem[] = [];
  const seen = new Map<string, number>();
  const marked = new Marked({ gfm: true });
  marked.use({
    renderer: {
      heading(this: { parser: { parseInline: (t: Tokens.Generic[]) => string } }, token: Tokens.Heading) {
        const inner = this.parser.parseInline(token.tokens);
        const base = headingId(plain(token.text));
        const count = seen.get(base) ?? 0;
        seen.set(base, count + 1);
        const id = count ? `${base}-${count}` : base;
        if (token.depth === 2 || token.depth === 3) toc.push({ id, text: plain(token.text), level: token.depth });
        return `<h${token.depth} id="${id}">${inner}</h${token.depth}>\n`;
      },
      link(this: { parser: { parseInline: (t: Tokens.Generic[]) => string } }, token: Tokens.Link) {
        const inner = this.parser.parseInline(token.tokens);
        const href = rewriteHref(token.href, published);
        if (href === null) return inner;
        const external = /^https?:/i.test(href);
        return `<a href="${escapeHtml(href)}"${external ? ' rel="noopener noreferrer" target="_blank"' : ""}>${inner}</a>`;
      },
      // Raw HTML in a manual is shown as text, never rendered.
      html(token: Tokens.HTML | Tokens.Tag) {
        return escapeHtml(token.text);
      },
      // Screenshots (UX-QA-001): the alt text is also shown as the caption, so "(sample data)" is visible.
      // Spans, not figure, because marked wraps a lone image in a paragraph.
      image(token: Tokens.Image) {
        const alt = escapeHtml(token.text);
        return `<span class="docs-shot"><img src="${escapeHtml(localizedShot(token.href, locale))}" alt="${alt}" loading="lazy" width="1440" height="900" /><span class="docs-shot-caption" aria-hidden="true">${alt}</span></span>`;
      },
      table(this: { parser: unknown }, token: Tokens.Table) {
        // Wide tables scroll inside their own box instead of widening the page.
        const header = token.header.map((cell) => `<th scope="col">${marked.parseInline(cell.text) as string}</th>`).join("");
        const rows = token.rows
          .map((row) => `<tr>${row.map((cell) => `<td>${marked.parseInline(cell.text) as string}</td>`).join("")}</tr>`)
          .join("");
        return `<div class="docs-table" tabindex="0" role="region" aria-label="Table"><table><thead><tr>${header}</tr></thead><tbody>${rows}</tbody></table></div>\n`;
      },
    },
  });
  // The page shows the title itself, so the Markdown's own top heading is dropped.
  const html = marked.parse(body.replace(/^\s*# .*\n/, ""), { async: false }) as string;
  return { html, toc };
}

/** One public manual, rendered. `null` when it doesn't exist or isn't public. */
export function getManual(slug: string, locale = "en"): Manual | null {
  const sources = readSources();
  const source = sources.find((s) => s.meta.slug === slug);
  if (!source) return null;
  const { html, toc } = render(source.body, new Set(sources.map((s) => s.meta.slug)), locale);
  return { ...source.meta, html, toc };
}

/** Section-level search entries for every public manual. */
export function buildSearchIndex(): SearchEntry[] {
  const entries: SearchEntry[] = [];
  for (const { meta, body } of readSources()) {
    const seen = new Map<string, number>();
    let current: SearchEntry = { slug: meta.slug, manual: meta.title, id: "", heading: meta.title, text: meta.description };
    const flush = () => {
      if (current.text.trim() || current.id) entries.push({ ...current, text: current.text.replace(/\s+/g, " ").trim().slice(0, 2000) });
    };
    for (const line of body.split("\n")) {
      const h = /^(#{1,6})\s+(.*)$/.exec(line);
      if (h) {
        const text = plain(h[2]);
        const base = headingId(text);
        const count = seen.get(base) ?? 0;
        seen.set(base, count + 1);
        if (h[1].length === 1) continue;
        flush();
        current = { slug: meta.slug, manual: meta.title, id: count ? `${base}-${count}` : base, heading: text, text: "" };
      } else if (!/^\s*\|?\s*-{3,}/.test(line)) {
        current.text += ` ${plain(line.replace(/^\s*(?:[-*]|\d+\.)\s+/, ""))}`;
      }
    }
    flush();
  }
  return entries;
}

/** Previous and next manuals in reading order. */
export function neighbours(slug: string): { prev: ManualMeta | null; next: ManualMeta | null } {
  const all = listManuals();
  const i = all.findIndex((m) => m.slug === slug);
  return { prev: i > 0 ? all[i - 1] : null, next: i >= 0 && i < all.length - 1 ? all[i + 1] : null };
}
