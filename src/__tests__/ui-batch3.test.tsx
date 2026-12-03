/**
 * Design-system primitives batch 3 (FE-FOUND-021): Popover, Avatar, StatTile,
 * Stepper, Combobox (cmdk), DataTable (TanStack Table).
 */
import { act, fireEvent, render as rtlRender, screen, waitFor, within } from "@testing-library/react";
import { axe } from "jest-axe";
import { useState } from "react";
import type { ColumnDef, SortingState } from "@tanstack/react-table";
import { Avatar, initialsOf } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { Combobox, type ComboboxOption } from "@/components/ui/Combobox";
import { DataTable } from "@/components/ui/DataTable";
import { Field } from "@/components/ui/Field";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/Popover";
import { StatTile } from "@/components/ui/StatTile";
import { Stepper } from "@/components/ui/Stepper";
import { TestProviders } from "@/test/render";

/** Primitives always render inside the app's providers (their default texts come from the `ui` messages). */
const render = (ui: React.ReactElement, options?: Parameters<typeof rtlRender>[1]) => rtlRender(ui, { wrapper: TestProviders, ...options });

beforeAll(() => {
  Element.prototype.hasPointerCapture = jest.fn(() => false);
  Element.prototype.releasePointerCapture = jest.fn();
});

describe("Popover", () => {
  it("opens from the trigger, closes on Escape and returns focus", async () => {
    render(
      <Popover>
        <PopoverTrigger asChild><Button>Filters</Button></PopoverTrigger>
        <PopoverContent aria-label="Filters"><button type="button">Apply</button></PopoverContent>
      </Popover>,
    );
    const trigger = screen.getByRole("button", { name: "Filters" });
    fireEvent.click(trigger);
    const dialog = await screen.findByRole("dialog", { name: "Filters" });
    expect(within(dialog).getByRole("button", { name: "Apply" })).toBeInTheDocument();
    fireEvent.keyDown(dialog, { key: "Escape" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await waitFor(() => expect(trigger).toHaveFocus());
  });
});

describe("Avatar", () => {
  it("derives initials from first and last word, incl. Arabic script; never from phone numbers", () => {
    expect(initialsOf("Ayesha Khan")).toBe("AK");
    expect(initialsOf("ali raza malik")).toBe("AM");
    expect(initialsOf("محمد علی")).toBe("مع");
    expect(initialsOf("+923001234567")).toBe("#");
    expect(initialsOf("  ")).toBe("?");
  });

  it("falls back to initials when the photo fails and is named unless decorative", () => {
    const { container, rerender } = render(<Avatar name="Ayesha Khan" src="https://cdn.test/a.jpg" />);
    expect(screen.getByRole("img", { name: "Ayesha Khan" })).toBeInTheDocument();
    fireEvent.error(container.querySelector("img")!);
    expect(screen.getByText("AK")).toBeInTheDocument();
    rerender(<Avatar name="Ayesha Khan" decorative />);
    expect(screen.queryByRole("img")).not.toBeInTheDocument();
  });
});

describe("StatTile", () => {
  it("speaks the delta and colours by meaning, not sign", () => {
    render(
      <>
        <StatTile label="Leads" value="1,204" delta={{ value: 12, display: "12 %", comparison: "vs last week" }} />
        <StatTile label="First response" value="4 min" delta={{ value: 3, display: "3 min", comparison: "vs last week", goodWhen: "down" }} />
        <StatTile label="Viewings" value="8" delta={{ value: 0, comparison: "vs last week" }} />
      </>,
    );
    expect(screen.getByText("Up 12 % vs last week")).toHaveClass("sr-only");
    expect(screen.getByText("Up 12 % vs last week").parentElement).toHaveClass("text-success-fg");
    expect(screen.getByText("Up 3 min vs last week").parentElement).toHaveClass("text-danger-fg");
    expect(screen.getByText("No change vs last week")).toBeInTheDocument();
  });

  it("shows a skeleton while loading", () => {
    const { container } = render(<StatTile label="Leads" value="9" loading />);
    expect(container.firstChild).toHaveAttribute("aria-busy", "true");
    expect(screen.queryByText("9")).not.toBeInTheDocument();
  });
});

describe("Stepper", () => {
  it("marks the current step and speaks each state", async () => {
    const { container } = render(
      <Stepper
        label="New listing"
        current={1}
        steps={[
          { id: "basics", label: "Basics" },
          { id: "location", label: "Location" },
          { id: "photos", label: "Photos", state: "error" },
          { id: "review", label: "Review" },
        ]}
      />,
    );
    const items = within(screen.getByRole("navigation", { name: "New listing" })).getAllByRole("listitem");
    expect(items[1]).toHaveAttribute("aria-current", "step");
    expect(items[0]).toHaveTextContent("Basics, step 1 of 4, completed");
    expect(items[2]).toHaveTextContent("has errors");
    expect(items[3]).toHaveTextContent("not started");
    expect(await axe(container)).toHaveNoViolations();
  });
});

const AGENTS: ComboboxOption[] = [
  { value: "a1", label: "Ayesha Khan", description: "DHA team" },
  { value: "a2", label: "Bilal Ahmed" },
  { value: "a3", label: "Sara Malik", disabled: true },
];

function SingleHarness({ onChange = jest.fn() }: { onChange?: (v: string | null) => void }) {
  const [value, setValue] = useState<string | null>(null);
  return (
    <Field label="Agent">
      <Combobox options={AGENTS} value={value} onChange={(v) => { setValue(v); onChange(v); }} clearLabel="Clear agent" />
    </Field>
  );
}

describe("Combobox", () => {
  it("is labelled by its Field, filters by label and selects with the keyboard", async () => {
    const onChange = jest.fn();
    render(<SingleHarness onChange={onChange} />);
    const trigger = screen.getByRole("combobox", { name: "Agent" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(trigger);
    expect(trigger).toHaveAttribute("aria-expanded", "true");
    const input = await screen.findByPlaceholderText("Search…");
    fireEvent.change(input, { target: { value: "bil" } });
    expect(screen.getAllByRole("option").map((o) => o.textContent)).toEqual(["Bilal Ahmed"]);
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onChange).toHaveBeenLastCalledWith("a2");
    expect(screen.queryByPlaceholderText("Search…")).not.toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Agent" })).toHaveTextContent("Bilal Ahmed");
    fireEvent.click(screen.getByRole("button", { name: "Clear agent" }));
    expect(onChange).toHaveBeenLastCalledWith(null);
  });

  it("does not select disabled options and shows the empty text", async () => {
    const onChange = jest.fn();
    render(<SingleHarness onChange={onChange} />);
    fireEvent.click(screen.getByRole("combobox", { name: "Agent" }));
    fireEvent.click(await screen.findByRole("option", { name: /Sara Malik/ }));
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.change(screen.getByPlaceholderText("Search…"), { target: { value: "zzz" } });
    expect(screen.getByText("No matches")).toBeInTheDocument();
  });

  it("multiple: toggles values, stays open, summarises the selection", async () => {
    function Multi() {
      const [v, setV] = useState<string[]>([]);
      return <Combobox multiple aria-label="Agents" options={AGENTS} value={v} onChange={setV} />;
    }
    render(<Multi />);
    fireEvent.click(screen.getByRole("combobox", { name: "Agents" }));
    fireEvent.click(await screen.findByRole("option", { name: /Ayesha Khan/ }));
    fireEvent.click(screen.getByRole("option", { name: /Bilal Ahmed/ }));
    expect(screen.getByRole("option", { name: /Ayesha Khan/ })).toHaveTextContent(", selected");
    expect(screen.getByRole("combobox", { name: "Agents" })).toHaveTextContent("Ayesha Khan +1");
    fireEvent.click(screen.getByRole("option", { name: /Ayesha Khan/ }));
    expect(screen.getByRole("combobox", { name: "Agents" })).toHaveTextContent("Bilal Ahmed");
  });

  it("remote search: reports the query, doesn't filter locally, keeps the chosen label", async () => {
    const onSearch = jest.fn();
    function Remote() {
      const [v, setV] = useState<string | null>(null);
      const [q, setQ] = useState("");
      const shown = q ? [{ value: "l9", label: "Lahore · DHA Phase 9" }] : AGENTS;
      return <Combobox aria-label="Location" options={shown} value={v} onChange={setV} onSearchChange={(s) => { setQ(s); onSearch(s); }} />;
    }
    render(<Remote />);
    fireEvent.click(screen.getByRole("combobox", { name: "Location" }));
    fireEvent.change(await screen.findByPlaceholderText("Search…"), { target: { value: "dha 9" } });
    expect(onSearch).toHaveBeenLastCalledWith("dha 9");
    // server result shown even though "dha 9" isn't a substring of it
    fireEvent.click(screen.getByRole("option", { name: /Lahore · DHA Phase 9/ }));
    expect(onSearch).toHaveBeenLastCalledWith(""); // search resets on close
    expect(screen.getByRole("combobox", { name: "Location" })).toHaveTextContent("Lahore · DHA Phase 9");
  });

  it("has no axe violations when open", async () => {
    const { baseElement } = render(<SingleHarness />);
    fireEvent.click(screen.getByRole("combobox", { name: "Agent" }));
    await screen.findByPlaceholderText("Search…");
    // the popup portals to <body>; landmarks are the page's job, not the control's
    expect(await axe(baseElement, { rules: { region: { enabled: false } } })).toHaveNoViolations();
  });
});

type Lead = { id: string; name: string; score: number };
const LEADS: Lead[] = [
  { id: "l1", name: "Bilal", score: 40 },
  { id: "l2", name: "Ayesha", score: 90 },
  { id: "l3", name: "Sara", score: 65 },
];
const COLUMNS: ColumnDef<Lead>[] = [
  { accessorKey: "name", header: "Name" },
  { accessorKey: "score", header: "Score", meta: { align: "end" } },
];

describe("DataTable", () => {
  it("sorts client-side with aria-sort on the header", async () => {
    const { container } = render(<DataTable caption="Leads" data={LEADS} columns={COLUMNS} getRowId={(l) => l.id} />);
    expect(screen.getByRole("table", { name: "Leads" })).toBeInTheDocument();
    const nameHeader = screen.getByRole("columnheader", { name: /Name/ });
    expect(nameHeader).toHaveAttribute("aria-sort", "none");
    fireEvent.click(within(nameHeader).getByRole("button"));
    expect(nameHeader).toHaveAttribute("aria-sort", "ascending");
    expect(screen.getAllByRole("row").slice(1).map((r) => (r as HTMLTableRowElement).cells[0].textContent)).toEqual(["Ayesha", "Bilal", "Sara"]);
    expect(await axe(container)).toHaveNoViolations();
  });

  it("server sorting: reports the change and leaves row order alone", () => {
    const onSortingChange = jest.fn();
    const sorting: SortingState = [];
    render(<DataTable caption="Leads" data={LEADS} columns={COLUMNS} getRowId={(l) => l.id} sorting={sorting} onSortingChange={onSortingChange} />);
    fireEvent.click(within(screen.getByRole("columnheader", { name: /Score/ })).getByRole("button"));
    expect(onSortingChange).toHaveBeenCalled();
    expect(screen.getAllByRole("row").slice(1).map((r) => (r as HTMLTableRowElement).cells[0].textContent)).toEqual(["Bilal", "Ayesha", "Sara"]);
  });

  it("selects rows, shows the bulk bar with selected rows, clears", () => {
    const bulk = jest.fn((rows: Lead[]) => <Button size="sm">Assign {rows.length}</Button>);
    render(
      <DataTable caption="Leads" data={LEADS} columns={COLUMNS} getRowId={(l) => l.id} selectable rowLabel={(l) => l.name} bulkActions={bulk} />,
    );
    fireEvent.click(screen.getByRole("checkbox", { name: "Select row: Ayesha" }));
    expect(screen.getByRole("status")).toHaveTextContent("1 selected");
    expect(bulk).toHaveBeenLastCalledWith([LEADS[1]], expect.any(Function));
    const all = screen.getByRole("checkbox", { name: "Select all rows" }) as HTMLInputElement;
    expect(all.indeterminate).toBe(true);
    fireEvent.click(all);
    expect(screen.getByRole("button", { name: "Assign 3" })).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clear selection" }));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("drops selections of rows that leave the data", () => {
    const { rerender } = render(<DataTable caption="Leads" data={LEADS} columns={COLUMNS} getRowId={(l) => l.id} selectable />);
    fireEvent.click(screen.getAllByRole("checkbox", { name: "Select row" })[0]);
    expect(screen.getByRole("status")).toHaveTextContent("1 selected");
    act(() => rerender(<DataTable caption="Leads" data={LEADS.slice(1)} columns={COLUMNS} getRowId={(l) => l.id} selectable />));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("hides and shows columns from the Columns menu", async () => {
    render(<DataTable caption="Leads" data={LEADS} columns={COLUMNS} getRowId={(l) => l.id} columnToggle />);
    fireEvent.click(screen.getByRole("button", { name: "Columns" }));
    fireEvent.click(await screen.findByRole("checkbox", { name: "Score" }));
    expect(screen.queryByRole("columnheader", { name: /Score/ })).not.toBeInTheDocument();
  });

  it("loading, empty and error states", () => {
    const { rerender, container } = render(<DataTable caption="Leads" data={[]} columns={COLUMNS} getRowId={(l) => l.id} loading />);
    expect(container.querySelector("[aria-busy=true]")).toBeInTheDocument();
    rerender(<DataTable caption="Leads" data={[]} columns={COLUMNS} getRowId={(l) => l.id} empty={<p>No leads yet</p>} />);
    expect(screen.getByText("No leads yet")).toBeInTheDocument();
    const onRetry = jest.fn();
    rerender(<DataTable caption="Leads" data={LEADS} columns={COLUMNS} getRowId={(l) => l.id} error={new Error("boom")} onRetry={onRetry} />);
    expect(screen.queryByRole("cell")).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /retry|try again/i }));
    expect(onRetry).toHaveBeenCalled();
  });

  it("renders a card list for small screens when renderCard is given", () => {
    render(<DataTable caption="Leads" data={LEADS} columns={COLUMNS} getRowId={(l) => l.id} renderCard={(l) => <span>card {l.name}</span>} />);
    expect(screen.getByRole("list", { name: "Leads" })).toBeInTheDocument();
    expect(screen.getByText("card Sara")).toBeInTheDocument();
  });
});

