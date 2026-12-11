"use client";

/**
 * Organization picker for console filters and forms (FE-ADMIN-005/006): search by name for roles with
 * `admin.orgs.read`; others type the organization id (the matrix keeps organizations from them).
 */
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Combobox } from "@/components/ui/Combobox";
import { Field } from "@/components/ui/Field";
import { Input } from "@/components/ui/Input";
import { useCan } from "@/lib/permissions/react";
import { useOrgSearch } from "./orgs-api";

/** Organization search for platform admins who may read organizations; others type the id. */
export function OrgPicker({ value, valueName, label, onChange, invalid, helper }: { value: string; /** The name of `value`, when the page knows it (an id from the address). */ valueName?: string; label: string; onChange: (id: string, name: string) => void; invalid?: string; helper?: string }) {
  const t = useTranslations("admin.orgPicker");
  const canOrgs = useCan("admin.orgs.read");
  const [search, setSearch] = useState("");
  const [name, setName] = useState<string | null>(null);
  const orgs = useOrgSearch(search, canOrgs);
  const options = (orgs.data ?? []).map((o) => ({
    value: o.id,
    label: o.name,
  }));

  if (!canOrgs)
    return (
      <Field label={label} helper={helper ?? t("idHelp")} error={invalid}>
        <Input dir="ltr" autoComplete="off" maxLength={36} value={value} onChange={(e) => onChange(e.target.value.trim(), e.target.value.trim())} />
      </Field>
    );
  return (
    <Field label={label} helper={helper} error={invalid}>
      <Combobox
        value={value || null}
        onChange={(id) => {
          const o = options.find((x) => x.value === id);
          setName(o?.label ?? null);
          onChange(id ?? "", o?.label ?? "");
        }}
        options={options}
        onSearchChange={setSearch}
        loading={orgs.isFetching}
        placeholder={t("placeholder")}
        clearLabel={t("clear")}
        selectedOptions={value ? [{ value, label: name ?? (valueName || value) }] : []}
      />
    </Field>
  );
}
