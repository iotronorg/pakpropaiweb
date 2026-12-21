/** KI-FE-102: failures are told in the reader's language, with the backend's own words when it wrote some. */
import { renderHook } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import ar from "@/messages/ar.json";
import en from "@/messages/en.json";
import ur from "@/messages/ur.json";
import { ApiError } from "@/lib/api/errors";
import { useErrorMessage } from "@/lib/api/use-error-message";

const api = (status: number, message: string, code = "x") => new ApiError({ status, code, message });
const sayIn = (locale: "en" | "ar" | "ur") => {
  const messages = { en, ar, ur }[locale];
  const wrapper = ({ children }: { children: ReactNode }) => (
    <NextIntlClientProvider locale={locale} messages={messages} timeZone="UTC">
      {children}
    </NextIntlClientProvider>
  );
  return renderHook(() => useErrorMessage(), { wrapper }).result.current;
};

describe.each(["en", "ar", "ur"] as const)("useErrorMessage in %s", (locale) => {
  const text = { en, ar, ur }[locale].ui.error.message;

  it("translates what only we can say", () => {
    const say = sayIn(locale);
    expect(say(api(0, "Network Error"))).toBe(text.network);
    expect(say(api(500, "Traceback (most recent call last)"))).toBe(text.server);
    expect(say(api(403, ""))).toBe(text.forbidden);
    // the generic English sentence `toApiError` fills in is not the backend's
    expect(say(api(409, en.ui.error.message.conflict))).toBe(text.conflict);
  });

  it("keeps the backend's own words", () => {
    expect(sayIn(locale)(api(400, "The slot is taken."))).toBe("The slot is taken.");
  });
});

it("is stable between renders", () => {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
      {children}
    </NextIntlClientProvider>
  );
  const { result, rerender } = renderHook(() => useErrorMessage(), { wrapper });
  const first = result.current;
  rerender();
  expect(result.current).toBe(first);
});
