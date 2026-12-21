"use client";

/** Share with the device's share sheet, or copy the link. */
import { Check, Share2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/Button";

export function ShareButton({ title, path }: { title: string; path: string }) {
  const t = useTranslations("publicListing");
  const [copied, setCopied] = useState(false);
  return (
    <Button
      variant="secondary"
      icon={copied ? <Check aria-hidden className="size-4" /> : <Share2 aria-hidden className="size-4" />}
      onClick={async () => {
        const url = new URL(path, window.location.origin).toString();
        if (typeof navigator.share === "function") {
          try {
            await navigator.share({ title, url });
            return;
          } catch (e) {
            if (e instanceof DOMException && e.name === "AbortError") return;
          }
        }
        try {
          await navigator.clipboard.writeText(url);
          setCopied(true);
          setTimeout(() => setCopied(false), 2500);
        } catch {
          /* no clipboard (insecure context): nothing to do */
        }
      }}
    >
      {copied ? t("copied") : t("share")}
      <span aria-live="polite" className="sr-only">
        {copied ? t("copied") : ""}
      </span>
    </Button>
  );
}
