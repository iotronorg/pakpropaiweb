/**
 * @jest-environment node
 *
 * FE-FOUND-016: message catalogue checks (FRONTEND_ARCHITECTURE §i18n).
 *  1. en, ur and ar have the same keys (translation-only extras are listed below);
 *  2. every message is valid ICU, plural/select have `other`, and each translation uses the same
 *     placeholders and rich-text tags as English — a renamed `{count}` or a lost `<link>` is a bug;
 *  3. every key the code asks for with a literal (`t("a.b")`) exists, and every template key
 *     (`` t(`blocked.${x}.title`) ``) matches at least one message.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { parse, TYPE, type MessageFormatElement } from "@formatjs/icu-messageformat-parser";
import en from "@/messages/en.json";
import ur from "@/messages/ur.json";
import ar from "@/messages/ar.json";

type Tree = { [k: string]: string | Tree };
const CATALOGUES: Record<string, Tree> = { en, ur, ar };

/**
 * Keys only translations carry. English shows the market's own attribute labels and choice words
 * (from `markets/{code}/`), so it needs no copy; Urdu and Arabic override them (ListingAttributes.tsx).
 */
const TRANSLATION_ONLY = [/^listings\.attributes\.labels\./, /^listings\.attributes\.values\.(?!common\.)/];

function flatten(tree: Tree, prefix = ""): Map<string, string> {
  const out = new Map<string, string>();
  for (const [k, v] of Object.entries(tree)) {
    if (typeof v === "string") out.set(prefix + k, v);
    else for (const [kk, vv] of flatten(v, `${prefix}${k}.`)) out.set(kk, vv);
  }
  return out;
}

const FLAT = Object.fromEntries(Object.entries(CATALOGUES).map(([l, t]) => [l, flatten(t)]));

/** Placeholder names and tag names a message uses, plus structural problems. */
function shape(ast: MessageFormatElement[], acc = { args: new Set<string>(), tags: new Set<string>(), problems: [] as string[] }) {
  for (const el of ast) {
    switch (el.type) {
      case TYPE.argument:
      case TYPE.number:
      case TYPE.date:
      case TYPE.time:
        acc.args.add(el.value);
        break;
      case TYPE.plural:
      case TYPE.select:
        acc.args.add(el.value);
        if (!el.options.other) acc.problems.push(`{${el.value}} has no "other" option`);
        for (const opt of Object.values(el.options)) shape(opt.value, acc);
        break;
      case TYPE.tag:
        acc.tags.add(el.value);
        shape(el.children, acc);
        break;
    }
  }
  return acc;
}

describe("message catalogues", () => {
  it("have the same keys in every language", () => {
    const enKeys = [...FLAT.en.keys()];
    for (const locale of ["ur", "ar"]) {
      const missing = enKeys.filter((k) => !FLAT[locale].has(k));
      const extra = [...FLAT[locale].keys()].filter((k) => !FLAT.en.has(k) && !TRANSLATION_ONLY.some((re) => re.test(k)));
      expect({ locale, missing, extra }).toEqual({ locale, missing: [], extra: [] });
    }
  });

  it("parse as ICU, with no empty messages", () => {
    const problems: string[] = [];
    for (const [locale, flat] of Object.entries(FLAT)) {
      for (const [key, msg] of flat) {
        if (!msg.trim()) problems.push(`${locale} ${key}: empty`);
        try {
          shape(parse(msg)).problems.forEach((p) => problems.push(`${locale} ${key}: ${p}`));
        } catch (e) {
          problems.push(`${locale} ${key}: ${(e as Error).message}`);
        }
      }
    }
    expect(problems).toEqual([]);
  });

  it("use the same placeholders and tags as English", () => {
    const problems: string[] = [];
    for (const [key, msg] of FLAT.en) {
      const want = shape(parse(msg));
      for (const locale of ["ur", "ar"]) {
        const other = FLAT[locale].get(key);
        if (other === undefined) continue;
        const got = shape(parse(other));
        const diff = (a: Set<string>, b: Set<string>) => [...a].filter((x) => !b.has(x));
        const lost = [...diff(want.args, got.args).map((a) => `{${a}}`), ...diff(want.tags, got.tags).map((t) => `<${t}>`)];
        const added = [...diff(got.args, want.args).map((a) => `{${a}}`), ...diff(got.tags, want.tags).map((t) => `<${t}>`)];
        if (lost.length || added.length) problems.push(`${locale} ${key}: missing ${lost.join(" ") || "—"}, unknown ${added.join(" ") || "—"}`);
      }
    }
    expect(problems).toEqual([]);
  });
});

// ── 3. keys used in the code ───────────────────────────────────────────────

const SRC = join(__dirname, "..");

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return name === "__tests__" || name === "test" ? [] : sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

const BINDING = /(?:const|let)\s+(\w+)\s*=\s*(?:await\s+)?(?:useTranslations|getTranslations)\(\s*(?:["'`]([\w.]+)["'`])?\s*\)/g;

type Use = { file: string; line: number; key: string; pattern?: RegExp };

function keysUsed(): Use[] {
  const uses: Use[] = [];
  for (const file of sourceFiles(SRC)) {
    const text = readFileSync(file, "utf8");
    const found = [...text.matchAll(BINDING)].map((m) => ({ name: m[1], ns: m[2] ?? "" as string | null, at: m.index! }));
    if (!found.length) continue;
    // A typed parameter with the same name (`(t: Msg) =>`, `{ t }: { t: T }`) shadows the translator:
    // its namespace is unknown here, so calls under it are not checked.
    const shadows = [...new Set(found.map((b) => b.name))].flatMap((name) =>
      [...text.matchAll(new RegExp(`(?<![\\w.])${name}\\s*:\\s*[A-Z(]`, "g"))].map((m) => ({ name, ns: null, at: m.index! })),
    );
    const bindings = [...found, ...shadows].sort((a, b) => a.at - b.at);
    const lineOf = (at: number) => text.slice(0, at).split("\n").length;
    for (const name of new Set(bindings.map((b) => b.name))) {
      // t("key") · t.rich("key") · t.markup("key") · t.raw("key") — not t.has(), which is a question.
      const call = new RegExp(`(?<![\\w.])${name}(?:\\.(?:rich|markup|raw))?\\(\\s*(?:"([\\w.-]+)"|'([\\w.-]+)'|\`([^\`]+)\`)`, "g");
      for (const m of text.matchAll(call)) {
        // The translator in scope is the nearest binding of this name above the call.
        const b = bindings.filter((x) => x.name === name && x.at < m.index!).at(-1);
        if (!b || b.ns === null) continue;
        const prefix = b.ns ? `${b.ns}.` : "";
        const literal = m[1] ?? m[2];
        if (literal !== undefined) {
          uses.push({ file: relative(SRC, file), line: lineOf(m.index!), key: prefix + literal });
        } else {
          const tpl = m[3];
          // `t.has(\`x.${k}\`) ? t(\`x.${k}\`) : fallback` — the message is optional by design.
          if (text.includes(`${name}.has(\`${tpl}\``)) continue;
          if (!/\$\{/.test(tpl)) {
            uses.push({ file: relative(SRC, file), line: lineOf(m.index!), key: prefix + tpl });
            continue;
          }
          const source = tpl
            .split(/\$\{[^}]*\}/)
            .map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
            .join("[^.]+");
          uses.push({ file: relative(SRC, file), line: lineOf(m.index!), key: prefix + tpl, pattern: new RegExp(`^${prefix.replace(/\./g, "\\.")}${source}$`) });
        }
      }
    }
  }
  return uses;
}

describe("keys used in the code", () => {
  const uses = keysUsed();
  const keys = [...FLAT.en.keys()];
  /** A key may name a message or a namespace (t.raw("list") / nested objects are read whole). */
  const exists = (k: string) => FLAT.en.has(k) || keys.some((x) => x.startsWith(`${k}.`));

  it("finds the translation calls (scanner sanity)", () => {
    expect(uses.length).toBeGreaterThan(1000);
  });

  it("exist in the English catalogue", () => {
    const missing = uses
      .filter((u) => (u.pattern ? !keys.some((k) => u.pattern!.test(k)) : !exists(u.key)))
      .map((u) => `${u.file}:${u.line} ${u.key}`);
    expect(missing).toEqual([]);
  });
});
