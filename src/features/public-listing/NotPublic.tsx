import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { linkClass } from "@/features/auth/parts";
import { ManageBanner } from "./ManageBanner";
import { PublicHeader } from "./PublicHeader";

/**
 * A listing that isn't public (draft, waiting for review, taken down, sold…) or doesn't exist. Signed-in
 * visitors who opened it by id may be its manager: the banner then shows its status and the way in.
 */
export async function NotPublic({ manageId }: { manageId?: string }) {
  const t = await getTranslations("publicListing");
  return (
    <div className="min-h-dvh bg-canvas">
      <PublicHeader />
      <main id="main-content" className="mx-auto max-w-2xl space-y-4 px-4 py-10">
        {manageId && <ManageBanner id={manageId} />}
        <h1 className="text-2xl font-semibold text-default">{t("notPublicTitle")}</h1>
        <p className="text-muted">{t("notPublicBody")}</p>
        <Link href="/" className={`${linkClass} text-sm`}>
          {t("home")}
        </Link>
      </main>
    </div>
  );
}

export async function LoadFailed() {
  const t = await getTranslations("publicListing");
  return (
    <div className="min-h-dvh bg-canvas">
      <PublicHeader />
      <main id="main-content" className="mx-auto max-w-2xl space-y-4 px-4 py-10">
        <h1 className="text-2xl font-semibold text-default">{t("failedTitle")}</h1>
        <p className="text-muted">{t("failedBody")}</p>
      </main>
    </div>
  );
}
