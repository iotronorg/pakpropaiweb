/** UX-RTL: names the backend keeps in English follow the language; an organization's own names don't change. */
import { renderHook } from "@testing-library/react";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { useStageName, useSubtypeName } from "@/lib/labels";
import ar from "@/messages/ar.json";

const wrapper = ({ children }: { children: ReactNode }) => (
  <NextIntlClientProvider locale="ar" messages={ar} timeZone="UTC">{children}</NextIntlClientProvider>
);

it("translates a default stage, keeps a renamed or added one", () => {
  const { result } = renderHook(() => useStageName(), { wrapper });
  expect(result.current({ key: "contacted", name: "Contacted" })).toBe(ar.pipeline.stageName.contacted);
  expect(result.current({ key: "contacted", name: "Called twice" })).toBe("Called twice");
  expect(result.current({ key: "site-visit", name: "Site visit" })).toBe("Site visit");
  expect(result.current(null)).toBe("");
});

it("translates known subtypes and falls back for new ones", () => {
  const { result } = renderHook(() => useSubtypeName(), { wrapper });
  expect(result.current("upper_portion")).toBe(ar.listings.subtype.upper_portion);
  expect(result.current("tree_house", "Tree house")).toBe("Tree house");
  expect(result.current("tree_house")).toBe("tree house");
});
