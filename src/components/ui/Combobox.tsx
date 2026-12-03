"use client";

/**
 * Combobox — searchable picker for long or remote lists (locations, agents,
 * leads). FRONTEND_DESIGN_SYSTEM §6: Radix Select for short fixed lists, this
 * (cmdk in a Popover) for search. Single or multiple selection; client-side
 * filtering, or remote search via `onSearchChange` (filtering is then the
 * server's job). Works inside <Field> like the other controls.
 *
 *   <Field label="Agent"><Combobox options={agents} value={id} onChange={setId} /></Field>
 */
import { Command } from "cmdk";
import { Check, ChevronsUpDown, Loader2, X } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { useFieldControl } from "./Field";
import { controlBox, invalidBorder } from "./Input";
import { Popover, PopoverContent, PopoverTrigger } from "./Popover";
import { useTranslations } from "next-intl";

export type ComboboxOption = { value: string; label: string; description?: string; disabled?: boolean };

type Common = {
  options: ComboboxOption[];
  placeholder?: string;
  searchPlaceholder?: string;
  emptyText?: string;
  loadingText?: string;
  /** Remote search: called as the user types; options are shown as given. */
  onSearchChange?: (search: string) => void;
  loading?: boolean;
  disabled?: boolean;
  invalid?: boolean;
  required?: boolean;
  id?: string;
  "aria-describedby"?: string;
  /** Needed when not inside a <Field>. */
  "aria-label"?: string;
  className?: string;
  /** Text for the clear button; also enables it. */
  clearLabel?: string;
  /** Remote search: the currently selected options, so their labels show before any search. */
  selectedOptions?: ComboboxOption[];
};

export type ComboboxProps =
  | (Common & { multiple?: false; value: string | null; onChange: (value: string | null) => void })
  | (Common & { multiple: true; value: string[]; onChange: (value: string[]) => void });

export function Combobox(props: ComboboxProps) {
  const {
    options,
    placeholder: placeholderProp,
    searchPlaceholder: searchPlaceholderProp,
    emptyText: emptyTextProp,
    loadingText: loadingTextProp,
    onSearchChange,
    loading = false,
    disabled,
    invalid,
    required,
    id,
    className,
    clearLabel,
  } = props;
  const tu = useTranslations("ui");
  const placeholder = placeholderProp ?? tu("select");
  const searchPlaceholder = searchPlaceholderProp ?? tu("search");
  const emptyText = emptyTextProp ?? tu("noMatches");
  const loadingText = loadingTextProp ?? tu("loading");
  const field = useFieldControl({ id, describedBy: props["aria-describedby"], invalid, required });
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");

  const contentId = useId();
  // Labels of chosen options are remembered, so a remote search that no
  // longer returns them doesn't blank the trigger.
  const [chosen, setChosen] = useState<Record<string, string>>({});
  const labelOf = (v: string) =>
    options.find((o) => o.value === v)?.label ?? chosen[v] ?? props.selectedOptions?.find((o) => o.value === v)?.label ?? v;

  const selected = props.multiple ? props.value : props.value ? [props.value] : [];
  const isSelected = (v: string) => selected.includes(v);

  function changeOpen(next: boolean) {
    setOpen(next);
    if (!next && search) {
      setSearch("");
      onSearchChange?.("");
    }
  }

  function choose(v: string) {
    const label = options.find((o) => o.value === v)?.label;
    if (label) setChosen((c) => (c[v] === label ? c : { ...c, [v]: label }));
    if (props.multiple) {
      props.onChange(isSelected(v) ? props.value.filter((x) => x !== v) : [...props.value, v]);
    } else {
      props.onChange(v === props.value ? null : v);
      changeOpen(false);
    }
  }

  function clear() {
    if (props.multiple) props.onChange([]);
    else props.onChange(null);
  }

  let display: ReactNode = <span className="text-subtle">{placeholder}</span>;
  if (selected.length === 1) display = <bdi className="truncate">{labelOf(selected[0])}</bdi>;
  else if (selected.length > 1) display = <span className="truncate"><bdi>{labelOf(selected[0])}</bdi>{` +${selected.length - 1}`}</span>;

  return (
    <Popover open={open} onOpenChange={changeOpen}>
      <div className={cn(controlBox, field.invalid ? invalidBorder : "border-default", "h-9", className)}>
        <PopoverTrigger asChild>
          <button
            type="button"
            id={field.id}
            role="combobox"
            aria-expanded={open}
            aria-haspopup="listbox"
            aria-controls={open ? contentId : undefined}
            aria-label={props["aria-label"]}
            {...field.aria}
            disabled={disabled}
            className="flex h-full min-w-0 flex-1 items-center gap-2 bg-transparent px-3 text-start outline-none disabled:cursor-not-allowed"
          >
            <span className="min-w-0 flex-1 truncate">{display}</span>
            <ChevronsUpDown aria-hidden className="size-4 shrink-0 text-muted" />
          </button>
        </PopoverTrigger>
        {clearLabel && selected.length > 0 && !disabled && (
          <button
            type="button"
            onClick={clear}
            aria-label={clearLabel}
            className="me-1 flex size-7 shrink-0 items-center justify-center rounded-control text-muted hover:bg-subtle hover:text-default focus-visible:outline-2 focus-visible:outline-focus"
          >
            <X aria-hidden className="size-3.5" />
          </button>
        )}
      </div>
      <PopoverContent id={contentId} aria-label={props["aria-label"] ?? searchPlaceholder} className="w-[var(--radix-popover-trigger-width)] min-w-56 p-0" align="start">
        <Command shouldFilter={!onSearchChange} loop label={searchPlaceholder}>
          <Command.Input
            value={search}
            onValueChange={(s) => {
              setSearch(s);
              onSearchChange?.(s);
            }}
            placeholder={searchPlaceholder}
            className="h-10 w-full border-b border-default bg-transparent px-3 text-sm outline-none placeholder:text-subtle"
          />
          <Command.List className="max-h-64 overflow-y-auto p-1">
            {loading ? (
              <Command.Loading>
                <div className="flex items-center gap-2 px-2 py-3 text-sm text-muted" role="status">
                  <Loader2 aria-hidden className="size-4 animate-spin motion-reduce:animate-none" />
                  {loadingText}
                </div>
              </Command.Loading>
            ) : (
              <Command.Empty className="px-2 py-3 text-sm text-muted">{emptyText}</Command.Empty>
            )}
            {!loading &&
              options.map((o) => (
                <Command.Item
                  key={o.value}
                  value={o.value}
                  keywords={[o.label, o.description ?? ""]}
                  disabled={o.disabled}
                  onSelect={() => choose(o.value)}
                  data-checked={isSelected(o.value) || undefined}
                  className={cn(
                    "flex cursor-default select-none items-start gap-2 rounded-control px-2 py-1.5 text-sm outline-none",
                    "data-[selected=true]:bg-subtle data-[disabled=true]:pointer-events-none data-[disabled=true]:opacity-50",
                  )}
                >
                  <Check aria-hidden className={cn("mt-0.5 size-4 shrink-0 text-brand-fg", !isSelected(o.value) && "invisible")} />
                  <span className="min-w-0">
                    <bdi className="block truncate text-default">{o.label}</bdi>
                    {o.description && <bdi className="block truncate text-xs text-muted">{o.description}</bdi>}
                    {isSelected(o.value) && <span className="sr-only">, selected</span>}
                  </span>
                </Command.Item>
              ))}
          </Command.List>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
