/** The landing page's section heading: eyebrow, h2 and an optional lead paragraph (UX-LND-003). */
import { cn } from "@/lib/utils";
import { Reveal } from "./Reveal";

export function SectionHeading({ id, eyebrow, title, body, align = "start", inverse = false }: { id?: string; eyebrow: string; title: string; body?: string; align?: "start" | "center"; inverse?: boolean }) {
  return (
    <Reveal className={cn("mb-12 max-w-2xl space-y-3 md:mb-14", align === "center" && "mx-auto text-center")}>
      <p className={cn("text-sm font-semibold", inverse ? "text-inverse/80" : "text-brand-fg")}>{eyebrow}</p>
      <h2 id={id} className={cn("text-3xl font-semibold tracking-tight md:text-4xl lg:text-[2.75rem] lg:leading-[1.15]", inverse ? "text-inverse" : "text-default")}>
        {title}
      </h2>
      {body && <p className={cn("text-lg leading-relaxed", inverse ? "text-inverse/80" : "text-muted")}>{body}</p>}
    </Reveal>
  );
}
