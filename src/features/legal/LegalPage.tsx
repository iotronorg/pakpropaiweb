/** Public legal pages (`/terms`, `/privacy-policy`). Text: `src/content/legal`. */
import { AuthShell, linkClass } from "@/features/auth/parts";
import { Alert, Card } from "@/components/ui/Surface";
import type { LegalDoc } from "@/content/legal";

const EMAIL = /([a-z]+@realtron\.ai)/;

/** Email addresses become links, kept left-to-right inside Urdu and Arabic lines. */
function Text({ children }: { children: string }) {
  return children.split(EMAIL).map((part, i) =>
    EMAIL.test(part) ? (
      <a key={i} href={`mailto:${part}`} dir="ltr" className={`${linkClass} underline`}>
        {part}
      </a>
    ) : (
      part
    ),
  );
}

export function LegalPage({ doc }: { doc: LegalDoc }) {
  return (
    <AuthShell wide title={doc.title} subtitle={doc.updated}>
      <Card>
        <article className="space-y-6 p-5 leading-relaxed text-default md:p-8">
          {doc.sections.map((s) => (
            <section key={s.heading}>
              <h2 className="mb-2 text-base font-semibold">{s.heading}</h2>
              <div className="space-y-2 text-sm text-muted">
                {s.body?.map((p) => (
                  <p key={p}>
                    <Text>{p}</Text>
                  </p>
                ))}
                {s.points && (
                  <ul className="list-disc space-y-1 ps-5">
                    {s.points.map((p) => (
                      <li key={p}>{p}</li>
                    ))}
                  </ul>
                )}
                {s.after?.map((p) => (
                  <p key={p}>{p}</p>
                ))}
              </div>
            </section>
          ))}
        </article>
      </Card>
      <Alert tone="info" title={doc.notice} />
    </AuthShell>
  );
}
