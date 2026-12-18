/**
 * FE-FOUND-016 / KI-FE-019: design-system primitives take their default texts from the `ui` messages,
 * so Urdu and Arabic screens don't show English labels; texts the backend wrote are kept as they are.
 */
import { QueryClientProvider } from "@tanstack/react-query";
import { DirectionProvider } from "@radix-ui/react-direction";
import { render, screen } from "@testing-library/react";
import { AxiosError, AxiosHeaders, type InternalAxiosRequestConfig } from "axios";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { Dialog, DialogContent } from "@/components/ui/Dialog";
import { ErrorState } from "@/components/ui/ErrorState";
import { StatTile } from "@/components/ui/StatTile";
import { Stepper } from "@/components/ui/Stepper";
import { ApiError } from "@/lib/api/errors";
import { createTestQueryClient } from "@/test/render";
import ur from "@/messages/ur.json";
import ar from "@/messages/ar.json";

function In({ locale, children }: { locale: "ur" | "ar"; children: ReactNode }) {
  return (
    <NextIntlClientProvider locale={locale} messages={locale === "ur" ? ur : ar} timeZone="UTC" onError={(e) => { throw e; }}>
      <DirectionProvider dir="rtl">
        <QueryClientProvider client={createTestQueryClient()}>{children}</QueryClientProvider>
      </DirectionProvider>
    </NextIntlClientProvider>
  );
}

const networkError = new AxiosError("Network Error", "ERR_NETWORK", { headers: new AxiosHeaders() } as InternalAxiosRequestConfig);

describe("primitive texts follow the language", () => {
  it("ErrorState: heading, message, retry in Urdu for a network failure", () => {
    render(
      <In locale="ur">
        <ErrorState error={networkError} onRetry={() => {}} />
      </In>,
    );
    expect(screen.getByText(ur.ui.error.title.unreachable)).toBeInTheDocument();
    expect(screen.getByText(ur.ui.error.message.network)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: ur.ui.error.retry })).toBeInTheDocument();
  });

  it("ErrorState keeps a message the backend wrote", () => {
    const e = new ApiError({ status: 409, code: "conflict", message: "Lead already has an open deal." });
    render(
      <In locale="ar">
        <ErrorState error={e} />
      </In>,
    );
    expect(screen.getByText("Lead already has an open deal.")).toBeInTheDocument();
    expect(screen.getByText(ar.ui.error.title.other)).toBeInTheDocument();
  });

  it("Dialog close, Stepper and StatTile speak Arabic", () => {
    render(
      <In locale="ar">
        <Dialog open>
          <DialogContent title="عنوان">
            <Stepper steps={[{ id: "a", label: "أ" }, { id: "b", label: "ب" }]} current={1} />
            <StatTile label="عملاء" value="12" delta={{ value: 3, comparison: "مقارنة بالأسبوع الماضي" }} />
          </DialogContent>
        </Dialog>
      </In>,
    );
    expect(screen.getByRole("button", { name: ar.ui.close })).toBeInTheDocument();
    expect(screen.getByRole("navigation", { name: ar.ui.progress })).toHaveTextContent("الخطوة 2 من 2");
    expect(screen.getByText(/ارتفاع 3/)).toBeInTheDocument();
  });
});
