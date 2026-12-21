import type { Metadata } from "next";
import { ClientHome } from "@/features/consumer";

/** SCR-AUTH-009 `/client`: a consumer signed in on the web (FE-PUB-004). Not indexed. */
export const metadata: Metadata = { title: "RealTron AI", robots: { index: false } };

export default function ClientRoute() {
  return <ClientHome />;
}
