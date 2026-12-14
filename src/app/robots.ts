/** `/robots.txt` (UX-LND-002): public pages may be crawled; workspaces, accounts and link pages may not. */
import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const base = process.env.NEXT_PUBLIC_APP_URL ?? "https://realtron.ai";
  return {
    rules: {
      userAgent: "*",
      allow: ["/", "/docs", "/listings/"],
      disallow: ["/w/", "/admin", "/moderation", "/account", "/client", "/agent", "/l/", "/threads/", "/viewings/", "/saved-searches/", "/payments/", "/dev/"],
    },
    sitemap: `${base}/sitemap.xml`,
  };
}
