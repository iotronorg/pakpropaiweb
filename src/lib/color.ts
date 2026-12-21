/**
 * Colour helpers for white-label branding (FRONTEND_DESIGN_SYSTEM §2.6).
 *
 * A white-label brand colour fills primary buttons with white text, so it must reach 4.5:1 against
 * white (WCAG 2.2 AA). The theme editor (SCR-ORG-101) blocks a failing colour and suggests the nearest
 * passing shade; the root layout applies a saved theme only when it passes. No `server-only`: both use it.
 */

export const WHITE = "#FFFFFF";
/** Minimum contrast of white text on the brand fill. */
export const MIN_BRAND_CONTRAST = 4.5;

const HEX_RE = /^#[0-9a-fA-F]{6}$/;

/** `#RRGGBB` as the backend stores it (OrganizationTheme._HEX_RE). */
export const isHexColor = (v: string | null | undefined): v is string => !!v && HEX_RE.test(v);

/** "#abc" / "abc" / "#AABBCC" → "#AABBCC"; anything else → null. */
export function normalizeHex(v: string): string | null {
  let s = v.trim();
  if (!s.startsWith("#")) s = `#${s}`;
  if (/^#[0-9a-fA-F]{3}$/.test(s)) s = `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`;
  return HEX_RE.test(s) ? s.toUpperCase() : null;
}

type Rgb = [number, number, number];

function toRgb(hex: string): Rgb {
  return [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
}

function toHex([r, g, b]: Rgb): string {
  return `#${[r, g, b].map((n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

/** WCAG relative luminance. */
export function luminance(hex: string): number {
  const [r, g, b] = toRgb(hex).map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG contrast ratio, 1–21. */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

/** Mix towards black by `amount` (0–1). */
export function darken(hex: string, amount: number): string {
  return toHex(toRgb(hex).map((c) => c * (1 - amount)) as Rgb);
}

/** Mix towards white by `amount` (0–1). */
export function lighten(hex: string, amount: number): string {
  return toHex(toRgb(hex).map((c) => c + (255 - c) * amount) as Rgb);
}

export const passesBrandContrast = (hex: string) => contrastRatio(hex, WHITE) >= MIN_BRAND_CONTRAST;

/**
 * The lightest shade of `hex` (same hue, mixed towards black) that reaches `min` against `against`.
 * Returns `hex` itself when it already passes.
 */
export function nearestPassingShade(hex: string, against = WHITE, min = MIN_BRAND_CONTRAST): string {
  if (contrastRatio(hex, against) >= min) return hex;
  for (let step = 1; step <= 100; step++) {
    const candidate = darken(hex, step / 100);
    if (contrastRatio(candidate, against) >= min) return candidate;
  }
  return "#000000";
}

/** The `--ds-brand-*` design tokens derived from one brand colour (FRONTEND_DESIGN_SYSTEM §2.2). */
export function brandTokens(solid: string): { solid: string; hover: string; subtle: string; fg: string } {
  const subtle = lighten(solid, 0.94);
  return {
    solid,
    hover: darken(solid, 0.12),
    subtle,
    // Brand text sits on white and on the subtle tint: it must stay readable on both.
    fg: nearestPassingShade(darken(solid, 0.12), subtle),
  };
}
