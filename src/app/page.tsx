/**
 * `/` — the public landing page (UX-LND-002). Copy: `messages/*.json` `landing`; every claim checked
 * against the code (docs/frontend/LANDING_PAGE_REDESIGN.md). Signed-in visitors are sent to their
 * workspace by the proxy before this renders.
 */
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { JsonLd } from "@/features/docs/ManualHtml";
import { Hero } from "@/features/landing/Hero";
import { LandingNav } from "@/features/landing/LandingNav";
import { Pricing } from "@/features/landing/Pricing";
import { Clients, FAQ_KEYS, Faq, FinalCta, Footer, Help, HowItWorks, Markets, Roles, Teams, Trust } from "@/features/landing/Sections";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("landing.meta");
  return {
    title: t("title"),
    description: t("description"),
    alternates: { canonical: "/" },
    openGraph: { title: t("title"), description: t("description"), url: "/", siteName: "RealTron AI", type: "website" },
    twitter: { card: "summary", title: t("title"), description: t("description") },
  };
}

export default async function LandingPage() {
  const t = await getTranslations("landing");
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "https://realtron.ai";
  const structured = [
    {
      "@context": "https://schema.org",
      "@type": "SoftwareApplication",
      name: "RealTron AI",
      applicationCategory: "BusinessApplication",
      operatingSystem: "Web",
      description: t("meta.description"),
      url: base,
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: FAQ_KEYS.map((key) => ({
        "@type": "Question",
        name: t(`faq.items.${key}.q`),
        acceptedAnswer: { "@type": "Answer", text: t(`faq.items.${key}.a`) },
      })),
    },
  ];
  return (
    <>
      <JsonLd data={structured} />
      <LandingNav />
      <main id="main-content">
        <Hero />
        <HowItWorks />
        <Clients />
        <Teams />
        <Roles />
        <Trust />
        <Markets />
        <Pricing />
        <Help />
        <Faq />
        <FinalCta />
      </main>
      <Footer />
    </>
  );
}
