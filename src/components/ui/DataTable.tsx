"use client";

/**
 * DataTable — TanStack Table with the states every list screen needs
 * (FRONTEND_DESIGN_SYSTEM §6 "Table"): loading rows, empty, error, sortable
 * headers (aria-sort), sticky header, comfortable/compact density, column
 * visibility, row selection with a bulk-action bar, and a card list below
 * `md` when `renderCard` is given.
 *
 * Sorting is client-side by default. For server-sorted lists pass `sorting`
 * + `onSortingChange` (the table then doesn't reorder rows itself).
 *
 * Column options live in `meta`: { label (menus, cards, sr), align: "end",
 * headerClassName, cellClassName }. Give every column an `id` or accessorKey.
 */
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type OnChangeFn,
  type Row,
  type RowSelectionState,
  type SortingState,
  type VisibilityState,
} from "@tanstack/react-table";
import { ArrowDown, ArrowUp, ArrowUpDown, Columns3 } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { Button } from "./Button";
import { ErrorState } from "./ErrorState";
import { SkeletonRows } from "./Skeleton";
import { presenceClass, useListPresence, type Presence } from "@/lib/motion";
import { Popover, PopoverContent, PopoverTrigger } from "./Popover";
import { useTranslations } from "next-intl";

export type DataTableColumnMeta = {
  label?: string;
  align?: "start" | "end";
  headerClassName?: string;
  cellClassName?: string;
};

declare module "@tanstack/react-table" {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars, @typescript-eslint/no-empty-object-type -- TanStack's augmentation signature
  interface ColumnMeta<TData, TValue> extends DataTableColumnMeta {}
}

export type DataTableProps<T> = {
  data: T[];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- column value types differ per column
  columns: ColumnDef<T, any>[];
  getRowId: (row: T) => string;
  /** Accessible name of the table (visually hidden caption). */
  caption: string;
  loading?: boolean;
  error?: unknown;
  onRetry?: () => void;
  /** Shown when there are no rows (and not loading/error). */
  empty?: ReactNode;
  density?: "comfortable" | "compact";
  sorting?: SortingState;
  onSortingChange?: OnChangeFn<SortingState>;
  /** Row selection with a bulk bar; `bulkActions` receives the selected rows. */
  selectable?: boolean;
  bulkActions?: (rows: T[], clear: () => void) => ReactNode;
  /** Show the column visibility menu. */
  columnToggle?: boolean;
  initialColumnVisibility?: VisibilityState;
  /** Names a row for its selection checkbox ("Select row: DHA plot"). */
  rowLabel?: (row: T) => string;
  /** Mobile (< md) card for a row; without it the table scrolls horizontally. */
  renderCard?: (row: T) => ReactNode;
  /**
   * Rows with nothing focusable (no links or buttons): make the scroll area a labelled Tab stop so keyboard
   * users can scroll a wide table (axe `scrollable-region-focusable`).
   */
  focusableScroll?: boolean;
  /** Text overrides (defaults from the `ui.table` messages). */
  labels?: Partial<{ selectAll: string; selectRow: string; selected: (n: number) => string; clear: string; columns: string }>;
  className?: string;
};

export function DataTable<T>({
  data,
  columns,
  getRowId,
  caption,
  loading = false,
  error,
  onRetry,
  empty,
  density = "comfortable",
  sorting: controlledSorting,
  onSortingChange,
  selectable = false,
  bulkActions,
  columnToggle = false,
  initialColumnVisibility,
  rowLabel,
  renderCard,
  focusableScroll = false,
  labels,
  className,
}: DataTableProps<T>) {
  const tt = useTranslations("ui.table");
  const l = {
    selectAll: tt("selectAll"),
    selectRow: tt("selectRow"),
    selected: (count: number) => tt("selected", { count }),
    clear: tt("clear"),
    columns: tt("columns"),
    ...labels,
  };
  const [ownSorting, setOwnSorting] = useState<SortingState>([]);
  const [rowSelection, setRowSelection] = useState<RowSelectionState>({});
  const [columnVisibility, setColumnVisibility] = useState<VisibilityState>(initialColumnVisibility ?? {});
  const manualSorting = !!onSortingChange;
  const nameRow = (row: T) => (rowLabel ? `${l.selectRow}: ${rowLabel(row)}` : l.selectRow);

  const selectColumn: ColumnDef<T> = {
    id: "__select",
    enableSorting: false,
    enableHiding: false,
    meta: { headerClassName: "w-10", cellClassName: "w-10" },
    header: ({ table }) => (
      <Checkbox
        label={l.selectAll}
        checked={table.getIsAllRowsSelected()}
        indeterminate={table.getIsSomeRowsSelected()}
        onChange={() => table.toggleAllRowsSelected()}
      />
    ),
    cell: ({ row }) => (
      <Checkbox label={nameRow(row.original)} checked={row.getIsSelected()} onChange={() => row.toggleSelected()} />
    ),
  };

  // TanStack returns unstable functions; React Compiler skips memoizing this component (expected).
  // eslint-disable-next-line react-hooks/incompatible-library
  const table = useReactTable({
    data,
    columns: selectable ? [selectColumn, ...columns] : columns,
    getRowId: (row) => getRowId(row),
    state: { sorting: controlledSorting ?? ownSorting, rowSelection, columnVisibility },
    onSortingChange: onSortingChange ?? setOwnSorting,
    manualSorting,
    enableRowSelection: selectable,
    onRowSelectionChange: setRowSelection,
    onColumnVisibilityChange: setColumnVisibility,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: manualSorting ? undefined : getSortedRowModel(),
  });

  // Drop selections of rows that are no longer in the data (new page, filter).
  useEffect(() => {
    const ids = new Set(data.map(getRowId));
    setRowSelection((sel) => {
      const kept = Object.fromEntries(Object.entries(sel).filter(([id]) => ids.has(id)));
      return Object.keys(kept).length === Object.keys(sel).length ? sel : kept;
    });
  }, [data, getRowId]);

  const selectedRows = table.getSelectedRowModel().rows.map((r) => r.original);
  const clear = () => table.resetRowSelection();
  const pad = density === "compact" ? "px-3 py-1.5" : "px-4 py-3";
  const rows = table.getRowModel().rows;
  // UX-AUD-009: a few rows added or removed fade in or out; a new page or filter just renders.
  const present = useListPresence(rows, (r) => r.id);
  const columnLabel = (c: { id: string; columnDef: ColumnDef<T> }) =>
    c.columnDef.meta?.label ?? (typeof c.columnDef.header === "string" ? c.columnDef.header : c.id);

  let body: ReactNode = null;
  if (error) body = <ErrorState error={error} onRetry={onRetry} />;
  else if (!loading && rows.length === 0) body = empty ?? null;

  return (
    <div className={cn("rounded-card border border-default bg-surface", className)}>
      {(columnToggle || (selectable && selectedRows.length > 0)) && (
        <div
          className={cn(
            "min-h-12 items-center gap-2 border-b border-default px-3 py-2",
            // Cards (< md) have no columns to toggle: hide a toolbar that would only hold that menu.
            renderCard && !(selectable && selectedRows.length > 0) ? "hidden md:flex" : "flex",
          )}
        >
          {selectable && selectedRows.length > 0 ? (
            <div role="status" className="flex flex-1 flex-wrap items-center gap-2">
              <span className="text-sm font-medium text-default">{l.selected(selectedRows.length)}</span>
              {bulkActions?.(selectedRows, clear)}
              <Button variant="ghost" size="sm" onClick={clear}>{l.clear}</Button>
            </div>
          ) : (
            <span className="flex-1" />
          )}
          {columnToggle && (
            <Popover>
              <PopoverTrigger asChild>
                <Button variant="secondary" size="sm" className={cn(renderCard && "hidden md:inline-flex")}><Columns3 aria-hidden className="size-4" />{l.columns}</Button>
              </PopoverTrigger>
              <PopoverContent align="end" className="w-56" aria-label={l.columns}>
                <fieldset className="space-y-1">
                  <legend className="sr-only">{l.columns}</legend>
                  {table.getAllLeafColumns().filter((c) => c.getCanHide()).map((c) => (
                    <label key={c.id} className="flex cursor-pointer items-center gap-2 rounded-control px-1 py-1 text-sm hover:bg-subtle">
                      <input type="checkbox" className="size-4 accent-[var(--ds-brand-solid)]" checked={c.getIsVisible()} onChange={c.getToggleVisibilityHandler()} />
                      {columnLabel(c)}
                    </label>
                  ))}
                </fieldset>
              </PopoverContent>
            </Popover>
          )}
        </div>
      )}

      <div
        className={cn("overflow-x-auto", renderCard && "hidden md:block", focusableScroll && "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus")}
        aria-busy={loading || undefined}
        {...(focusableScroll ? { tabIndex: 0, role: "region", "aria-label": caption } : {})}
      >
        <table className="w-full border-collapse text-sm">
          <caption className="sr-only">{caption}</caption>
          <thead className="sticky top-0 z-[1] bg-subtle">
            {table.getHeaderGroups().map((hg) => (
              <tr key={hg.id} className="border-b border-default">
                {hg.headers.map((h) => {
                  const meta = h.column.columnDef.meta;
                  const sorted = h.column.getIsSorted();
                  const canSort = h.column.getCanSort();
                  const content = h.isPlaceholder ? null : flexRender(h.column.columnDef.header, h.getContext());
                  return (
                    <th
                      key={h.id}
                      scope="col"
                      aria-sort={canSort ? (sorted === "asc" ? "ascending" : sorted === "desc" ? "descending" : "none") : undefined}
                      className={cn(
                        "whitespace-nowrap font-medium text-muted",
                        density === "compact" ? "px-3 py-2" : "px-4 py-2.5",
                        meta?.align === "end" ? "text-end" : "text-start",
                        meta?.headerClassName,
                      )}
                    >
                      {canSort ? (
                        <button
                          type="button"
                          onClick={h.column.getToggleSortingHandler()}
                          className={cn(
                            "-mx-1 inline-flex items-center gap-1 rounded-control px-1 hover:text-default focus-visible:outline-2 focus-visible:outline-focus",
                            meta?.align === "end" && "flex-row-reverse",
                          )}
                        >
                          {content}
                          {sorted === "asc" ? <ArrowUp aria-hidden className="size-3.5" /> : sorted === "desc" ? <ArrowDown aria-hidden className="size-3.5" /> : <ArrowUpDown aria-hidden className="size-3.5 opacity-50" />}
                        </button>
                      ) : (
                        content
                      )}
                    </th>
                  );
                })}
              </tr>
            ))}
          </thead>
          {!body && !loading && (
            <tbody className="animate-ds-content-in divide-y divide-default">
              {present.map(({ item: row, presence }) => (
                <tr
                  key={row.id}
                  aria-hidden={presence === "exit" || undefined}
                  className={cn("hover:bg-subtle/60", row.getIsSelected() && "bg-brand-subtle", presenceClass(presence))}
                >
                  {row.getVisibleCells().map((cell) => {
                    const meta = cell.column.columnDef.meta;
                    return (
                      <td key={cell.id} className={cn(pad, "text-default", meta?.align === "end" && "text-end tabular-nums", meta?.cellClassName)}>
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          )}
        </table>
        {loading && <SkeletonRows rows={5} />}
      </div>

      {renderCard && (
        <div className="md:hidden" aria-busy={loading || undefined}>
          {loading ? <SkeletonRows rows={4} /> : !body && (
            <ul aria-label={caption} className="animate-ds-content-in divide-y divide-default">
              {present.map(({ item: row, presence }: { item: Row<T>; presence: Presence }) => (
                <li key={row.id} aria-hidden={presence === "exit" || undefined} className={cn("flex items-start gap-3 p-4", presenceClass(presence))}>
                  {selectable && <Checkbox label={nameRow(row.original)} checked={row.getIsSelected()} onChange={() => row.toggleSelected()} />}
                  <div className="min-w-0 flex-1">{renderCard(row.original)}</div>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {/* Error/empty once, under whichever view is showing (not duplicated per view). */}
      {body}
    </div>
  );
}

function Checkbox({ label, checked, indeterminate = false, onChange }: { label: string; checked: boolean; indeterminate?: boolean; onChange: () => void }) {
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate && !checked;
  }, [indeterminate, checked]);
  return (
    <input
      ref={ref}
      type="checkbox"
      aria-label={label}
      checked={checked}
      onChange={onChange}
      className="size-4 cursor-pointer align-middle accent-[var(--ds-brand-solid)]"
    />
  );
}
