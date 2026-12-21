/**
 * Mock of the public listing API for server-rendered pages (FE-PUB-002). The browser's API calls are
 * mocked with `page.route`; server-side reads can't be, so the Next server reads from here
 * (`API_INTERNAL_URL`, set by playwright.config.ts). Node built-ins only.
 *
 *   GET /api/v1/public/listings/{slug|id|ref}/   one listing, else 404
 *   GET /api/v1/public/listings/search/          two similar listings (and the listing itself)
 *   GET /api/v1/public/listings/compare/?ids=    the listing and a second one side by side (FE-PUB-004)
 */
import { createServer } from "node:http";

const PORT = Number(process.env.PUBLIC_API_PORT ?? 3999);
export const LISTING_ID = "0f0e0d0c-0b0a-4908-8706-050403020100";
const SLUG = "corner-house-dha-5-rt-lhr-2026-000000001";
const image = (src) => ({ url: src, thumbnail_url: src, alt_text: "", width: 1200, height: 800 });

const LISTING = {
  id: LISTING_ID, ref_no: "RT-LHR-2026-000000001", title: "Corner house, DHA 5", city: "Lahore", location: "DHA Phase 5",
  price: 25000000, currency: "PKR", price_type: "total", purpose: "sale", category: "residential", subtype: null,
  size: "10 Marla", bedrooms: 4, bathrooms: 5, verified: true, slug: SLUG, image: image("/window.svg"),
  description: "Sunny corner house on a wide road, close to the park and schools.", status: "published", country: "PK",
  size_m2: 252.9, plot_size_m2: null, floor: null, total_floors: null, year_built: 2019, parking_spaces: 2,
  pets_allowed: null, furnishing: "semi_furnished", completion: "ready", installments: false, price_on_request: false,
  price_negotiable: true, deposit: null, service_charge: null,
  amenities: [{ key: "gas", labels: { en: "Gas", ur: "گیس", ar: "غاز" } }, { key: "backup_power", labels: { en: "Backup power" } }],
  attributes: {}, images: [image("/window.svg"), image("/globe.svg"), image("/file.svg")],
  latitude: 31.4, longitude: 74.4, location_precision: "approximate", location_path: "pk/punjab/lahore/dha-phase-5",
  lister: { type: "organization", name: "Crescent Homes", slug: "crescent", licences: null },
  published_at: "2026-11-01T10:00:00Z", updated_at: "2026-12-01T10:00:00Z",
  nearby: { items: [{ kind: "school", name: "Beaconhouse", about_km: 0.8 }, { kind: "park", name: "Model Park", about_km: 1.2 }], approximate: true, attribution: "© OpenStreetMap contributors" },
  also_listed: [{ id: "a0000000-0000-4000-8000-000000000009", ref_no: "RT-LHR-2026-000000009", slug: "corner-plot-house-rt-lhr-2026-000000009", price: 24500000, currency: "PKR", price_type: "total", lister_type: "organization", lister_name: "Ravi Estates", verified: false }],
  also_listed_count: 1,
};
const card = (id, title) => ({ ...LISTING, id, title, slug: `${title.toLowerCase().replace(/\W+/g, "-")}-rt-lhr-2026-00000000${id.slice(-1)}` });
const SEARCH = {
  results: [LISTING, card("a0000000-0000-4000-8000-000000000002", "Family home DHA 6"), card("a0000000-0000-4000-8000-000000000003", "Bungalow Gulberg")].map((listing) => ({ listing })),
  total: 3, next_cursor: null, ranking_version: "e2e", sort: "relevance",
};

const money = (amount, basis = "total") => ({ amount, currency: "PKR", basis, converted: null });
const compared = (listing, over = {}) => ({
  listing, price_on_request: false, price: money(listing.price), price_per_m2: money(Math.round(listing.price / 252.9)), deposit: null,
  service_charge: null, size_m2: 252.9, floor: null, year_built: 2019, parking_spaces: 2, furnishing: "semi_furnished",
  completion: "ready", pets_allowed: null, installments: false, verification: "verified", status: "published", listed_days: 4,
  amenities_only_here: [], match: null, running_costs: null, ...over,
});
const SECOND = { ...card("a0000000-0000-4000-8000-000000000002", "Family home DHA 6"), price: 21000000 };
const COMPARE = {
  currency: "PKR", fx: null, shared_amenities: ["gas"], unavailable: [],
  items: [
    compared(LISTING, { amenities_only_here: ["backup_power"], running_costs: { estimate: true, purchase_costs: money(1500000, "once"), annual_property_tax: money(50000, "year"), annual_service_charge: null, annual_total: money(50000, "year"), notes: ["Estimate for a filer."], label: "x" } }),
    compared(SECOND, { listed_days: 1 }),
  ],
  best: { lowest_price: SECOND.id, lowest_price_per_m2: SECOND.id, largest: null, newest_listing: SECOND.id },
  criteria_echo: null,
};

const send = (res, status, body) => {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(JSON.stringify(body));
};

createServer((req, res) => {
  const path = new URL(req.url ?? "/", "http://x").pathname;
  if (path === "/health") return send(res, 200, { ok: true });
  if (path === "/api/v1/public/listings/search/") return send(res, 200, SEARCH);
  if (path === "/api/v1/public/listings/compare/") return send(res, 200, COMPARE);
  const m = path.match(/^\/api\/v1\/public\/listings\/([^/]+)\/$/);
  const key = m ? decodeURIComponent(m[1]) : "";
  if ([SLUG, LISTING_ID, LISTING.ref_no].includes(key)) return send(res, 200, LISTING);
  return send(res, 404, { detail: "Listing not found.", error_info: { status: 404, code: "not_found", message: "Listing not found." } });
}).listen(PORT, "127.0.0.1");
