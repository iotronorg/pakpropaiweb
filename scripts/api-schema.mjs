#!/usr/bin/env node
/**
 * Refresh openapi/openapi.yaml from the backend, then run `npm run api:generate`.
 *   npm run api:schema -- ../pakpropai/openapi.yaml        (from `manage.py spectacular --file`)
 *   npm run api:schema -- https://staging.example/api/v1/schema/   (needs OPENAPI_SCHEMA_PUBLIC)
 */
import { copyFileSync, writeFileSync } from "node:fs";

const source = process.argv[2];
const target = "openapi/openapi.yaml";
if (!source) {
  console.error("Usage: npm run api:schema -- <file or URL>");
  process.exit(2);
}
if (/^https?:\/\//.test(source)) {
  const res = await fetch(source, { headers: { Accept: "application/vnd.oai.openapi" } });
  if (!res.ok) {
    console.error(`${source} answered ${res.status}`);
    process.exit(1);
  }
  writeFileSync(target, await res.text());
} else {
  copyFileSync(source, target);
}
console.log(`Updated ${target}. Now run: npm run api:generate`);
