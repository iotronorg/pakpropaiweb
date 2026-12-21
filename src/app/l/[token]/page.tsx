import type { Metadata } from "next";
import { LinkPage } from "@/features/consumer";

/** `/l/{token}` message link (FBG-014). The token must not leak through the Referer or search engines. */
export const metadata: Metadata = { referrer: "no-referrer", robots: { index: false, follow: false } };

export default async function MessageLinkRoute({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <LinkPage token={decodeURIComponent(token)} />;
}
