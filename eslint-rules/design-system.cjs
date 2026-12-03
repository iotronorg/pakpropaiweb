/**
 * Design-system lint rules (FE-FOUND-013, FRONTEND_DESIGN_SYSTEM §1/§7, FRONTEND_QA_STRATEGY "Static").
 *
 * `design-system/no-raw-styles` checks every string literal and template-literal part for
 *   - Tailwind palette colours (`bg-blue-600`, `text-gray-500`, `bg-white`, `text-black/50`) — use the
 *     semantic token classes (`bg-surface`, `text-muted`, `bg-brand-solid`, `text-on-brand` …);
 *   - hex colours (`#2E44C8`, `bg-[#fff]`) — colours live in `src/styles/tokens.css`;
 *   - physical direction utilities (`ml-2`, `pr-4`, `left-0`, `text-left`, `border-l`, `rounded-r-md` …) —
 *     use the logical ones (`ms-2`, `pe-4`, `start-0`, `text-start`, `border-s`, `rounded-e-md`) so RTL works.
 *
 * Strings are split on whitespace and each class is checked after its variants (`md:`, `hover:`, `!`, `-`)
 * are removed, so semantic names such as `bg-neutral-solid` pass. A real exception (a QR code that must
 * sit on white, a colour that is data rather than styling) takes an `eslint-disable-next-line` with a reason.
 *
 * The rule is applied only to migrated code (see eslint.config.mjs). CommonJS so Jest can load it unchanged; legacy screens are widened in as they move.
 * Listing v1 aliases are guarded by `src/__tests__/listing-v2.test.ts`.
 */

const COLOURS =
  "slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";
const UTILS =
  "bg|text|border|border-[xytrblse]|ring|ring-offset|fill|stroke|from|via|to|outline|divide|shadow|accent|caret|decoration|placeholder|inset-shadow|inset-ring";

/** `bg-blue-600`, `text-gray-500/80`, `bg-white`, `border-black/10`, `from-transparent` is fine. */
const PALETTE = new RegExp(`^(?:${UTILS})-(?:(?:${COLOURS})-(?:50|[1-9]00|950)|white|black)(?:/[\\w.\\[\\]%]+)?$`);

/** `ml-2`, `-mr-px`, `pl-[3px]`, `left-0`, `right-1/2`, `border-l`, `border-r-2`, `rounded-tl-lg`, `text-left` … */
const PHYSICAL =
  /^(?:(?:m|p|scroll-m|scroll-p)[lr]-.+|(?:left|right)-.+|border-[lr](?:-.+)?|rounded-(?:[lr]|tl|tr|bl|br)(?:-.+)?|text-(?:left|right)|float-(?:left|right)|clear-(?:left|right))$/;

const HEX = /#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})(?![0-9a-zA-Z_-])/;

/** Strip variants (`md:`, `hover:`, `[&>p]:`), important (`!`) and negative (`-`) markers. */
function baseClass(token) {
  let t = token;
  // variants: split on ':' outside brackets
  let depth = 0;
  let last = -1;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (c === "[") depth++;
    else if (c === "]") depth--;
    else if (c === ":" && depth === 0) last = i;
  }
  if (last >= 0) t = t.slice(last + 1);
  t = t.replace(/^!/, "").replace(/!$/, "").replace(/^-/, "");
  return t;
}

const SUGGEST = {
  m: "ms-/me-", p: "ps-/pe-", left: "start-", right: "end-", text: "text-start/text-end",
  border: "border-s/border-e", rounded: "rounded-s/rounded-e (rounded-ss/se/es/ee)",
  float: "float-start/float-end", clear: "clear-start/clear-end", scroll: "scroll-ms/me/ps/pe",
};

function suggestion(cls) {
  if (/^scroll-/.test(cls)) return SUGGEST.scroll;
  if (/^[mp][lr]-/.test(cls)) return SUGGEST[cls[0]];
  const head = cls.split("-")[0];
  return SUGGEST[head] ?? "a logical utility";
}

/** @type {import("eslint").Rule.RuleModule} */
const noRawStyles = {
  meta: {
    type: "problem",
    docs: { description: "Use design tokens and logical direction utilities, not palette colours, hex or left/right." },
    schema: [],
    messages: {
      palette: "'{{cls}}' is a raw palette colour. Use a semantic token class (FRONTEND_DESIGN_SYSTEM §2.2).",
      hex: "Hex colour '{{hex}}' outside tokens.css. Use a semantic token, or disable with a reason if it is data.",
      physical: "'{{cls}}' is a physical direction utility and breaks RTL. Use {{fix}}.",
    },
  },
  create(context) {
    function check(node, value) {
      if (typeof value !== "string" || value.length === 0) return;
      const hex = value.match(HEX);
      if (hex) context.report({ node, messageId: "hex", data: { hex: hex[0] } });
      for (const token of value.split(/\s+/)) {
        if (!token) continue;
        const cls = baseClass(token);
        if (PALETTE.test(cls)) context.report({ node, messageId: "palette", data: { cls: token } });
        else if (PHYSICAL.test(cls)) context.report({ node, messageId: "physical", data: { cls: token, fix: suggestion(cls) } });
      }
    }
    function skip(node) {
      const p = node.parent;
      if (!p) return false;
      // module specifiers, `"use client"`, TS literal types used as keys
      return (
        p.type === "ImportDeclaration" ||
        p.type === "ExportNamedDeclaration" ||
        p.type === "ExportAllDeclaration" ||
        p.type === "ImportExpression" ||
        (p.type === "ExpressionStatement" && p.directive != null)
      );
    }
    return {
      Literal(node) {
        if (typeof node.value === "string" && !skip(node)) check(node, node.value);
      },
      TemplateElement(node) {
        check(node, node.value.cooked ?? node.value.raw);
      },
    };
  },
};

module.exports = { meta: { name: "design-system" }, rules: { "no-raw-styles": noRawStyles } };
