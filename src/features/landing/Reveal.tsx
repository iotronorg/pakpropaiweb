/**
 * The landing page's one motion (UX-LND-002): content fades up a little as it scrolls into view.
 * Pure CSS (`.landing-reveal` in globals.css, scroll-driven where the browser supports it), so the
 * content is always in the HTML and visible without JavaScript, and nothing moves for people who ask
 * for reduced motion. The workspace has no such motion (design system).
 */
import type { CSSProperties, ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Reveal({ children, delay = 0, className, enter = false }: { children: ReactNode; delay?: number; className?: string; /** Above the fold: animate once on load, not on scroll. */ enter?: boolean }) {
  const style = delay ? ({ "--reveal-delay": `${delay}s` } as CSSProperties) : undefined;
  return (
    <div className={cn(enter ? "landing-enter" : "landing-reveal", className)} style={style}>
      {children}
    </div>
  );
}
