"use client";

/** Frame for consumer pages reached from messages: brand, language, one column. No workspace chrome. */
import { Loader2 } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { PublicHeader } from "@/features/public-listing/PublicHeader";

export function ConsumerFrame({ children, busy = false }: { children: ReactNode; busy?: boolean }) {
  return (
    <div className="min-h-dvh bg-canvas">
      <PublicHeader />
      <main id="main-content" aria-busy={busy || undefined} className="mx-auto max-w-2xl space-y-5 px-4 py-6">
        {children}
      </main>
    </div>
  );
}

export function ConsumerLoading() {
  const t = useTranslations("consumer");
  return (
    <ConsumerFrame busy>
      <div className="flex flex-col items-center gap-3 py-16">
        <Loader2 aria-hidden className="size-6 animate-spin text-muted motion-reduce:animate-none" />
        <p role="status" className="text-sm text-muted">
          {t("loading")}
        </p>
      </div>
    </ConsumerFrame>
  );
}
