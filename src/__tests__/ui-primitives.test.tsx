/**
 * Design-system primitives: Button, StatusBadge, EmptyState, ErrorState, Skeleton.
 */
import { fireEvent, render as rtlRender, screen } from "@testing-library/react";
import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from "axios";
import { Button } from "@/components/ui/Button";
import { StatusBadge, scoreTone, statusTone } from "@/components/ui/StatusBadge";
import { EmptyState } from "@/components/ui/EmptyState";
import { ErrorState } from "@/components/ui/ErrorState";
import { Skeleton, SkeletonRows } from "@/components/ui/Skeleton";
import { axe } from "jest-axe";
import { TestProviders } from "@/test/render";

/** Primitives always render inside the app's providers (their default texts come from the `ui` messages). */
const render = (ui: React.ReactElement, options?: Parameters<typeof rtlRender>[1]) => rtlRender(ui, { wrapper: TestProviders, ...options });

function httpError(status: number, data: unknown) {
  const config = { headers: new AxiosHeaders() } as InternalAxiosRequestConfig;
  return new AxiosError("fail", "ERR", config, {}, { status, statusText: "", data, headers: {}, config });
}

describe("Button", () => {
  it("is a non-submitting button by default and fires clicks", () => {
    const onClick = jest.fn();
    render(<Button onClick={onClick}>Save</Button>);
    const btn = screen.getByRole("button", { name: "Save" });
    expect(btn).toHaveAttribute("type", "button");
    fireEvent.click(btn);
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it("disables and marks busy while loading", () => {
    const onClick = jest.fn();
    render(<Button loading onClick={onClick}>Save</Button>);
    const btn = screen.getByRole("button", { name: "Save" });
    expect(btn).toBeDisabled();
    expect(btn).toHaveAttribute("aria-busy", "true");
    fireEvent.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });

  it("uses design tokens, not palette classes", () => {
    render(<Button variant="danger">Delete</Button>);
    const cls = screen.getByRole("button").className;
    expect(cls).toContain("bg-danger-solid");
    expect(cls).not.toMatch(/\b(bg|text)-(red|blue|slate)-\d/);
  });
});

describe("StatusBadge", () => {
  it("shows a label with a decorative dot", () => {
    const { container } = render(<StatusBadge tone={statusTone("listing", "published")} label="Published" />);
    expect(screen.getByText("Published")).toBeInTheDocument();
    expect(container.querySelector("[aria-hidden]")).not.toBeNull();
  });

  it("maps statuses and scores to the fixed tones", () => {
    expect(statusTone("listing", "pending_review")).toBe("warning");
    expect(statusTone("routing", "ai_queue")).toBe("ai");
    expect(statusTone("appointment", "no_show")).toBe("danger");
    expect(statusTone("lead", "unknown_value")).toBe("neutral");
    expect(scoreTone(70)).toBe("success");
    expect(scoreTone(69)).toBe("warning");
    expect(scoreTone(10)).toBe("neutral");
  });
});

describe("EmptyState / Skeleton", () => {
  it("renders title, description and action", () => {
    render(<EmptyState title="No viewings this week" description="Set your availability." action={<Button>Set availability</Button>} />);
    expect(screen.getByText("No viewings this week")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Set availability" })).toBeInTheDocument();
  });

  it("hides skeletons from assistive tech", () => {
    const { container } = render(<><Skeleton className="h-4" /><SkeletonRows rows={2} /></>);
    expect(container.querySelectorAll("[aria-hidden]").length).toBeGreaterThan(0);
  });
});

describe("ErrorState", () => {
  it("shows the server message, request reference and retry", () => {
    const onRetry = jest.fn();
    render(<ErrorState error={httpError(409, { error_info: { code: "conflict", message: "Slot taken" }, request_id: "req12345" })} onRetry={onRetry} />);
    expect(screen.getByRole("alert")).toHaveTextContent("Slot taken");
    expect(screen.getByText("req12345")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalled();
  });

  it("offers no retry for permission errors and hides 5xx details", () => {
    render(<ErrorState error={httpError(403, { error_info: { code: "permission_denied", message: "Nope" } })} onRetry={() => {}} />);
    expect(screen.getByText("No access")).toBeInTheDocument();
    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("headingLevel (FE-QA-003)", () => {
  it("titles are plain text by default and a heading of the given level when the state is the page", () => {
    const { unmount } = render(<ErrorState error={httpError(500, {})} />);
    expect(screen.queryByRole("heading")).toBeNull();
    unmount();
    render(
      <>
        <ErrorState headingLevel={1} error={httpError(500, {})} />
        <EmptyState headingLevel={2} title="Listing not found" />
      </>,
    );
    expect(screen.getByRole("heading", { level: 1 })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Listing not found" })).toBeInTheDocument();
  });
});

describe("accessibility (axe)", () => {
  it("batch 1 primitives have no axe violations", async () => {
    const { container } = render(
      <main>
        <Button>Save</Button>
        <Button variant="secondary" loading>Saving</Button>
        <Button variant="link">Details</Button>
        <StatusBadge tone="success" label="Published" />
        <StatusBadge tone="ai" variant="solid" label="AI" />
        <EmptyState title="No leads yet" description="Leads appear when clients message you." action={<Button>Connect WhatsApp</Button>} />
        <ErrorState error={httpError(500, { error_info: { code: "server_error", message: "x" }, request_id: "req-1" })} onRetry={() => {}} />
        <SkeletonRows rows={2} />
      </main>,
    );
    expect(await axe(container)).toHaveNoViolations();
  });
});
