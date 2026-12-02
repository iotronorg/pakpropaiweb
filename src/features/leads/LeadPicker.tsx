"use client";

/**
 * Lead picker for the new-viewing and new-task dialogs: searches `leads/?q=` on the server
 * (name or phone prefix), so every visible lead can be found — not just the first 100
 * (KI-FE-046/047). A preselected lead that isn't on the first page gets its label from
 * `leads/{id}/`.
 */
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { Combobox } from "@/components/ui/Combobox";
import { formatPhone } from "@/lib/format";
import type { WorkspaceOrgId } from "@/lib/session/types";
import { useLead, useLeadSearch } from "./api";

const DEBOUNCE_MS = 250;

export function LeadPicker({
  orgId,
  value,
  onChange,
  invalid,
  enabled = true,
}: {
  orgId: WorkspaceOrgId;
  value: string | null;
  onChange: (id: string | null) => void;
  invalid?: boolean;
  enabled?: boolean;
}) {
  const t = useTranslations("leadPicker");
  const [typed, setTyped] = useState("");
  const [q, setQ] = useState("");
  useEffect(() => {
    const id = setTimeout(() => setQ(typed.trim()), DEBOUNCE_MS);
    return () => clearTimeout(id);
  }, [typed]);
  const search = useLeadSearch(orgId, q, enabled);
  const options = (search.data?.items ?? []).map((l) => ({
    value: l.id,
    label: l.name || t("unnamed"),
    description: l.phone ? formatPhone(l.phone) : undefined,
  }));
  const listed = value != null && options.some((o) => o.value === value);
  const preset = useLead(orgId, value ?? "", enabled && value != null && search.isSuccess && !listed && q === "");
  const selectedOptions = preset.data ? [{ value: preset.data.id, label: preset.data.name || t("unnamed") }] : [];
  const pending = search.isPending || typed.trim() !== q;
  return (
    <Combobox
      value={value}
      onChange={onChange}
      options={options}
      selectedOptions={selectedOptions}
      onSearchChange={setTyped}
      loading={search.isFetching || typed.trim() !== q}
      invalid={invalid}
      placeholder={t("placeholder")}
      searchPlaceholder={t("search")}
      emptyText={pending ? t("loading") : q ? t("noMatch") : t("none")}
    />
  );
}
