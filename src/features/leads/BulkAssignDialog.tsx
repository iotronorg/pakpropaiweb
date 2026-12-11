"use client";

/**
 * SCR-ORG-013 bulk assign (FE-CRM-008): give the selected leads on the Leads list to one agent.
 * Agents come from `leads/tasks/assignees/` (the organization's agents — the same set
 * `leads/bulk-assign/` accepts). Leads already with the chosen agent are skipped by the server.
 */
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogContent } from "@/components/ui/Dialog";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Select } from "@/components/ui/Select";
import { SkeletonRows } from "@/components/ui/Skeleton";
import { Alert } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { useErrorMessage } from "@/lib/api/use-error-message";
import { BULK_ASSIGN_MAX, useAssignees, useBulkAssign, type LeadRow } from "./api";

export function BulkAssignDialog({
  orgId,
  leads,
  open,
  onOpenChange,
  onDone,
}: {
  orgId: string;
  leads: LeadRow[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onDone: () => void;
}) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("leadList.bulk");
  const toast = useToast();
  const agents = useAssignees(orgId, open);
  const assign = useBulkAssign(orgId);
  const [agentId, setAgentId] = useState("");
  const [error, setError] = useState<string | null>(null);
  const agent = agents.data?.find((a) => String(a.id) === agentId);
  const already = agent ? leads.filter((l) => l.assigned_agent_id === agent.id).length : 0;
  const tooMany = leads.length > BULK_ASSIGN_MAX;

  const close = (o: boolean) => {
    if (!o) {
      setError(null);
      setAgentId("");
    }
    onOpenChange(o);
  };

  const submit = () => {
    if (!agent) return;
    setError(null);
    assign.mutate(
      { leadIds: leads.map((l) => l.id), agentId: agent.id },
      {
        onSuccess: (assigned) => {
          toast({
            tone: "success",
            title: assigned > 0 ? t("done", { count: assigned, name: agent.name }) : t("doneNone", { name: agent.name }),
          });
          onDone();
          close(false);
        },
        onError: (e) => setError(errorMessage(e)),
      },
    );
  };

  return (
    <Dialog open={open} onOpenChange={close}>
      {open && (
        <DialogContent
          title={t("title", { count: leads.length })}
          description={t("body")}
          size="sm"
          footer={
            <>
              <Button variant="secondary" onClick={() => close(false)}>
                {t("cancel")}
              </Button>
              <Button onClick={submit} loading={assign.isPending} disabled={!agent || tooMany}>
                {t("submit")}
              </Button>
            </>
          }
        >
          {agents.isPending ? (
            <SkeletonRows rows={2} />
          ) : agents.error ? (
            <ErrorState error={agents.error} onRetry={() => agents.refetch()} />
          ) : (agents.data ?? []).length === 0 ? (
            <p className="text-sm text-muted">{t("noAgents")}</p>
          ) : (
            <div className="space-y-3">
              <Field label={t("agent")} helper={already > 0 ? t("already", { count: already }) : undefined}>
                <Select
                  value={agentId}
                  onValueChange={setAgentId}
                  placeholder={t("agentPlaceholder")}
                  options={(agents.data ?? []).map((a) => ({ value: String(a.id), label: a.name }))}
                />
              </Field>
              {tooMany && <Alert tone="warning" title={t("tooMany", { max: BULK_ASSIGN_MAX })} />}
            </div>
          )}
          {error && <Alert tone="danger" title={error} className="mt-3" />}
        </DialogContent>
      )}
    </Dialog>
  );
}
