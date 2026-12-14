/** `/sitemap.xml` (UX-LND-002): the public pages a search engine should find. Listings are not listed here. */
import type { MetadataRoute } from "next";
import { listManuals } from "@/features/docs/manuals";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "https://realtron.ai";
  return [
    { url: `${base}/`, changeFrequency: "monthly", priority: 1 },
    { url: `${base}/docs`, changeFrequency: "monthly", priority: 0.8 },
    ...listManuals().map((m) => ({
      url: `${base}/docs/${m.slug}`,
      ...(m.updated ? { lastModified: m.updated } : {}),
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
    { url: `${base}/privacy-policy`, changeFrequency: "yearly", priority: 0.3 },
    { url: `${base}/terms`, changeFrequency: "yearly", priority: 0.3 },
  ];
}
