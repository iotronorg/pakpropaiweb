"use client";

/** Photos: one large image, thumbnails to choose; arrow keys on the thumbnail list. */
import { ChevronLeft, ChevronRight, ImageOff } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import type { PublicImage } from "@/lib/api/generated/model/publicImage";
import { cn } from "@/lib/utils";

export function Gallery({ images, title }: { images: readonly PublicImage[]; title: string }) {
  const t = useTranslations("publicListing");
  const [index, setIndex] = useState(0);
  // The first photo shows at once (it is the page's largest paint); a chosen one fades in (UX-AUD-009).
  const [chosen, setChosen] = useState(false);
  if (images.length === 0) {
    return (
      <div className="flex aspect-[16/9] w-full items-center justify-center gap-2 rounded-card border border-default bg-subtle text-sm text-muted">
        <ImageOff aria-hidden className="size-5" />
        {t("noPhotos")}
      </div>
    );
  }
  const current = images[Math.min(index, images.length - 1)]!;
  const show = (i: number) => {
    setChosen(true);
    setIndex(i);
  };
  const go = (i: number) => show((i + images.length) % images.length);
  return (
    <section aria-label={t("photos", { count: images.length })} className="space-y-2">
      <div className="relative overflow-hidden rounded-card border border-default bg-subtle">
        {/* eslint-disable-next-line @next/next/no-img-element -- photos come from the API's media host */}
        <img
          key={current.url}
          src={current.url}
          alt={current.alt_text || t("photoAlt", { title, n: index + 1, count: images.length })}
          width={current.width ?? undefined}
          height={current.height ?? undefined}
          className={cn("aspect-[16/9] w-full object-cover", chosen && "landing-photo")}
          fetchPriority={index === 0 ? "high" : undefined}
        />
        {images.length > 1 && (
          <>
            <button
              type="button"
              onClick={() => go(index - 1)}
              aria-label={t("previousPhoto")}
              className="absolute start-2 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-surface/90 text-default shadow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              <ChevronLeft aria-hidden className="size-5 rtl:rotate-180" />
            </button>
            <button
              type="button"
              onClick={() => go(index + 1)}
              aria-label={t("nextPhoto")}
              className="absolute end-2 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-surface/90 text-default shadow focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
            >
              <ChevronRight aria-hidden className="size-5 rtl:rotate-180" />
            </button>
            <span className="absolute bottom-2 end-2 rounded-badge bg-surface/90 px-2 py-0.5 text-xs tabular-nums text-default">
              {t("photoCount", { n: index + 1, count: images.length })}
            </span>
          </>
        )}
      </div>
      {images.length > 1 && (
        <ul className="flex gap-2 overflow-x-auto pb-1">
          {images.map((img, i) => (
            <li key={img.url} className="shrink-0">
              <button
                type="button"
                onClick={() => show(i)}
                aria-label={t("showPhoto", { n: i + 1 })}
                aria-current={i === index ? "true" : undefined}
                className={cn(
                  "block overflow-hidden rounded-control border-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus",
                  i === index ? "border-[var(--ds-brand-solid)]" : "border-transparent",
                )}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- thumbnails from the API's media host */}
                <img src={img.thumbnail_url || img.url} alt="" loading="lazy" className="h-16 w-24 object-cover" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
