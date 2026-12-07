/**
 * FE-PROP-001: listing schema v2. Backend T-1070g-2 drops the v1 aliases, so
 * no frontend code may read or write them (FRONTEND_MASTER_SPECIFICATION §10.5,
 * FRONTEND_QA_STRATEGY "no listing v1 fields").
 *
 * Other APIs that happen to use the same names (PropertyAudit, the copilot
 * inventory card) are allowed on lines marked `listing-v1-ok: <reason>`.
 */
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { categoryLabel, defaultSizeUnit, listingSize } from "@/lib/listings";

const SRC = join(__dirname, "..");
const GENERATED = join(SRC, "lib", "api", "generated");
const V1 = /\b(area_marla|area_unit|area_sqm|property_type)\b/;

function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    // `lib/api/generated` mirrors the backend schema, which still lists the deprecated aliases (FE-FOUND-012);
    // code that reads them from the generated types is still caught where it reads them.
    if (statSync(path).isDirectory()) return name === "__tests__" || path === GENERATED ? [] : sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) ? [path] : [];
  });
}

describe("listing v1 aliases", () => {
  it("appear nowhere in src/ except on lines marked listing-v1-ok", () => {
    const offenders: string[] = [];
    for (const file of sourceFiles(SRC)) {
      readFileSync(file, "utf8")
        .split("\n")
        .forEach((line, i) => {
          if (V1.test(line) && !line.includes("listing-v1-ok")) offenders.push(`${relative(SRC, file)}:${i + 1}: ${line.trim()}`);
        });
    }
    expect(offenders).toEqual([]);
  });
});

describe("listing helpers", () => {
  it("shows size exactly as listed, else canonical m², else a dash", () => {
    expect(listingSize({ size_value: "5.00", size_unit: "marla", size_m2: "126.4645" })).toBe("5 marla");
    expect(listingSize({ size_value: 1200, size_unit: "sqft", size_m2: null })).toBe("1,200 sq ft");
    expect(listingSize({ size_value: null, size_unit: null, size_m2: "126.4645" })).toBe("126.5 m²");
    expect(listingSize({ size_value: null, size_unit: null, size_m2: null })).toBe("—");
  });

  it("labels categories and subtypes", () => {
    expect(categoryLabel("land")).toBe("Land / plot");
    expect(categoryLabel("residential", "town_house")).toBe("Residential · town house");
    expect(categoryLabel(null)).toBe("—");
  });

  it("defaults the size unit by market", () => {
    expect(defaultSizeUnit("PK")).toBe("marla");
    expect(defaultSizeUnit("ae")).toBe("sqft");
  });
});
