/**
 * Social preview image (UX-LND-002 follow-up): the picture shown when a RealTron link is shared. Built once at
 * build time from the colour logo and the landing page's own English copy, so it says nothing the page doesn't.
 * Colours are the design-system values (`tokens.css`: slate-50 canvas, slate-900 / slate-600 text,
 * cobalt-600 brand, cobalt-50 / cobalt-200 for the label); Satori can't read CSS variables.
 * Inherited by every route without its own image (`/docs` included).
 */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import en from "@/messages/en.json";

export const alt = en.landing.meta.title;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const C = { canvas: "#F4F6F8", fg: "#12161B", muted: "#48515E", brand: "#2E44C8", brandSubtle: "#EDF1FF", brandBorder: "#BAC8FF" };

export default async function Image() {
  const logo = await readFile(join(process.cwd(), "brand", "realtron-logo-color.svg"), "utf8");
  const logoSrc = `data:image/svg+xml;base64,${Buffer.from(logo).toString("base64")}`;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "72px 80px",
          background: C.canvas,
          borderBottom: `12px solid ${C.brand}`,
        }}
      >
        <img src={logoSrc} width={343} height={77} alt="" />
        <div style={{ display: "flex", flexDirection: "column", gap: 28 }}>
          <div
            style={{
              display: "flex",
              alignSelf: "flex-start",
              padding: "8px 18px",
              borderRadius: 999,
              border: `2px solid ${C.brandBorder}`,
              background: C.brandSubtle,
              color: C.brand,
              fontSize: 26,
            }}
          >
            {en.landing.hero.eyebrow}
          </div>
          <div style={{ display: "flex", fontSize: 60, lineHeight: 1.12, fontWeight: 700, color: C.fg, letterSpacing: -1.5, maxWidth: 1000 }}>
            {en.landing.hero.title}
          </div>
        </div>
        <div style={{ display: "flex", fontSize: 26, color: C.muted }}>{en.landing.markets.title}</div>
      </div>
    ),
    size,
  );
}
