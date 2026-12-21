"use client";

/** The agent's own licence number (UAE: BRN), needed to publish listings there. Shown when you have an agent profile (FBG-078). */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorState } from "@/components/ui/ErrorState";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { Skeleton } from "@/components/ui/Skeleton";
import { Alert, Card, CardHeader } from "@/components/ui/Surface";
import { useToast } from "@/components/ui/Toast";
import { api } from "@/lib/api";
import { toApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";

type AgentMe = { license_number?: string | null };
const KEY = ["account", "agent"] as const;

export function LicenceCard() {
  const t = useTranslations("accountProfile.licence");
  const q = useQuery({ queryKey: KEY, queryFn: async () => (await api.get<AgentMe>("/agents/me/")).data });
  if (q.error && toApiError(q.error).kind === "not_found") return null;
  return (
    <Card>
      <CardHeader title={t("title")} description={t("body")} level={2} />
      <div className="px-5 pb-5">
        {q.isPending ? <Skeleton className="h-16 w-full" /> : q.error ? <ErrorState error={q.error} onRetry={() => q.refetch()} /> : <LicenceForm saved={q.data.license_number ?? ""} />}
      </div>
    </Card>
  );
}

function LicenceForm({ saved }: { saved: string }) {
  const errorMessage = useErrorMessage();
  const t = useTranslations("accountProfile.licence");
  const toast = useToast();
  const qc = useQueryClient();
  const [value, setValue] = useState(saved);
  const save = useMutation({
    mutationFn: async (license_number: string) => (await api.patch<AgentMe>("/agents/me/", { license_number })).data,
    onSuccess: (data) => {
      qc.setQueryData(KEY, data);
      setValue(data.license_number ?? "");
      toast({ tone: "success", title: t("saved") });
    },
  });
  const fieldError = save.error ? toApiError(save.error).fields.license_number?.[0] : undefined;
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (value.trim() !== saved) save.mutate(value.trim());
      }}
    >
      <Field label={t("label")} helper={t("help")} error={fieldError}>
        <Input
          dir="ltr"
          autoComplete="off"
          maxLength={100}
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            save.reset();
          }}
        />
      </Field>
      {save.error && !fieldError && <Alert tone="danger" title={t("failed")}>{errorMessage(save.error)}</Alert>}
      <Button type="submit" loading={save.isPending} disabled={value.trim() === saved} done={save.isSuccess}>
        {t("save")}
      </Button>
    </form>
  );
}
