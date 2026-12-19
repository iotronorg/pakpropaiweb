/**
 * lib/format — market- and locale-aware display.
 */
import { formatArea, formatDate, formatDateTime, formatMoney, formatNumber, formatPhone, formatRelative, formatZoneName } from "@/lib/format";
import { getMarketConventions } from "@/lib/market/fallback";

describe("formatMoney", () => {
  it("uses lakh/crore grouping for PKR and accepts Decimal strings", () => {
    expect(formatMoney("12500000.00", "PKR")).toBe("PKR 1,25,00,000");
    expect(formatMoney(12500000, "PKR", { compact: true })).toBe("PKR 1.25 crore");
    expect(formatMoney(5000000, "PKR", { compact: true })).toBe("PKR 50 lakh");
  });

  it("uses standard grouping and compact notation elsewhere", () => {
    expect(formatMoney(1250000, "AED")).toBe("AED 1,250,000");
    expect(formatMoney(1250000, "AED", { compact: true })).toBe("AED 1.3M");
    expect(formatMoney(1999.5, "GBP")).toBe("GBP 1,999.50");
  });

  it("adds a rent period and handles missing values", () => {
    expect(formatMoney(120000, "AED", { period: "year" })).toBe("AED 120,000 / year");
    expect(formatMoney(null, "PKR")).toBe("—");
    expect(formatMoney("abc", "PKR")).toBe("—");
  });

  it("keeps Latin digits in Arabic and Urdu locales", () => {
    expect(formatMoney(1000, "AED", { locale: "ar" })).toMatch(/1[,٬]?000/);
    expect(formatMoney(1000, "AED", { locale: "ar" })).not.toMatch(/[٠-٩]/);
    expect(formatNumber(1234567, { locale: "ur" })).not.toMatch(/[۰-۹٠-٩]/);
  });
});

describe("formatArea / formatNumber", () => {
  it("shows the size as listed with unit labels", () => {
    expect(formatArea("10.00", "marla")).toBe("10 marla");
    expect(formatArea(1250, "sqft")).toBe("1,250 sq ft");
    expect(formatArea(120.5, "sqm")).toBe("120.5 m²");
    expect(formatArea(5, null)).toBe("—");
  });

  it("formats plain numbers with grouping", () => {
    expect(formatNumber(1234567)).toBe("1,234,567");
    expect(formatNumber(1234567, { grouping: "lakh_crore" })).toBe("12,34,567");
  });
});

describe("dates", () => {
  const iso = "2026-12-01T10:30:00Z";

  it("renders in the given time zone with an optional zone label", () => {
    expect(formatDateTime(iso, { timeZone: "Asia/Karachi" })).toContain("15:30");
    expect(formatDateTime(iso, { timeZone: "Asia/Dubai" })).toContain("14:30");
    expect(formatDateTime(iso, { timeZone: "Asia/Dubai", withZone: true })).toMatch(/GMT\+4|GST/);
    expect(formatDate(iso, { timeZone: "UTC" })).toBe("1 Dec 2026");
    expect(formatDateTime("not a date")).toBe("—");
  });

  it("can lead with the day of the week, for a booked visit (UX-AUD-105)", () => {
    expect(formatDateTime(iso, { timeZone: "Asia/Karachi", weekday: true })).toBe("Tuesday, 1 Dec 2026, 15:30");
    expect(formatDateTime(iso, { timeZone: "Asia/Karachi", weekday: true, locale: "ur" })).toMatch(/^منگل، /);
  });

  it("is relative for under 7 days and absolute beyond", () => {
    const now = new Date("2026-12-01T12:00:00Z");
    expect(formatRelative("2026-12-01T11:59:50Z", { now })).toBe("now");
    expect(formatRelative("2026-12-01T10:00:00Z", { now })).toBe("2 hours ago");
    expect(formatRelative("2026-12-02T12:00:00Z", { now })).toBe("tomorrow");
    expect(formatRelative("2026-11-01T12:00:00Z", { now, timeZone: "UTC" })).toBe("1 Nov 2026");
  });
});

describe("phone and market conventions", () => {
  it("formats PK and AE numbers", () => {
    expect(formatPhone("+923001234567")).toBe("+92 300 1234567");
    expect(formatPhone("+971501234567")).toBe("+971 50 1234567");
    expect(formatPhone("+447700900123")).toBe("+44 7700 900123");
    expect(formatPhone("+14165550123")).toBe("+1 416 555 0123");
    expect(formatPhone("+92213456789")).toBe("+92213456789"); // not a mobile: kept as stored
  });

  it("falls back to the default market for unknown codes", () => {
    expect(getMarketConventions("AE").rentPeriod).toBe("year");
    expect(getMarketConventions("ZZ").code).toBe("PK");
  });
});

describe("formatZoneName (UX-AUD-093)", () => {
  it("names a zone the way people say it, in the interface language", () => {
    expect(formatZoneName("Asia/Karachi")).toBe("Pakistan Standard Time");
    expect(formatZoneName("America/New_York")).toBe("Eastern Time");
    expect(formatZoneName("Asia/Karachi", "ur")).not.toMatch(/Asia|Karachi/);
    expect(formatZoneName("Asia/Dubai", "ar")).not.toMatch(/Asia|Dubai/);
  });

  it("keeps UTC short and falls back to the id it does not know", () => {
    expect(formatZoneName("UTC")).toBe("UTC");
    expect(formatZoneName("Etc/UTC")).toBe("UTC");
    expect(formatZoneName("Mars/Olympus")).toBe("Mars/Olympus");
    expect(formatZoneName(null)).toBe("—");
  });
});
