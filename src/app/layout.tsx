import type { Metadata } from "next";
import { IBM_Plex_Sans_Arabic, Inter, Noto_Naskh_Arabic } from "next/font/google";
import { cookies, headers } from "next/headers";
import "./globals.css";
import { Providers } from "./providers";
import { defaultLocale, isRTL, LOCALE_COOKIE, locales, type Locale } from "@/i18n/config";
import { fetchTenantTheme, buildCssVars, workspaceBrandCss } from "@/lib/theme";
import { CookieConsentBanner } from "@/components/CookieConsentBanner";

// Typography — FRONTEND_DESIGN_SYSTEM §3. Inter for Latin (preloaded); the
// Arabic-script families are not preloaded and only download when Arabic or
// Urdu glyphs are on the page (unicode-range). Stacks are set in tokens.css.
const inter = Inter({ variable: "--font-inter", subsets: ["latin", "latin-ext"], axes: ["opsz"], display: "swap" });
const plexArabic = IBM_Plex_Sans_Arabic({
  variable: "--font-plex-arabic",
  subsets: ["arabic"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
  preload: false,
});
const naskhArabic = Noto_Naskh_Arabic({ variable: "--font-naskh-arabic", subsets: ["arabic"], display: "swap", preload: false });

// next/font's metric fallback for Inter ("Inter Fallback") is local Arial, which
// has Arabic glyphs: left in second place it captures Arabic/Urdu text before
// the script families (verified with Chromium's platform-font report;
// Turbopack ignores `adjustFontFallback: false`). Split Inter into its face and
// its fallback so tokens.css can order them: Inter → script family → fallback.
const [interFace, ...interFallback] = inter.style.fontFamily.split(",").map((f) => f.trim());
const fontVars = {
  "--ds-font-latin": interFace,
  "--ds-font-latin-fallback": interFallback.join(", ") || "system-ui",
} as React.CSSProperties;

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_APP_URL ?? "https://realtron.ai"),
  title: "RealTron AI",
  description: "AI Sales Infrastructure for Real Estate Developers & Agencies",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const cookieStore = await cookies();
  const raw = cookieStore.get(LOCALE_COOKIE)?.value ?? defaultLocale;
  const locale: Locale = (locales as readonly string[]).includes(raw)
    ? (raw as Locale)
    : defaultLocale;

  const messages = (await import(`@/messages/${locale}.json`)).default;
  const dir = isRTL(locale) ? "rtl" : "ltr";

  const host  = (await headers()).get('host') ?? ''
  const theme = await fetchTenantTheme(host)
  const css   = buildCssVars(theme)
  const brandCss = workspaceBrandCss(theme) // FE-ORG-002: white-label colour in /w

  return (
    <html
      lang={locale}
      dir={dir}
      className={`${inter.variable} ${plexArabic.variable} ${naskhArabic.variable} h-full antialiased`}
      data-scroll-behavior="smooth"
      style={fontVars}
    >
      <head>
        <style dangerouslySetInnerHTML={{ __html: `:root{${css}}${brandCss}` }} />
      </head>
      <body className="min-h-full bg-[var(--bg-base)] text-[var(--text-primary)]">
        {/* Skip-to-content for keyboard/screen-reader users */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:start-2 focus:z-[9999] focus:rounded-lg focus:bg-[var(--primary)] focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-white focus:shadow-md"
        >
          {(messages as { ui: { skipToContent: string } }).ui.skipToContent}
        </a>
        <Providers locale={locale} messages={messages}>
          {children}
          <CookieConsentBanner />
        </Providers>
      </body>
    </html>
  );
}
