import Link from "next/link";
import { getTranslations } from "next-intl/server";
import { buttonClasses } from "@/components/ui/Button";

/** An address that doesn't exist (UX-J13). "/" leads a signed-in person to their own home. */
export default async function NotFound() {
  const t = await getTranslations("ui.notFound");
  return (
    <main id="main-content" className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-6 text-center">
      <h1 className="text-2xl font-semibold text-default">{t("title")}</h1>
      <p className="mt-2 text-sm text-muted">{t("body")}</p>
      <Link href="/" className={buttonClasses("primary", "md", "mt-6")}>
        {t("home")}
      </Link>
    </main>
  );
}
