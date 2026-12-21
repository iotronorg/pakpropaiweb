import type { Metadata } from "next";
import { getLocale } from "next-intl/server";
import { legalDoc } from "@/content/legal";
import { LegalPage } from "@/features/legal/LegalPage";

export async function generateMetadata(): Promise<Metadata> {
  const doc = legalDoc(await getLocale(), "privacy");
  return { title: `${doc.title} — RealTron AI`, description: doc.description };
}

export default async function PrivacyPolicyPage() {
  return <LegalPage doc={legalDoc(await getLocale(), "privacy")} />;
}
