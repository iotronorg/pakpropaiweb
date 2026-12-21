/**
 * @jest-environment node
 *
 * FE-FOUND-013: the design-system lint rule, and that it is switched on for migrated code only.
 */
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { Linter } from "eslint";
import designSystem from "../../eslint-rules/design-system.cjs";

const linter = new Linter({ configType: "flat" });

function lint(code: string) {
  return linter
    .verify(code, [
      {
        files: ["**/*.jsx"],
        languageOptions: { ecmaVersion: "latest", sourceType: "module", parserOptions: { ecmaFeatures: { jsx: true } } },
        plugins: { "design-system": designSystem },
        rules: { "design-system/no-raw-styles": "error" },
      },
    ], "x.jsx")
    .map((m) => m.message);
}

describe("design-system/no-raw-styles", () => {
  it("passes semantic tokens and logical utilities", () => {
    expect(
      lint(`
        "use client";
        import x from "./ml-2";
        const tones = { done: "bg-neutral-solid text-on-brand", ai: "bg-ai-subtle text-ai-fg border-ai-border" };
        export const A = () => <div className="ms-2 pe-4 start-0 end-1/2 text-start border-s rounded-e-md rounded-ss-lg md:ps-3 bg-surface text-muted from-transparent text-[10px]" />;
        export const t = (k) => \`leads.\${k} ps-1\`;
        export const href = "/w/me/leads#address";
      `),
    ).toEqual([]);
  });

  it("flags raw palette colours, including variants, opacity and white/black", () => {
    const msgs = lint(`const a = "bg-blue-600 hover:text-gray-500 md:!border-l-rose-200 ring-black/10 bg-white";`);
    expect(msgs).toHaveLength(5);
    expect(msgs[0]).toMatch(/'bg-blue-600' is a raw palette colour/);
    expect(msgs.join()).toMatch(/hover:text-gray-500/);
    expect(msgs.join()).toMatch(/bg-white/);
  });

  it("flags physical direction utilities and names the logical one", () => {
    const msgs = lint(`
      const a = "ml-2 -mr-px pl-[3px] left-0 rtl:right-1/2 text-left border-l border-r-2 rounded-tl-lg rounded-r float-left scroll-ml-4";
      const b = \`\${a} pr-4\`;
    `);
    expect(msgs).toHaveLength(13);
    expect(msgs[0]).toMatch(/'ml-2' is a physical direction utility.*ms-\/me-/);
    expect(msgs.find((m) => m.includes("'text-left'"))).toMatch(/text-start\/text-end/);
    expect(msgs.find((m) => m.includes("'left-0'"))).toMatch(/start-/);
    expect(msgs.at(-1)).toMatch(/'pr-4'/);
  });

  it("flags hex colours in strings and arbitrary values", () => {
    expect(lint(`const a = "#2E44C8"; const b = "bg-[#fff]"; const c = { color: "#11223344" };`)).toEqual([
      expect.stringMatching(/Hex colour '#2E44C8'/),
      expect.stringMatching(/Hex colour '#fff'/),
      expect.stringMatching(/Hex colour '#11223344'/),
    ]);
  });
});

describe("eslint.config.mjs", () => {
  const config = readFileSync(join(__dirname, "../../eslint.config.mjs"), "utf8");

  it("applies the rule, the fetch ban and the raw-HTML ban to migrated code", () => {
    expect(config).toMatch(/"design-system\/no-raw-styles": "error"/);
    expect(config).toMatch(/name: "fetch"/);
    expect(config).toMatch(/dangerouslySetInnerHTML/);
    for (const path of ["src/features/**", "src/app/w/**", "src/app/account/**", "src/components/layout/workspace/**"]) {
      expect(config).toContain(path);
    }
  });
});
