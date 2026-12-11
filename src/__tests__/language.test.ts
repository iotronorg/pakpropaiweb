/** FBG-157: agents' languages — names typed before there were codes, codes since. */
import { languageName, toLanguageCodes } from "@/lib/format/language";

it("turns known names into codes, drops repeats and keeps the rest", () => {
  expect(toLanguageCodes(["Urdu", "roman  urdu", "ur", "EN", "Farsi", "Kashmiri", " "])).toEqual(["ur", "en", "fa", "Kashmiri"]);
});

it("shows a code or a known name in the reader's language, anything else as it is", () => {
  expect(languageName("ur", "en")).toBe("Urdu");
  expect(languageName("Arabic", "en")).toBe("Arabic");
  expect(languageName("ar", "ar")).toBe("العربية");
  expect(languageName("Kashmiri", "en")).toBe("Kashmiri");
});
