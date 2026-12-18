/** Back from the payment provider (UX-AUD-044) and the last-resort error page (UX-AUD-061). */
import { screen } from "@testing-library/react";
import { axe } from "jest-axe";
import { http, HttpResponse } from "msw";
import { renderToStaticMarkup } from "react-dom/server";
import { createRoot } from "react-dom/client";
import { act } from "react";
import GlobalError from "@/app/global-error";
import { PaymentReturnPage } from "@/features/payments/PaymentReturnPage";
import en from "@/messages/en.json";
import ur from "@/messages/ur.json";
import { renderWithProviders } from "@/test/render";
import { apiError, apiUrl, server, setupMswServer } from "@/test/server";

setupMswServer();
let query = "";
jest.mock("next/navigation", () => ({
  ...jest.requireActual("next/navigation"),
  useSearchParams: () => new URLSearchParams(query),
}));

const DEAL = { id: "d1", property_title: "Corner house", property_city: "Lahore", token_amount: 50000, currency: "PKR", payment_ref: "R-1", status: "initiated" };
const show = (q: string, deal?: object) => {
  query = q;
  server.use(http.get(apiUrl("/deals/lock/d1/"), () => (deal ? HttpResponse.json(deal) : apiError(403, "permission_denied", "x"))));
  return renderWithProviders(<PaymentReturnPage />);
};

describe("payment return", () => {
  it("says received only when the deal is locked; accessible", async () => {
    const { container } = show("status=success&deal_id=d1", { ...DEAL, status: "locked" });
    expect(await screen.findByRole("heading", { name: "Payment received" })).toBeInTheDocument();
    expect(screen.getByText("Corner house")).toBeInTheDocument();
    expect(await axe(container)).toHaveNoViolations();
  });
  it("a success address alone is being confirmed, never received", async () => {
    show("status=success&deal_id=d1", DEAL);
    expect(await screen.findByRole("heading", { name: "We're confirming your payment" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Check again" })).toBeInTheDocument();
  });
  it("cancelled, unknown, and a deal the person can't read", async () => {
    const a = show("status=cancelled&deal_id=d1");
    expect(await screen.findByRole("heading", { name: "Payment not completed" })).toBeInTheDocument();
    a.unmount();
    show("");
    expect(await screen.findByRole("heading", { name: /We can't tell/ })).toBeInTheDocument();
  });
});

describe("last-resort error page", () => {
  const error = Object.assign(new Error("boom"), { digest: "d-9" });
  it("uses the same words as the other error pages", () => {
    const html = renderToStaticMarkup(<GlobalError error={error} retry={() => {}} />);
    expect(html).toContain('<html lang="en" dir="ltr">');
    expect(html).toContain(en.ui.crash.title);
    expect(html).toContain("d-9");
  });
  it("follows the language cookie", async () => {
    document.cookie = "realtron_locale=ur;path=/";
    const frame = document.body.appendChild(document.createElement("iframe"));
    const root = createRoot(frame.contentDocument!);
    const noise = jest.spyOn(console, "error").mockImplementation(() => {});
    await act(async () => root.render(<GlobalError error={error} retry={() => {}} />));
    const html = frame.contentDocument!.documentElement;
    expect([html.lang, html.dir]).toEqual(["ur", "rtl"]);
    expect(html.textContent).toContain(ur.ui.crash.body);
    await act(async () => root.unmount());
    noise.mockRestore();
    document.cookie = "realtron_locale=;path=/;max-age=0";
  });
});
