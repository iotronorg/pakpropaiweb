"use client";

/** Gallery section for FE-FOUND-021 primitives (development builds only). */
import type { ColumnDef } from "@tanstack/react-table";
import { useState } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Combobox, type ComboboxOption } from "@/components/ui/Combobox";
import { DataTable } from "@/components/ui/DataTable";
import { Field } from "@/components/ui/Field";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/Popover";
import { StatTile } from "@/components/ui/StatTile";
import { Stepper } from "@/components/ui/Stepper";
import { formatMoney } from "@/lib/format";

const AGENTS: ComboboxOption[] = [
  { value: "a1", label: "Ayesha Khan", description: "DHA team · 12 open leads" },
  { value: "a2", label: "Bilal Ahmed", description: "Bahria team · 7 open leads" },
  { value: "a3", label: "محمد علی", description: "Gulberg · on leave", disabled: true },
  { value: "a4", label: "Sara Malik", description: "Rentals · 3 open leads" },
];

type Row = { id: string; title: string; agent: string; price: number; score: number };
const ROWS: Row[] = [
  { id: "p1", title: "10 marla house, DHA Phase 5", agent: "Ayesha Khan", price: 45_000_000, score: 82 },
  { id: "p2", title: "1 kanal plot, Bahria Town", agent: "Bilal Ahmed", price: 18_500_000, score: 64 },
  { id: "p3", title: "2‑bed apartment, Gulberg", agent: "Sara Malik", price: 120_000, score: 41 },
];
const COLUMNS: ColumnDef<Row>[] = [
  { accessorKey: "title", header: "Listing", meta: { label: "Listing" }, cell: ({ getValue }) => <bdi>{getValue<string>()}</bdi> },
  {
    accessorKey: "agent",
    header: "Agent",
    cell: ({ getValue }) => (
      <span className="inline-flex items-center gap-2"><Avatar name={getValue<string>()} size={24} decorative /><bdi>{getValue<string>()}</bdi></span>
    ),
  },
  { accessorKey: "price", header: "Price", meta: { align: "end" }, cell: ({ getValue }) => formatMoney(getValue<number>(), "PKR") },
  { accessorKey: "score", header: "Score", meta: { align: "end" } },
];

export function Batch3Demo() {
  const [agent, setAgent] = useState<string | null>("a1");
  const [agents, setAgents] = useState<string[]>([]);
  const [compact, setCompact] = useState(false);
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile label="New leads" value="1,204" delta={{ value: 12, display: "12 %", comparison: "vs last week" }} />
        <StatTile label="First response" value="4 min" delta={{ value: 3, display: "3 min", comparison: "vs last week", goodWhen: "down" }} />
        <StatTile label="Viewings" value="8" delta={{ value: 0, comparison: "vs last week" }} />
        <StatTile label="Won" value="—" loading />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Avatar name="Ayesha Khan" size={40} />
        <Avatar name="محمد علی" size={32} />
        <Avatar name="+923001234567" size={24} />
        <Avatar name="Broken photo" src="/does-not-exist.jpg" size={40} />
        <Popover>
          <PopoverTrigger asChild><Button variant="secondary">Open popover</Button></PopoverTrigger>
          <PopoverContent aria-label="Quick filters">
            <p className="mb-2 font-medium">Quick filters</p>
            <p className="text-muted">Non‑modal panel anchored to its trigger.</p>
          </PopoverContent>
        </Popover>
      </div>
      <Stepper
        label="New listing"
        current={2}
        steps={[
          { id: "b", label: "Basics" },
          { id: "l", label: "Location" },
          { id: "p", label: "Photos", description: "At least 3" },
          { id: "r", label: "Review" },
        ]}
      />
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="Assigned agent" helper="Search by name or team">
          <Combobox options={AGENTS} value={agent} onChange={setAgent} clearLabel="Clear agent" />
        </Field>
        <Field label="Agents (multiple)">
          <Combobox multiple options={AGENTS} value={agents} onChange={setAgents} placeholder="Any agent" />
        </Field>
      </div>
      <div className="space-y-2">
        <Button variant="ghost" size="sm" onClick={() => setCompact((c) => !c)}>{compact ? "Comfortable" : "Compact"} density</Button>
        <DataTable
          caption="Listings"
          data={ROWS}
          columns={COLUMNS}
          getRowId={(r) => r.id}
          density={compact ? "compact" : "comfortable"}
          selectable
          rowLabel={(r) => r.title}
          columnToggle
          bulkActions={(rows) => <Button size="sm">Assign {rows.length}</Button>}
          renderCard={(r) => (
            <div>
              <p className="font-medium text-default"><bdi>{r.title}</bdi></p>
              <p className="text-sm text-muted"><bdi>{r.agent}</bdi> · {formatMoney(r.price, "PKR")}</p>
            </div>
          )}
        />
      </div>
    </div>
  );
}
