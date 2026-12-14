/**
 * The two places `/docs` writes HTML itself (UX-DOC-002), reviewed together:
 * - the manual body: produced by `getManual` from the repository's own Markdown, where every raw HTML
 *   block or inline tag is escaped and only links to public manuals or http(s)/mailto survive;
 * - structured data: JSON with `<` escaped, so it can't close the script element.
 */
export function ManualBody({ html }: { html: string }) {
  // eslint-disable-next-line no-restricted-syntax -- reviewed: Markdown rendered with raw HTML escaped (manuals.ts)
  return <div className="docs-prose" dangerouslySetInnerHTML={{ __html: html }} />;
}

export function JsonLd({ data }: { data: unknown }) {
  // eslint-disable-next-line no-restricted-syntax -- reviewed: JSON with "<" escaped, not executable
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
