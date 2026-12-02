/**
 * `markets/{code}/` fixtures (pakpropai@b25ddb2 apps/markets/views.market_payload, schemas from
 * migrations 0004/0006). The shared MSW server answers markets with these by default.
 */
import type { Market } from "@/lib/market/api";

const base: Pick<Market, "status" | "languages" | "default_language" | "rent_cheques" | "disclaimers" | "licence"> = {
  status: "live", languages: ["en"], default_language: "en", rent_cheques: false,
  disclaimers: {}, licence: { required_for_publish: false, fields: [] },
};

export const MARKET_PK: Market = {
  ...base, code: "PK", name: "Pakistan", default_currency: "PKR", currencies: ["PKR"], currency_symbol: "Rs",
  languages: ["en", "ur"], area_units: ["marla", "kanal", "sqft", "sqm", "acre"], default_area_unit: "marla",
  time_zones: ["Asia/Karachi"], number_format: { grouping: "lakh_crore", price_words: "lakh_crore" }, rent_period: "month",
  listing_schema: {
    fields: {
      possession: { type: "enum", values: ["available", "not_available"], label: "Possession" },
      corner: { type: "boolean", label: "Corner plot" },
      plot_number: { type: "string", max_length: 30, label: "Plot / house number" },
      society_approval: { type: "enum", values: ["approved", "pending", "unknown"], label: "Society approval (LDA/CDA/RDA)" },
    },
    additional: "reject",
  },
  phone: { country_code: "+92" },
};

export const MARKET_AE: Market = {
  ...base, code: "AE", name: "United Arab Emirates", default_currency: "AED", currencies: ["AED"], currency_symbol: "AED",
  languages: ["en", "ar"], area_units: ["sqft", "sqm"], default_area_unit: "sqft",
  time_zones: ["Asia/Dubai"], number_format: { grouping: "standard", price_words: "standard" }, rent_period: "year", rent_cheques: true,
  listing_schema: {
    fields: {
      rera_permit_number: { type: "string", max_length: 40, pattern: "^[A-Za-z0-9-]+$", label: "RERA / Trakheesi permit number" },
      freehold: { type: "boolean", label: "Freehold" },
      rent_cheques: { type: "integer", min: 1, max: 12, label: "Rent cheques" },
    },
    additional: "reject",
  },
  licence: {
    required_for_publish: true,
    fields: [
      { kind: "permit", field: "attributes.rera_permit_number", label: "RERA / Trakheesi permit number", pattern: "[A-Za-z0-9][A-Za-z0-9-]{3,39}", example: "7114213900" },
      { kind: "agent", field: "agent.license_number", label: "Broker Registration Number (BRN)", pattern: "\\d{3,10}", example: "45123" },
      { kind: "org", field: "organization.license_number", label: "Office Registration Number (ORN)", pattern: "\\d{3,10}", example: "12345" },
    ],
  },
  phone: { country_code: "+971" },
};

export const MARKETS: Record<string, Market> = { PK: MARKET_PK, AE: MARKET_AE };
