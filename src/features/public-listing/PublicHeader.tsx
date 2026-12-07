"use client";

import Link from "next/link";
import { LanguagePicker, linkClass } from "@/features/auth/parts";
import { cn } from "@/lib/utils";

/** Header for public pages: the brand (home) and the language. */
export function PublicHeader() {
  return (
    <header className="border-b border-default bg-surface">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4">
        <Link href="/" className={cn(linkClass, "flex items-center gap-2 font-semibold text-default")}>
          <span aria-hidden className="flex size-8 items-center justify-center rounded-control bg-brand-solid text-sm font-bold text-on-brand">
            R
          </span>
          <bdi>RealTron AI</bdi>
        </Link>
        <LanguagePicker />
      </div>
    </header>
  );
}
