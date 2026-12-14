"use client";

/** Landing header (UX-LND-002): section links, help, sign in and the trial; a menu on small screens. */
import { Menu, X } from "lucide-react";
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { buttonClasses } from "@/components/ui/Button";
import { LanguagePicker } from "@/features/auth/parts";
import { cn } from "@/lib/utils";

const LINKS = [
  ["howItWorks", "#how-it-works"],
  ["clients", "#clients"],
  ["teams", "#teams"],
  ["pricing", "#pricing"],
  ["help", "/docs"],
] as const;

const linkStyle =
  "rounded-control text-sm font-medium text-muted transition-colors hover:text-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus";

export function LandingNav() {
  const t = useTranslations("landing.nav");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header className="sticky top-0 z-40 border-b border-default bg-surface/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        <Link href="/" aria-label={t("home")} className="flex items-center gap-2 rounded-control font-semibold text-default focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus">
          <span aria-hidden className="flex size-8 items-center justify-center rounded-control bg-brand-solid text-sm font-bold text-on-brand">
            R
          </span>
          <bdi>RealTron AI</bdi>
        </Link>

        <nav aria-label={t("label")} className="hidden items-center gap-6 lg:flex">
          {LINKS.map(([key, href]) => (
            <Link key={key} href={href} className={linkStyle}>
              {t(key)}
            </Link>
          ))}
        </nav>

        <div className="hidden items-center gap-3 lg:flex">
          <LanguagePicker />
          <Link href="/login" className={linkStyle}>
            {t("signIn")}
          </Link>
          <Link href="/register/organization" className={buttonClasses("primary", "md")}>
            {t("start")}
          </Link>
        </div>

        <button
          type="button"
          aria-expanded={open}
          aria-controls="landing-menu"
          aria-label={open ? t("close") : t("menu")}
          onClick={() => setOpen((o) => !o)}
          className="flex size-10 items-center justify-center rounded-control text-default hover:bg-subtle focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus lg:hidden"
        >
          {open ? <X aria-hidden className="size-5" /> : <Menu aria-hidden className="size-5" />}
        </button>
      </div>

      <div id="landing-menu" hidden={!open} className={cn("border-t border-default bg-surface px-4 pb-5 pt-3 lg:hidden")}>
        {/* Not a second "Main" landmark: on small screens the bar's own nav is hidden and this panel is its menu. */}
        <ul className="flex flex-col">
          {LINKS.map(([key, href]) => (
            <li key={key}>
              <Link href={href} onClick={() => setOpen(false)} className={cn(linkStyle, "block py-2.5 text-base")}>
                {t(key)}
              </Link>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex flex-wrap items-center gap-3 border-t border-default pt-4">
          <LanguagePicker />
          <Link href="/login" className={cn(linkStyle, "text-base")}>
            {t("signIn")}
          </Link>
          <Link href="/register/organization" className={buttonClasses("primary", "md", "ms-auto")}>
            {t("start")}
          </Link>
        </div>
      </div>
    </header>
  );
}
