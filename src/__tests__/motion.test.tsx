/**
 * UX-AUD-009 workspace motion (owner 2026-12-17, option A): motion only explains a change. Rows added or
 * removed (a few, never a new page or filter), a number that changed after loading, a save that worked.
 */
import { act, render as rtlRender, renderHook, screen } from "@testing-library/react";
import { useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { Button } from "@/components/ui/Button";
import { DONE_MS } from "@/components/ui/DoneIcon";
import { DataTable } from "@/components/ui/DataTable";
import { StatTile } from "@/components/ui/StatTile";
import { ROW_EXIT_MS, diffKeys, useChangeCount, useJustDone, useListPresence } from "@/lib/motion";
import { TestProviders } from "@/test/render";

const render = (ui: React.ReactElement) => rtlRender(ui, { wrapper: TestProviders });
const ids = (n: number, from = 1) => Array.from({ length: n }, (_, i) => String(from + i));

describe("diffKeys", () => {
  it.each([
    ["one added", ["a", "b"], ["a", "x", "b"], { added: ["x"], removed: [] }],
    ["one removed", ["a", "b", "c"], ["a", "c"], { added: [], removed: ["b"] }],
    ["three changed", ["a", "b", "c", "d"], ["a", "x", "y"], { added: ["x", "y"], removed: ["b", "c", "d"] }],
  ])("%s is a change", (_, before, after, expected) => {
    expect(diffKeys(before, after, 5)).toEqual(expected);
  });

  it.each([
    ["nothing changed", ["a", "b"], ["a", "b"]],
    ["only the order changed", ["a", "b"], ["b", "a"]],
    ["first rows after the empty state", [], ["a"]],
    ["last row gone (the empty state comes)", ["a"], []],
    ["more than three", ids(10), ids(10, 5)],
    ["another page", ["a", "b"], ["c", "d", "e"]],
    ["every row replaced (a one-row page)", ["a"], ["b"]],
  ])("%s is not", (_, before, after) => {
    expect(diffKeys(before, after)).toBeNull();
  });
});

describe("useListPresence", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());
  const key = (s: string) => s;

  it("first render: every row stays", () => {
    const { result } = renderHook(() => useListPresence(["a", "b"], key));
    expect(result.current.map((r) => r.presence)).toEqual(["stay", "stay"]);
  });

  it("a removed row stays where it was until its fade ends; an added one enters", () => {
    const { result, rerender } = renderHook(({ items }) => useListPresence(items, key), { initialProps: { items: ["a", "b", "c"] } });
    rerender({ items: ["a", "c", "d"] });
    expect(result.current.map((r) => `${r.key}:${r.presence}`)).toEqual(["a:stay", "b:exit", "c:stay", "d:enter"]);
    act(() => jest.advanceTimersByTime(ROW_EXIT_MS));
    expect(result.current.map((r) => r.key)).toEqual(["a", "c", "d"]);
  });

  it("a new page renders as is", () => {
    const { result, rerender } = renderHook(({ items }) => useListPresence(items, key), { initialProps: { items: ids(5) } });
    rerender({ items: ids(5, 6) });
    expect(result.current.every((r) => r.presence === "stay")).toBe(true);
    expect(result.current).toHaveLength(5);
  });

  it("new item objects with the same keys (a refetch) change nothing", () => {
    const { result, rerender } = renderHook(({ items }) => useListPresence(items, (o) => o.id), { initialProps: { items: [{ id: "a", v: 1 }] } });
    rerender({ items: [{ id: "a", v: 2 }] });
    expect(result.current).toEqual([{ item: { id: "a", v: 2 }, key: "a", presence: "stay" }]);
  });
});

describe("useChangeCount", () => {
  it("counts changes after loading, not the first value", () => {
    const { result, rerender } = renderHook(({ v, ready }) => useChangeCount(v, ready), { initialProps: { v: "—", ready: false } });
    rerender({ v: "3", ready: true });
    expect(result.current).toBe(0);
    rerender({ v: "4", ready: true });
    expect(result.current).toBe(1);
    rerender({ v: "4", ready: true });
    expect(result.current).toBe(1);
  });
});

type Row = { id: string; name: string };
const columns: ColumnDef<Row>[] = [{ accessorKey: "name", header: "Name" }];

function Table({ initial }: { initial: Row[] }) {
  const [rows, setRows] = useState(initial);
  return (
    <>
      <button type="button" onClick={() => setRows((r) => [...r, { id: "new", name: "Added row" }])}>add</button>
      <button type="button" onClick={() => setRows((r) => r.slice(1))}>remove first</button>
      <DataTable data={rows} columns={columns} getRowId={(r) => r.id} caption="People" />
    </>
  );
}

describe("DataTable rows", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("an added row fades in; a removed row fades out, hidden from assistive technology, then goes", () => {
    render(<Table initial={[{ id: "a", name: "Asha" }, { id: "b", name: "Bilal" }]} />);
    expect(screen.getByRole("cell", { name: "Asha" }).closest("tr")).not.toHaveClass("animate-ds-row-in");
    act(() => screen.getByRole("button", { name: "add" }).click());
    expect(screen.getByRole("cell", { name: "Added row" }).closest("tr")).toHaveClass("animate-ds-row-in");

    act(() => screen.getByRole("button", { name: "remove first" }).click());
    expect(screen.queryByRole("cell", { name: "Asha" })).not.toBeInTheDocument(); // aria-hidden while it fades
    const leaving = screen.getByText("Asha").closest("tr")!;
    expect(leaving).toHaveClass("animate-ds-row-out");
    expect(leaving).toHaveAttribute("aria-hidden", "true");
    act(() => jest.advanceTimersByTime(ROW_EXIT_MS));
    expect(screen.queryByText("Asha")).not.toBeInTheDocument();
  });
});

describe("StatTile", () => {
  it("highlights a value that changes after loading, not on first load", () => {
    const { rerender } = render(<StatTile label="Hot leads" value="—" loading />);
    rerender(<StatTile label="Hot leads" value="3" />);
    expect(screen.getByText("3")).not.toHaveClass("animate-ds-flash");
    rerender(<StatTile label="Hot leads" value="4" />);
    expect(screen.getByText("4")).toHaveClass("animate-ds-flash");
  });
});

describe("Button done", () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it("shows a check for a moment each time a save succeeds, not when it starts done", () => {
    const check = () => document.querySelector("[data-done]");
    const { rerender } = render(<Button done>Save</Button>);
    expect(check()).toBeNull();
    rerender(<Button loading>Save</Button>);
    rerender(<Button done>Save</Button>);
    expect(check()).not.toBeNull();
    expect(screen.getByRole("button", { name: "Save" })).toBeInTheDocument();
    act(() => jest.advanceTimersByTime(DONE_MS));
    expect(check()).toBeNull();
  });

  it("keeps the check through a form rebuilt after its save (justDone from the parent)", () => {
    const check = () => document.querySelector("[data-done]");
    function Form({ justDone }: { justDone: boolean }) {
      return <Button justDone={justDone}>Save</Button>;
    }
    function Page({ success, version }: { success: boolean; version: number }) {
      const justDone = useJustDone(success);
      return <Form key={version} justDone={justDone} />;
    }
    const { rerender } = render(<Page success={false} version={1} />);
    rerender(<Page success version={1} />);
    expect(check()).not.toBeNull();
    // The data reloads after the save: the form is rebuilt, the check stays.
    rerender(<Page success version={2} />);
    expect(check()).not.toBeNull();
    act(() => jest.advanceTimersByTime(DONE_MS));
    expect(check()).toBeNull();
    // A later reload (a refetch on focus) rebuilds it again without a check.
    rerender(<Page success version={3} />);
    expect(check()).toBeNull();
  });
});
