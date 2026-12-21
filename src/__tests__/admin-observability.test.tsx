/**
 * FE-ADMIN-016 observability (SCR-ADM-037): connections, waiting tasks, errors today, slowest times per route
 * against the objective, one route's timings (route kept in the address), trace exporter health, and states.
 */
import { screen, within } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { axe } from "jest-axe";
import { ObservabilityPage } from "@/features/admin";
import { backlogTone, deadLetterTone, readWindow, errorRows, latencyTone } from "@/features/admin/observability-api";
import { makeSession } from "@/test/fixtures";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";

setupMswServer();
beforeAll(() => {
  Element.prototype.hasPointerCapture = jest.fn(() => false);
  Element.prototype.releasePointerCapture = jest.fn();
  Element.prototype.scrollIntoView = jest.fn();
});

let mockSearch = new URLSearchParams();
const mockReplace = jest.fn();
jest.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mockReplace, push: jest.fn() }),
  usePathname: () => "/admin/observability",
  useSearchParams: () => mockSearch,
}));
beforeEach(() => {
  mockReplace.mockReset();
  mockSearch = new URLSearchParams();
});

const ops = makeSession({ account: "admin", platformRole: "ops_admin" });
const metrics = {
  error_distribution: { "ValidationError:400": 3, "db:timeout:500": 7, odd: 1 },
  dlq_depth: 2,
  reserved_tasks: 4,
  p99_latencies: { "whatsapp.webhook": 120.5, "celery.sync_platform": 820, "meta.outbound_payload": 0 },
  active_connections: { websocket: 2, celery_workers: 1, redis: 5, postgres: 9 },
  as_of: "2026-12-09T09:00:00Z",
};

describe("helpers", () => {
  it("splits error keys at the last colon, most first; tones", () => {
    expect(errorRows(metrics.error_distribution)).toEqual([
      { key: "db:timeout:500", type: "db:timeout", status: "500", count: 7 },
      { key: "ValidationError:400", type: "ValidationError", status: "400", count: 3 },
      { key: "odd", type: "odd", status: "", count: 1 },
    ]);
    expect(errorRows({ "x:500": 0 })).toEqual([]);
    expect([latencyTone(0), latencyTone(150), latencyTone(499), latencyTone(500)]).toEqual(["neutral", "success", "warning", "danger"]);
    expect([backlogTone(0), backlogTone(10), backlogTone(51)]).toEqual(["success", "warning", "danger"]);
    expect([deadLetterTone(0), deadLetterTone(1)]).toEqual(["success", "danger"]);
    expect([readWindow("720"), readWindow("5"), readWindow(null)]).toEqual([720, 24, 24]);
  });
});

describe("page", () => {
  it("shows every section from the backend; the route in the address is used", async () => {
    mockSearch = new URLSearchParams("route=celery.sync_platform&hours=168");
    let asked: string | null = null;
    let hours: string | null = null;
    server.use(
      http.get(apiUrl("/observability/metrics/"), () => HttpResponse.json(metrics)),
      http.get(apiUrl("/observability/health/"), () => HttpResponse.json({ exporter_reachable: false, exporter_url: "otel:4317", span_processor_queue_depth: -1 })),
      http.get(apiUrl("/observability/traces/"), ({ request }) => {
        asked = new URL(request.url).searchParams.get("route");
        hours = new URL(request.url).searchParams.get("hours");
        return HttpResponse.json({ route: asked, hours: Number(hours), p50_ms: 40, p95_ms: 300, p99_ms: 820, sample_count: 12 });
      }),
    );
    const { container } = renderWithProviders(<ObservabilityPage />, { session: ops });
    expect(await screen.findByRole("heading", { level: 1, name: "Observability" })).toBeInTheDocument();
    expect(await screen.findByText("Database connections")).toBeInTheDocument();
    // Waiting tasks (reserved) and WhatsApp dead letters are separate since backend s50 (FBG-129).
    expect(screen.getByText("Tasks taken by workers, not started")).toBeInTheDocument();
    expect(screen.getByText("Backlog")).toBeInTheDocument();
    expect(screen.getByText("WhatsApp messages that failed")).toBeInTheDocument();
    expect(screen.getByText("Needs attention")).toBeInTheDocument();
    const errors = screen.getByRole("table", { name: "Errors today" });
    expect(within(errors).getAllByRole("row")[1]).toHaveTextContent("db:timeout500");
    const lat = screen.getByRole("table", { name: "Slowest request times" });
    expect(within(lat).getByText("Over")).toBeInTheDocument();
    expect(within(lat).getByText("Well within")).toBeInTheDocument();
    expect(within(lat).getByText("No samples")).toBeInTheDocument();
    expect(await screen.findByText("12 samples · over the last 7 days")).toBeInTheDocument();
    expect(asked).toBe("celery.sync_platform");
    expect(hours).toBe("168");
    expect(screen.getByText("Not reachable")).toBeInTheDocument();
    expect(screen.getByText("Unknown")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });

  it("quiet platform: no errors, no backlog; and a failed read offers a retry", async () => {
    server.use(
      http.get(apiUrl("/observability/metrics/"), () => HttpResponse.json({ ...metrics, error_distribution: {}, dlq_depth: 0, reserved_tasks: 0 })),
      http.get(apiUrl("/observability/health/"), () => HttpResponse.json({ exporter_reachable: true, exporter_url: "otel:4317", span_processor_queue_depth: 0 })),
      http.get(apiUrl("/observability/traces/"), () => HttpResponse.json({ route: "whatsapp.webhook", p50_ms: 0, p95_ms: 0, p99_ms: 0, sample_count: 0 })),
    );
    const { unmount } = renderWithProviders(<ObservabilityPage />, { session: ops });
    expect(await screen.findByText("No errors recorded today")).toBeInTheDocument();
    expect(screen.getByText("No backlog")).toBeInTheDocument();
    expect(screen.getByText("None")).toBeInTheDocument();
    expect(screen.getByText("Reachable")).toBeInTheDocument();
    unmount();
    server.use(http.get(apiUrl("/observability/metrics/"), () => apiError(500, "server_error", "Boom.")));
    renderWithProviders(<ObservabilityPage />, { session: ops });
    expect(await screen.findByRole("button", { name: /try again|retry/i })).toBeInTheDocument();
  });
});
