"use client";

/** A page that crashed while rendering (UX-J13): plain words, a way to try again and a way out; reported to Sentry. */
import { useQueryClient } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect } from "react";
import { Button, buttonClasses } from "@/components/ui/Button";

/** After a release, a tab still on the old version asks for files that are gone: only a reload helps. */
const isOldVersion = (e: Error) => e.name === "ChunkLoadError" || /loading (css )?chunk|dynamically imported module/i.test(e.message);

export function RouteError({ error, retry: renderAgain }: { error: Error & { digest?: string }; retry: () => void }) {
  const t = useTranslations("ui.crash");
  const queryClient = useQueryClient();
  useEffect(() => {
    import("@sentry/nextjs").then((Sentry) => Sentry.captureException(error)).catch(() => {});
  }, [error]);
  function retry() {
    if (isOldVersion(error)) return window.location.reload();
    // What the crashed page had loaded may be what crashed it: ask for it again.
    queryClient.removeQueries({ type: "inactive" });
    renderAgain(); // also asks the server for the page again
  }
  return (
    <div role="alert" className="mx-auto flex max-w-md flex-col items-center px-6 py-24 text-center">
      <h1 className="text-xl font-semibold text-default">{t("title")}</h1>
      <p className="mt-2 text-sm text-muted">{t("body")}</p>
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Button icon={<RefreshCw aria-hidden className="size-4" />} onClick={retry}>
          {t("retry")}
        </Button>
        <Link href="/" className={buttonClasses("secondary")}>
          {t("home")}
        </Link>
      </div>
      {error.digest && (
        <p className="mt-4 text-xs text-subtle">
          {t("reference")} <span className="select-all font-mono">{error.digest}</span>
        </p>
      )}
    </div>
  );
}
