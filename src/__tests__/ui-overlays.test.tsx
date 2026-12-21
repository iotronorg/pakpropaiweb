/**
 * Design-system primitives batch 2 (Radix): Dialog, ConfirmDialog, Sheet,
 * DropdownMenu, Tabs, Select, Toast, Tooltip, IconButton, Card, Alert.
 */
import { act, fireEvent, render as rtlRender, screen, waitFor } from "@testing-library/react";
import { axe } from "jest-axe";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog, Dialog, DialogContent, DialogTrigger } from "@/components/ui/Dialog";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/Sheet";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/DropdownMenu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/Tabs";
import { Select } from "@/components/ui/Select";
import { ToastProvider, useToast } from "@/components/ui/Toast";
import { Tooltip, TooltipProvider } from "@/components/ui/Tooltip";
import { Alert, Card, CardHeader, IconButton } from "@/components/ui/Surface";
import { TestProviders } from "@/test/render";

/** Primitives always render inside the app's providers (their default texts come from the `ui` messages). */
const render = (ui: React.ReactElement, options?: Parameters<typeof rtlRender>[1]) => rtlRender(ui, { wrapper: TestProviders, ...options });

// Radix relies on a few browser APIs jsdom lacks.
beforeAll(() => {
  Element.prototype.scrollIntoView = jest.fn();
  Element.prototype.hasPointerCapture = jest.fn(() => false);
  Element.prototype.releasePointerCapture = jest.fn();
  global.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  } as unknown as typeof ResizeObserver;
});

describe("Dialog focus return (FE-QA-003)", () => {
  function Conditional() {
    const [open, setOpen] = useState(false);
    return (
      <>
        <Button onClick={() => setOpen(true)}>Add lead</Button>
        {open && (
          <Dialog open onOpenChange={(o) => !o && setOpen(false)}>
            <DialogContent title="New lead">body</DialogContent>
          </Dialog>
        )}
      </>
    );
  }

  it("returns focus to the opener when the screen removes the whole dialog on close", async () => {
    jest.useFakeTimers();
    try {
      render(<Conditional />);
      const opener = screen.getByRole("button", { name: "Add lead" });
      opener.focus();
      fireEvent.click(opener);
      const dialog = await screen.findByRole("dialog");
      fireEvent.keyDown(dialog, { key: "Escape" });
      await act(async () => {
        jest.runAllTimers();
      });
      expect(screen.queryByRole("dialog")).toBeNull();
      expect(opener).toHaveFocus();
    } finally {
      jest.useRealTimers();
    }
  });
});

describe("Dialog", () => {
  it("opens with an accessible name, closes on Escape and returns focus", async () => {
    render(
      <Dialog>
        <DialogTrigger asChild>
          <Button>Edit</Button>
        </DialogTrigger>
        <DialogContent title="Edit listing" description="Change the title and price.">
          <input aria-label="Title" />
        </DialogContent>
      </Dialog>,
    );
    const trigger = screen.getByRole("button", { name: "Edit" });
    fireEvent.click(trigger);
    const dialog = await screen.findByRole("dialog", { name: "Edit listing" });
    expect(dialog).toHaveAccessibleDescription("Change the title and price.");
    expect(await axe(document.body)).toHaveNoViolations();

    fireEvent.keyDown(dialog, { key: "Escape" });
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
    expect(trigger).toHaveFocus();
  });
});

describe("ConfirmDialog", () => {
  function Harness({ onConfirm }: { onConfirm: () => Promise<unknown> }) {
    const [open, setOpen] = useState(true);
    return (
      <>
        <span>{open ? "open" : "closed"}</span>
        <ConfirmDialog
          open={open}
          onOpenChange={setOpen}
          title="Remove Sara Khan?"
          description="She loses access to Acme Realty immediately."
          confirmLabel="Remove member"
          destructive
          onConfirm={onConfirm}
        />
      </>
    );
  }

  it("closes after a successful action", async () => {
    const onConfirm = jest.fn().mockResolvedValue(undefined);
    render(<Harness onConfirm={onConfirm} />);
    fireEvent.click(screen.getByRole("button", { name: "Remove member" }));
    await waitFor(() => expect(screen.getByText("closed")).toBeInTheDocument());
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it("stays open and shows the error when the action fails", async () => {
    render(<Harness onConfirm={() => Promise.reject(new Error("Owner cannot be removed"))} />);
    fireEvent.click(screen.getByRole("button", { name: "Remove member" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Owner cannot be removed");
    expect(screen.getByText("open")).toBeInTheDocument();
  });
});

describe("Sheet", () => {
  it("renders a titled dialog panel", async () => {
    render(
      <Sheet>
        <SheetTrigger asChild>
          <Button>Open viewing</Button>
        </SheetTrigger>
        <SheetContent title="Viewing · 3 Dec 15:00">details</SheetContent>
      </Sheet>,
    );
    fireEvent.click(screen.getByRole("button", { name: "Open viewing" }));
    expect(await screen.findByRole("dialog", { name: "Viewing · 3 Dec 15:00" })).toHaveTextContent("details");
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });
});

describe("DropdownMenu", () => {
  it("opens from the keyboard and runs the selected item", async () => {
    const onArchive = jest.fn();
    render(
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button>Actions</Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent>
          <DropdownMenuItem onSelect={onArchive}>Archive</DropdownMenuItem>
          <DropdownMenuItem destructive>Delete</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>,
    );
    fireEvent.keyDown(screen.getByRole("button", { name: "Actions" }), { key: "Enter" });
    const item = await screen.findByRole("menuitem", { name: "Archive" });
    fireEvent.click(item);
    expect(onArchive).toHaveBeenCalled();
  });
});

describe("Tabs", () => {
  it("switches panels", () => {
    render(
      <Tabs defaultValue="overview">
        <TabsList aria-label="Lead">
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="tasks" count={3}>Tasks</TabsTrigger>
        </TabsList>
        <TabsContent value="overview">Overview panel</TabsContent>
        <TabsContent value="tasks">Tasks panel</TabsContent>
      </Tabs>,
    );
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Overview panel");
    const tasks = screen.getByRole("tab", { name: /Tasks/ });
    fireEvent.mouseDown(tasks, { button: 0 });
    expect(tasks).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Tasks panel");
  });
});

describe("Select", () => {
  it("shows the placeholder, then the chosen option", async () => {
    const onValueChange = jest.fn();
    render(
      <Select
        aria-label="Purpose"
        placeholder="Choose purpose"
        options={[{ value: "sale", label: "For sale" }, { value: "rent_long", label: "For rent" }]}
        onValueChange={onValueChange}
      />,
    );
    const trigger = screen.getByRole("combobox", { name: "Purpose" });
    expect(trigger).toHaveTextContent("Choose purpose");
    fireEvent.keyDown(trigger, { key: "Enter" });
    fireEvent.click(await screen.findByRole("option", { name: "For rent" }));
    expect(onValueChange).toHaveBeenCalledWith("rent_long");
  });

  it("marks invalid state for assistive tech", () => {
    render(<Select aria-label="City" invalid options={[]} />);
    expect(screen.getByRole("combobox", { name: "City" })).toHaveAttribute("aria-invalid", "true");
  });
});

describe("Toast", () => {
  function Pusher({ count = 1, tone }: { count?: number; tone?: "error" }) {
    const toast = useToast();
    return (
      <Button onClick={() => Array.from({ length: count }, (_, i) => toast({ title: `Saved ${i + 1}`, tone, action: i === 0 ? { label: "Undo", onClick: () => {} } : undefined }))}>
        Push
      </Button>
    );
  }

  it("shows at most three toasts with an action", async () => {
    render(
      <ToastProvider>
        <Pusher count={4} />
      </ToastProvider>,
    );
    act(() => fireEvent.click(screen.getByRole("button", { name: "Push" })));
    expect(await screen.findByText("Saved 4")).toBeInTheDocument();
    expect(screen.queryByText("Saved 1")).toBeNull();
    expect(screen.getAllByText(/^Saved \d$/)).toHaveLength(3);
  });

  it("can be dismissed", async () => {
    render(
      <ToastProvider>
        <Pusher tone="error" />
      </ToastProvider>,
    );
    act(() => fireEvent.click(screen.getByRole("button", { name: "Push" })));
    expect(await screen.findByText("Saved 1")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Dismiss" }));
    await waitFor(() => expect(screen.queryByText("Saved 1")).toBeNull());
  });
});

describe("IconButton, Card, Alert, Tooltip", () => {
  it("render accessibly", async () => {
    const { container } = render(
      <TooltipProvider>
        <main>
          <Tooltip content="Archive listing">
            <IconButton aria-label="Archive listing">×</IconButton>
          </Tooltip>
          <Card>
            <CardHeader title="Viewings this week" description="Confirmed and pending" />
          </Card>
          <Alert tone="warning" title="WhatsApp is in sandbox mode">{"Clients can't message you yet."}</Alert>
          <Alert tone="info" title="Syncing" />
        </main>
      </TooltipProvider>,
    );
    expect(screen.getByRole("button", { name: "Archive listing" })).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("WhatsApp is in sandbox mode");
    expect(screen.getByRole("status")).toHaveTextContent("Syncing");
    expect(await axe(container)).toHaveNoViolations();
  });
});
