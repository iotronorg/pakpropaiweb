"use client";

/** Search across the public manuals (UX-DOC-002). The index is fetched on first use. */
import { useId, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { useTranslations } from "next-intl";
import type { SearchEntry } from "./manuals";

const MAX_RESULTS = 8;

/** Every word of the query must appear; headings count more than body text. */
export function searchManuals(index: SearchEntry[], query: string): SearchEntry[] {
  const words = query.toLowerCase().split(/\s+/).filter((w) => w.length > 1);
  if (!words.length) return [];
  return index
    .map((entry) => {
      const heading = `${entry.heading} ${entry.manual}`.toLowerCase();
      const text = entry.text.toLowerCase();
      let score = 0;
      for (const w of words) {
        if (heading.includes(w)) score += 3;
        else if (text.includes(w)) score += 1;
        else return null;
      }
      return { entry, score };
    })
    .filter((r): r is { entry: SearchEntry; score: number } => r !== null)
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_RESULTS)
    .map((r) => r.entry);
}

function snippet(text: string, query: string): string {
  const first = query.toLowerCase().split(/\s+/).find((w) => w.length > 1) ?? "";
  const at = Math.max(0, text.toLowerCase().indexOf(first) - 60);
  const part = text.slice(at, at + 160);
  return `${at > 0 ? "…" : ""}${part}${at + 160 < text.length ? "…" : ""}`;
}

export function DocsSearch() {
  const t = useTranslations("docs.search");
  const id = useId();
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState<SearchEntry[] | null>(null);
  const [failed, setFailed] = useState(false);
  const loading = useRef(false);

  function load() {
    if (index || loading.current) return;
    loading.current = true;
    // eslint-disable-next-line no-restricted-globals -- a static file of this site, not the backend API: no cookies or organization
    fetch(new URL("/docs/search-index", window.location.origin))
      .then((r) => (r.ok ? (r.json() as Promise<SearchEntry[]>) : Promise.reject(new Error(String(r.status)))))
      .then(setIndex)
      .catch(() => setFailed(true))
      .finally(() => {
        loading.current = false;
      });
  }

  const results = useMemo(() => (index ? searchManuals(index, query) : []), [index, query]);
  const active = query.trim().length > 1;

  return (
    <div role="search" className="w-full">
      <label htmlFor={id} className="sr-only">
        {t("label")}
      </label>
      <div className="relative">
        <Search aria-hidden className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-subtle" />
        <input
        id={id}
        type="search"
        value={query}
        onFocus={load}
        onChange={(e) => {
          load();
          setQuery(e.target.value);
        }}
        placeholder={t("placeholder")}
        autoComplete="off"
        aria-describedby={`${id}-status`}
          className="h-11 w-full rounded-control border border-default bg-surface ps-9 pe-3 text-sm text-default placeholder:text-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        />
      </div>
      <p id={`${id}-status`} aria-live="polite" className="sr-only">
        {active && index ? t("results", { count: results.length }) : ""}
      </p>
      {active && (
        <div className="mt-2 rounded-card border border-default bg-surface shadow-sm">
          {failed ? (
            <p className="p-4 text-sm text-muted">{t("failed")}</p>
          ) : !index ? (
            <p className="p-4 text-sm text-muted">{t("loading")}</p>
          ) : results.length === 0 ? (
            <p className="p-4 text-sm text-muted">{t("none", { query: query.trim() })}</p>
          ) : (
            <ul className="divide-y divide-default">
              {results.map((r) => (
                <li key={`${r.slug}#${r.id}`}>
                  <Link
                    href={`/docs/${r.slug}${r.id ? `#${r.id}` : ""}`}
                    className="block p-4 hover:bg-subtle focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-focus"
                  >
                    <span className="block text-xs text-subtle">{r.manual}</span>
                    <span className="block text-sm font-medium text-default">{r.heading}</span>
                    {r.text && <span className="mt-1 block text-sm text-muted">{snippet(r.text, query)}</span>}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
