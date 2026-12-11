"use client";

/**
 * FE-PROP-005 Media manager (Photos tab on the listing detail, managers only).
 *
 * Upload (JPEG/PNG/WebP, pre-checked against the backend defaults), reorder by
 * drag (pointer or keyboard, dnd-kit) or with Move buttons, describe a photo
 * for screen readers (alt text), delete with confirmation. The first photo is
 * the cover. The server re-encodes every file and has the last word on limits.
 */
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
} from "@dnd-kit/core";
import { arrayMove, rectSortingStrategy, SortableContext, sortableKeyboardCoordinates, useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ArrowLeft, ArrowRight, GripVertical, ImagePlus, Pencil, Trash2 } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useRef, useState, type DragEvent } from "react";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog, Dialog, DialogContent } from "@/components/ui/Dialog";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Alert, Card, IconButton } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { toApiError, type ApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { cn } from "@/lib/utils";
import {
  checkPhotoFiles,
  MAX_LISTING_PHOTOS,
  PHOTO_TYPES,
  useDeleteListingPhoto,
  useReorderListingPhotos,
  useUpdateListingPhoto,
  useUploadListingPhotos,
  type ListingImage,
} from "./api";

export function ListingPhotos({ orgId, listingId, images }: { orgId: string; listingId: string; images: ListingImage[] }) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("listings.photos");
  const toast = useToast();
  const photos = [...images].sort((a, b) => a.order - b.order);
  const upload = useUploadListingPhotos(orgId, listingId);
  const reorder = useReorderListingPhotos(orgId, listingId);
  const [progress, setProgress] = useState<number | null>(null);
  const [notes, setNotes] = useState<string[]>([]);
  const [editing, setEditing] = useState<ListingImage | null>(null);
  const [deleting, setDeleting] = useState<ListingImage | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const hintId = useId();
  const full = photos.length >= MAX_LISTING_PHOTOS;

  function add(list: FileList | File[] | null) {
    const files = Array.from(list ?? []);
    if (files.length === 0) return;
    const { ok, problems, overLimit } = checkPhotoFiles(files, photos.length);
    const msgs = problems.map((p) => t(p.reason === "type" ? "badType" : "tooBig", { name: p.name }));
    if (overLimit) msgs.push(t("overLimit", { count: overLimit, max: MAX_LISTING_PHOTOS }));
    setNotes(msgs);
    upload.reset();
    if (ok.length === 0) return;
    setProgress(0);
    upload.mutate(
      { files: ok, onProgress: setProgress },
      {
        onSuccess: (created) => toast({ tone: "success", title: t("uploaded", { count: created.length }) }),
        onSettled: () => setProgress(null),
      },
    );
  }

  function move(from: number, to: number) {
    if (to < 0 || to >= photos.length || from === to) return;
    reorder.mutate(arrayMove(photos, from, to).map((p) => p.id), {
      onError: () => toast({ tone: "error", title: t("reorderFailed") }),
    });
  }

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const position = (id: string | number) => photos.findIndex((p) => p.id === id) + 1;
  const announcements: Announcements = {
    onDragStart: ({ active }) => t("dnd.start", { n: position(active.id), total: photos.length }),
    onDragOver: ({ over }) => (over ? t("dnd.over", { n: position(over.id), total: photos.length }) : undefined),
    onDragEnd: ({ over }) => (over ? t("dnd.end", { n: position(over.id), total: photos.length }) : t("dnd.cancel")),
    onDragCancel: () => t("dnd.cancel"),
  };
  function onDragEnd({ active, over }: DragEndEvent) {
    if (!over) return;
    move(position(active.id) - 1, position(over.id) - 1);
  }

  return (
    <div className="space-y-4">
      <div
        className={cn(
          "flex flex-col items-center gap-2 rounded-card border-2 border-dashed border-default bg-surface p-6 text-center",
          dragOver && "border-brand-border bg-subtle",
        )}
        onDragOver={(e: DragEvent) => {
          if (!full && e.dataTransfer.types.includes("Files")) {
            e.preventDefault();
            setDragOver(true);
          }
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e: DragEvent) => {
          e.preventDefault();
          setDragOver(false);
          if (!full) add(e.dataTransfer.files);
        }}
      >
        <ImagePlus aria-hidden className="size-6 text-subtle" />
        <p className="text-sm text-default">{full ? t("full", { max: MAX_LISTING_PHOTOS }) : t("dropHint")}</p>
        <p id={hintId} className="text-xs text-muted">{t("rules", { max: MAX_LISTING_PHOTOS, count: photos.length })}</p>
        <input
          ref={input}
          type="file"
          multiple
          accept={PHOTO_TYPES.join(",")}
          className="sr-only"
          tabIndex={-1}
          aria-hidden
          onChange={(e) => {
            add(e.target.files);
            e.target.value = ""; // same file can be picked again after a failure
          }}
        />
        <Button variant="secondary" aria-describedby={hintId} disabled={full} loading={upload.isPending} onClick={() => input.current?.click()}>
          {t("add")}
        </Button>
        {progress != null && (
          <div className="w-full max-w-xs">
            <div
              role="progressbar"
              aria-label={t("uploading")}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(progress * 100)}
              className="h-1.5 overflow-hidden rounded-full bg-subtle"
            >
              <div className="h-full bg-brand-solid transition-[width]" style={{ width: `${Math.round(progress * 100)}%` }} />
            </div>
          </div>
        )}
      </div>

      {(notes.length > 0 || upload.error) && (
        <Alert tone="danger" title={t("someNotAdded")}>
          <ul className="mt-1 list-disc ps-5">
            {notes.map((n) => <li key={n}>{n}</li>)}
            {upload.error && uploadMessages(toApiError(upload.error), errorMessage).map((m) => <li key={m}>{m}</li>)}
          </ul>
        </Alert>
      )}

      {photos.length === 0 ? (
        <Card className="p-6 text-center text-sm text-muted">{t("none")}</Card>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} onDragEnd={onDragEnd} accessibility={{ announcements, screenReaderInstructions: { draggable: t("dnd.instructions") } }}>
          <SortableContext items={photos.map((p) => p.id)} strategy={rectSortingStrategy}>
            <ol aria-label={t("listLabel")} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {photos.map((p, i) => (
                <PhotoTile
                  key={p.id}
                  photo={p}
                  index={i}
                  total={photos.length}
                  busy={reorder.isPending}
                  onMove={(to) => move(i, to)}
                  onEdit={() => setEditing(p)}
                  onDelete={() => setDeleting(p)}
                />
              ))}
            </ol>
          </SortableContext>
        </DndContext>
      )}

      <AltTextDialog orgId={orgId} listingId={listingId} photo={editing} onClose={() => setEditing(null)} />
      <DeletePhoto orgId={orgId} listingId={listingId} photo={deleting} index={deleting ? photos.findIndex((p) => p.id === deleting.id) : -1} onClose={() => setDeleting(null)} />
    </div>
  );
}

/** Server 400s: `{"images[2]": "Unsupported file type…"}` or `{detail: "Max 20 images…"}`. */
function uploadMessages(e: ApiError, errorMessage: (e: unknown) => string): string[] {
  const fields = Object.entries(e.fields).map(([k, v]) => {
    const m = /^images\[(\d+)\]$/.exec(k);
    return m ? `#${Number(m[1]) + 1}: ${v[0]}` : v[0];
  });
  return fields.length ? fields : [errorMessage(e)];
}

function PhotoTile({
  photo,
  index,
  total,
  busy,
  onMove,
  onEdit,
  onDelete,
}: {
  photo: ListingImage;
  index: number;
  total: number;
  busy: boolean;
  onMove: (to: number) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const t = useTranslations("listings.photos");
  const { attributes, listeners, setNodeRef, setActivatorNodeRef, transform, transition, isDragging } = useSortable({ id: photo.id });
  const n = index + 1;
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      className={cn("overflow-hidden rounded-card border border-default bg-surface", isDragging && "relative z-10 shadow-lg")}
    >
      <div className="relative">
        {/* eslint-disable-next-line @next/next/no-img-element -- photo hosts vary */}
        <img src={photo.thumbnail_url || photo.url || ""} alt={photo.alt_text || t("photoN", { n })} className="aspect-[4/3] w-full object-cover" />
        {index === 0 && <span className="absolute start-2 top-2 rounded-full bg-surface/90 px-2 py-0.5 text-xs font-medium text-default">{t("cover")}</span>}
      </div>
      <div className="flex items-center gap-1 p-2">
        <IconButton ref={setActivatorNodeRef} {...attributes} {...listeners} aria-label={t("drag", { n })} size="sm" className="cursor-grab touch-none">
          <GripVertical aria-hidden />
        </IconButton>
        <IconButton aria-label={t("moveEarlier", { n })} size="sm" disabled={index === 0 || busy} onClick={() => onMove(index - 1)}>
          <ArrowLeft aria-hidden className="rtl:-scale-x-100" />
        </IconButton>
        <IconButton aria-label={t("moveLater", { n })} size="sm" disabled={index === total - 1 || busy} onClick={() => onMove(index + 1)}>
          <ArrowRight aria-hidden className="rtl:-scale-x-100" />
        </IconButton>
        <p className={cn("min-w-0 flex-1 truncate text-xs", photo.alt_text ? "text-muted" : "text-warning-fg")} dir="auto">
          {photo.alt_text || t("noAlt")}
        </p>
        <IconButton aria-label={t("editAlt", { n })} size="sm" onClick={onEdit}>
          <Pencil aria-hidden />
        </IconButton>
        <IconButton aria-label={t("delete", { n })} size="sm" onClick={onDelete}>
          <Trash2 aria-hidden />
        </IconButton>
      </div>
    </li>
  );
}

function AltTextDialog({ orgId, listingId, photo, onClose }: { orgId: string; listingId: string; photo: ListingImage | null; onClose: () => void }) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("listings.photos");
  const update = useUpdateListingPhoto(orgId, listingId);
  const [value, setValue] = useState("");
  const [forId, setForId] = useState<string | null>(null);
  if (photo && forId !== photo.id) {
    // New photo opened: start from its saved text (state reset during render, no effect).
    setForId(photo.id);
    setValue(photo.alt_text ?? "");
    update.reset();
  }
  const error = update.error ? toApiError(update.error) : null;
  return (
    <Dialog open={photo != null} onOpenChange={(o) => { if (!o) { setForId(null); onClose(); } }}>
      <DialogContent
        size="sm"
        title={t("altTitle")}
        description={t("altHelp")}
        footer={
          <>
            <Button variant="secondary" onClick={() => { setForId(null); onClose(); }}>{t("cancel")}</Button>
            <Button type="submit" form="photo-alt-form" loading={update.isPending}>{t("save")}</Button>
          </>
        }
      >
        <form
          id="photo-alt-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!photo) return;
            update.mutate({ imageId: photo.id, alt_text: value.trim() }, { onSuccess: () => { setForId(null); onClose(); } });
          }}
          className="space-y-3"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- photo hosts vary */}
          {photo && <img src={photo.thumbnail_url || photo.url || ""} alt="" className="aspect-[4/3] w-full rounded-card object-cover" />}
          <Field label={t("altLabel")} error={error?.fields.alt_text?.[0]}>
            <Input value={value} maxLength={250} onChange={(e) => setValue(e.target.value)} placeholder={t("altPlaceholder")} />
          </Field>
          {error && !error.fields.alt_text && <Alert tone="danger" title={errorMessage(error)} />}
        </form>
      </DialogContent>
    </Dialog>
  );
}

function DeletePhoto({ orgId, listingId, photo, index, onClose }: { orgId: string; listingId: string; photo: ListingImage | null; index: number; onClose: () => void }) {
  const t = useTranslations("listings.photos");
  const remove = useDeleteListingPhoto(orgId, listingId);
  return (
    <ConfirmDialog
      open={photo != null}
      onOpenChange={(o) => !o && onClose()}
      title={t("deleteTitle")}
      description={index === 0 ? t("deleteCoverBody") : t("deleteBody", { n: index + 1 })}
      confirmLabel={t("deleteConfirm")}
      cancelLabel={t("cancel")}
      destructive
      onConfirm={() => remove.mutateAsync(photo!.id)}
    >
      {/* eslint-disable-next-line @next/next/no-img-element -- photo hosts vary */}
      {photo && <img src={photo.thumbnail_url || photo.url || ""} alt="" className="mt-2 aspect-[4/3] w-full rounded-card object-cover" />}
    </ConfirmDialog>
  );
}
