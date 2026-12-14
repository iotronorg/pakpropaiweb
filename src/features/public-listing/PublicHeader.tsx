"use client";

import { BrandLogo } from "@/components/BrandLogo";
import Link from "next/link";
import { LanguagePicker, linkClass } from "@/features/auth/parts";
import { cn } from "@/lib/utils";

/** Header for public pages: the brand (home) and the language. */
export function PublicHeader() {
  return (
    <header className="border-b border-default bg-surface">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4">
        <Link href="/" className={cn(linkClass, "flex shrink-0 items-center")}>
          <BrandLogo label="RealTron AI" className="h-9 w-auto" />
        </Link>
        <LanguagePicker />
      </div>
    </header>
  );
}
