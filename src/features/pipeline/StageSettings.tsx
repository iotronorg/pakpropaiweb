"use client";

/**
 * SCR-ORG-103 Pipeline stage settings (FE-CRM-003, `pipeline.configure` = owner / org admin).
 * Each change is saved at once (the backend has one endpoint per change):
 * rename (on blur / Enter), kind (open / won / lost; only on an empty stage),
 * reorder with Up / Down, archive (its leads move to a chosen stage), add.
 */
import { Archive, ArrowDown, ArrowUp, Plus } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/Dialog";
import { ErrorState } from "@/components/ui/ErrorState";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Sheet, SheetContent } from "@/components/ui/Sheet";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { IconButton } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { useErrorMessage } from "@/lib/api/use-error-message";
import {
  MAX_STAGES,
  STAGE_KINDS,
  useAddStage,
  useArchiveStage,
  useReorderStages,
  useStageSettings,
  useUpdateStage,
  type StageRow,
} from "./api";

export function StageSettings({ orgId, open, onOpenChange }: { orgId: string; open: boolean; onOpenChange: (o: boolean) => void }) {
  const t = useTranslations("pipeline.settings");
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      {open && (
        <SheetContent title={t("title")} description={t("body")} width="md">
          <Stages orgId={orgId} />
        </SheetContent>
      )}
    </Sheet>
  );
}

function Stages({ orgId }: { orgId: string }) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("pipeline.settings");
  const toast = useToast();
  const query = useStageSettings(orgId, true);
  const reorder = useReorderStages(orgId);
  const [archiving, setArchiving] = useState<StageRow | null>(null);
  const fail = (e: unknown) => toast({ tone: "error", title: t("failed"), description: errorMessage(e) });

  if (query.isPending) return <SkeletonRows rows={5} />;
  if (query.error) return <ErrorState error={query.error} onRetry={() => query.refetch()} />;
  const rows = query.data;

  function shift(i: number, by: -1 | 1) {
    const order = rows.map((r) => r.id);
    const j = i + by;
    [order[i], order[j]] = [order[j]!, order[i]!];
    reorder.mutate(order, { onError: fail });
  }

  return (
    <div className="space-y-5">
      <ol className="space-y-2">
        {rows.map((s, i) => (
          <StageRowEditor
            key={`${s.id}:${s.name}:${s.kind}`}
            orgId={orgId}
            stage={s}
            index={i}
            total={rows.length}
            busy={reorder.isPending}
            onShift={(by) => shift(i, by)}
            onArchive={() => setArchiving(s)}
          />
        ))}
      </ol>
      <AddStage orgId={orgId} rows={rows} />
      {archiving && <ArchiveDialog orgId={orgId} stage={archiving} rows={rows} onClose={() => setArchiving(null)} />}
    </div>
  );
}

function StageRowEditor({
  orgId,
  stage,
  index,
  total,
  busy,
  onShift,
  onArchive,
}: {
  orgId: string;
  stage: StageRow;
  index: number;
  total: number;
  busy: boolean;
  onShift: (by: -1 | 1) => void;
  onArchive: () => void;
}) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("pipeline.settings");
  const tk = useTranslations("pipeline.kinds");
  const toast = useToast();
  const update = useUpdateStage(orgId);
  const [name, setName] = useState(stage.name);
  const fail = (e: unknown) => toast({ tone: "error", title: t("failed"), description: errorMessage(e) });

  function rename() {
    const next = name.trim();
    if (!next || next === stage.name) return setName(stage.name);
    update.mutate({ id: stage.id, name: next }, { onSuccess: () => toast({ tone: "success", title: t("renamed", { name: next }) }), onError: (e) => { setName(stage.name); fail(e); } });
  }

  return (
    <li className="flex flex-wrap items-center gap-2 rounded-card border border-default bg-surface p-2">
      <span className="w-5 text-center text-xs tabular-nums text-muted" aria-hidden>
        {index + 1}
      </span>
      <Input
        aria-label={t("name", { n: index + 1 })}
        value={name}
        maxLength={60}
        onChange={(e) => setName(e.target.value)}
        onBlur={rename}
        onKeyDown={(e) => e.key === "Enter" && (e.currentTarget as HTMLInputElement).blur()}
        className="min-w-0 flex-1"
        dir="auto"
      />
      <Select
        aria-label={t("kind", { name: stage.name })}
        value={stage.kind}
        disabled={update.isPending}
        onValueChange={(kind) => update.mutate({ id: stage.id, kind }, { onError: fail })}
        options={STAGE_KINDS.map((k) => ({ value: k, label: tk(k) }))}
        className="w-28"
      />
      <div className="flex items-center">
        <IconButton size="sm" aria-label={t("up", { name: stage.name })} disabled={busy || index === 0} onClick={() => onShift(-1)}>
          <ArrowUp aria-hidden />
        </IconButton>
        <IconButton size="sm" aria-label={t("down", { name: stage.name })} disabled={busy || index === total - 1} onClick={() => onShift(1)}>
          <ArrowDown aria-hidden />
        </IconButton>
        <IconButton size="sm" aria-label={t("archive", { name: stage.name })} onClick={onArchive}>
          <Archive aria-hidden />
        </IconButton>
      </div>
    </li>
  );
}

function ArchiveDialog({ orgId, stage, rows, onClose }: { orgId: string; stage: StageRow; rows: StageRow[]; onClose: () => void }) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("pipeline.settings");
  const toast = useToast();
  const archive = useArchiveStage(orgId);
  const others = rows.filter((r) => r.id !== stage.id);
  const hasLeads = (stage.count ?? 0) > 0;
  const [moveTo, setMoveTo] = useState(others.find((r) => r.kind === "open")?.id ?? others[0]?.id ?? "");
  const [error, setError] = useState<string | null>(null);
  return (
    <ConfirmDialog
      open
      onOpenChange={(o) => !o && onClose()}
      title={t("archiveTitle", { name: stage.name })}
      description={hasLeads ? t("archiveBodyLeads", { count: stage.count ?? 0 }) : t("archiveBody")}
      confirmLabel={t("archiveConfirm")}
      destructive
      onConfirm={() =>
        archive.mutateAsync(
          { id: stage.id, moveTo: hasLeads ? moveTo : undefined },
          {
            onSuccess: (r) => {
              toast({ tone: "success", title: t("archived", { name: stage.name, count: r.moved }) });
              onClose();
            },
            onError: (e) => setError(errorMessage(e)),
          },
        ).catch(() => undefined)
      }
    >
      {hasLeads && (
        <Select
          aria-label={t("moveTo")}
          value={moveTo}
          onValueChange={setMoveTo}
          options={others.map((r) => ({ value: r.id, label: r.name }))}
          className="mt-3 w-full"
        />
      )}
      {error && <p className="mt-2 text-sm text-[var(--ds-danger-fg)]" role="alert">{error}</p>}
    </ConfirmDialog>
  );
}

function AddStage({ orgId, rows }: { orgId: string; rows: StageRow[] }) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("pipeline.settings");
  const tk = useTranslations("pipeline.kinds");
  const toast = useToast();
  const add = useAddStage(orgId);
  const [name, setName] = useState("");
  const [kind, setKind] = useState<string>("open");
  const full = rows.length >= MAX_STAGES;
  const duplicate = rows.some((r) => r.name.trim().toLowerCase() === name.trim().toLowerCase());
  // New open stages go before the first won/lost one, so closed stages stay at the end.
  const lastOpen = [...rows].reverse().find((r) => r.kind === "open");
  return (
    <form
      className="space-y-2 border-t border-default pt-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (!name.trim() || duplicate || full) return;
        add.mutate(
          { name: name.trim(), kind, ...(kind === "open" && lastOpen ? { after: lastOpen.id } : {}) },
          {
            onSuccess: () => {
              toast({ tone: "success", title: t("added", { name: name.trim() }) });
              setName("");
            },
            onError: (e) => toast({ tone: "error", title: t("failed"), description: errorMessage(e) }),
          },
        );
      }}
    >
      <h3 className="text-sm font-semibold text-default">{t("addTitle")}</h3>
      <div className="flex flex-wrap items-center gap-2">
        <Input aria-label={t("newName")} placeholder={t("newName")} value={name} maxLength={60} onChange={(e) => setName(e.target.value)} className="min-w-0 flex-1" dir="auto" disabled={full} />
        <Select aria-label={t("newKind")} value={kind} onValueChange={setKind} options={STAGE_KINDS.map((k) => ({ value: k, label: tk(k) }))} className="w-28" disabled={full} />
        <Button type="submit" loading={add.isPending} disabled={full || !name.trim() || duplicate}>
          <Plus aria-hidden className="size-4" />
          {t("add")}
        </Button>
      </div>
      {duplicate && name.trim() && <p className="text-xs text-[var(--ds-danger-fg)]">{t("duplicate")}</p>}
      {full && <p className="text-xs text-muted">{t("full", { n: MAX_STAGES })}</p>}
    </form>
  );
}
