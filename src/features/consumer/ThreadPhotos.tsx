"use client";

/** Photos in an enquiry thread, for both sides of it: the consumer's page (SCR-PUB-015) and the inbox (SCR-ORG-022). */
import { ImagePlus, Lock, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { Alert, IconButton } from "@/components/ui/Surface";
import { MAX_PHOTOS, PHOTO_TYPES, fetchAttachment, photoProblem } from "./thread-api";

/** A photo in the thread: an authenticated read, shown from memory (a blob address). */
export function ThreadPhoto({ threadId, attachmentId }: { threadId: string; attachmentId: string }) {
  const t = useTranslations("consumer");
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const ctl = new AbortController();
    let made: string | null = null;
    fetchAttachment(threadId, attachmentId, ctl.signal)
      .then((blob) => {
        if (ctl.signal.aborted) return;
        made = URL.createObjectURL(blob);
        setUrl(made);
      })
      .catch(() => {
        if (!ctl.signal.aborted) setFailed(true);
      });
    return () => {
      ctl.abort();
      if (made) URL.revokeObjectURL(made);
    };
  }, [threadId, attachmentId]);
  if (failed) return <span className="text-xs text-muted">{t("thread.photoFailed")}</span>;
  if (!url) return <span aria-hidden className="block size-32 animate-pulse rounded-control bg-subtle motion-reduce:animate-none" />;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer" className="block">
      {/* eslint-disable-next-line @next/next/no-img-element -- a blob address from an authenticated read */}
      <img src={url} alt={t("thread.photoAlt")} className="max-h-60 max-w-full rounded-control border border-default object-contain" />
    </a>
  );
}

/** Photos chosen for the next message. They can be sent only while both sides share contact details. */
export function usePhotoDraft(onChange?: () => void) {
  const t = useTranslations("consumer");
  const [files, setFiles] = useState<File[]>([]);
  const [problem, setProblem] = useState<string | null>(null);

  function change(next: File[]) {
    setFiles(next);
    onChange?.();
  }
  function add(picked: File[]) {
    setProblem(null);
    const bad = picked.map(photoProblem).find(Boolean);
    if (bad) return setProblem(t(`thread.photo.${bad}`));
    const next = [...files, ...picked];
    if (next.length > MAX_PHOTOS) return setProblem(t("thread.photo.tooMany", { max: MAX_PHOTOS }));
    change(next);
  }
  function clear() {
    setFiles([]);
    setProblem(null);
  }
  return { files, problem, add, remove: (i: number) => change(files.filter((_, j) => j !== i)), clear };
}

export type PhotoDraft = ReturnType<typeof usePhotoDraft>;

export function PhotoChips({ draft }: { draft: PhotoDraft }) {
  const t = useTranslations("consumer");
  return (
    <>
      {draft.files.length > 0 && (
        <ul aria-label={t("thread.photo.chosen")} className="flex flex-wrap gap-2">
          {draft.files.map((f, i) => (
            <li key={`${f.name}-${i}`} className="inline-flex items-center gap-1 rounded-badge border border-default bg-subtle px-2 py-1 text-xs">
              <bdi className="max-w-40 truncate">{f.name}</bdi>
              <IconButton aria-label={t("thread.photo.remove", { name: f.name })} size="sm" onClick={() => draft.remove(i)}>
                <X aria-hidden className="size-3.5" />
              </IconButton>
            </li>
          ))}
        </ul>
      )}
      <div aria-live="polite">{draft.problem && <Alert tone="warning" title={draft.problem} />}</div>
    </>
  );
}

export function PhotoButton({ draft, allowed }: { draft: PhotoDraft; allowed: boolean }) {
  const t = useTranslations("consumer");
  const picker = useRef<HTMLInputElement>(null);
  if (!allowed)
    return (
      <p className="flex items-center gap-1 text-xs text-muted">
        <Lock aria-hidden className="size-3.5" />
        {t("thread.photo.afterSharing")}
      </p>
    );
  return (
    <>
      <input
        ref={picker}
        type="file"
        accept={PHOTO_TYPES.join(",")}
        multiple
        className="sr-only"
        tabIndex={-1}
        aria-hidden
        onChange={(e) => {
          draft.add(Array.from(e.target.files ?? []));
          e.target.value = "";
        }}
      />
      <Button type="button" variant="ghost" size="sm" disabled={draft.files.length >= MAX_PHOTOS} icon={<ImagePlus aria-hidden className="size-4" />} onClick={() => picker.current?.click()}>
        {t("thread.photo.add")}
      </Button>
    </>
  );
}
