"use client";

/**
 * Avatar — 24/32/40 px; photo when it loads, initials otherwise
 * (FRONTEND_DESIGN_SYSTEM §6). When the person's name is shown next to the
 * avatar pass `decorative` so screen readers don't hear the name twice.
 */
import { useState } from "react";
import { cn } from "@/lib/utils";

const sizes = { 24: "size-6 text-[10px]", 32: "size-8 text-xs", 40: "size-10 text-sm" } as const;

/** Up to two initials from the first and last word; works for Arabic script and phone-number names. */
export function initialsOf(name: string | null | undefined): string {
  const words = (name ?? "").trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return "?";
  const first = Array.from(words[0])[0] ?? "";
  if (/^[+\d]/.test(words[0])) return "#"; // a phone number is not initials
  const last = words.length > 1 ? Array.from(words[words.length - 1])[0] ?? "" : "";
  return (first + last).toLocaleUpperCase();
}

export function Avatar({
  name,
  src,
  size = 32,
  decorative = false,
  className,
}: {
  name: string | null | undefined;
  src?: string | null;
  size?: keyof typeof sizes;
  decorative?: boolean;
  className?: string;
}) {
  const [failed, setFailed] = useState<string | null>(null);
  const showImage = !!src && failed !== src;
  const a11y = decorative ? { "aria-hidden": true as const } : { role: "img", "aria-label": name || "Unknown" };
  return (
    <span
      {...a11y}
      className={cn(
        "inline-flex shrink-0 select-none items-center justify-center overflow-hidden rounded-full bg-muted font-semibold text-muted",
        sizes[size],
        className,
      )}
    >
      {showImage ? (
        // eslint-disable-next-line @next/next/no-img-element -- photo hosts vary; size is tiny
        <img
          src={src}
          alt=""
          className="size-full object-cover"
          onError={() => setFailed(src)}
          // A photo that failed before hydration never fires onError for React.
          ref={(img) => { if (img && img.complete && img.naturalWidth === 0) queueMicrotask(() => setFailed(src)); }}
        />
      ) : (
        <span aria-hidden>{initialsOf(name)}</span>
      )}
    </span>
  );
}
