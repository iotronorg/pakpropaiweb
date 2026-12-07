#!/usr/bin/env node
/**
 * FE-FOUND-012 drift check: generate the client from openapi/openapi.yaml into a temporary folder
 * and compare it with src/lib/api/generated. Exit 1 when they differ (someone edited generated
 * code, or changed the snapshot without running `npm run api:generate`).
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative } from "node:path";

const committed = "src/lib/api/generated";
const tmp = mkdtempSync(join(tmpdir(), "orval-check-"));
const fresh = join(tmp, "generated");

function files(dir) {
  const out = new Map();
  (function walk(d) {
    for (const name of readdirSync(d)) {
      const p = join(d, name);
      if (statSync(p).isDirectory()) walk(p);
      // The mutator import is relative to the output folder; compare without it.
      else out.set(relative(dir, p), readFileSync(p, "utf8").replace(/from ['"][./]*(?:[^'"]*\/)?generated-client['"]/g, "from 'generated-client'"));
    }
  })(dir);
  return out;
}

try {
  execFileSync("npx", ["orval", "--config", "orval.config.ts"], { env: { ...process.env, ORVAL_OUT: fresh }, stdio: ["ignore", "ignore", "inherit"] });
  const a = files(committed);
  const b = files(fresh);
  const problems = [];
  for (const [f, text] of b) if (!a.has(f)) problems.push(`missing: ${f}`); else if (a.get(f) !== text) problems.push(`changed: ${f}`);
  for (const f of a.keys()) if (!b.has(f)) problems.push(`extra: ${f}`);
  if (problems.length) {
    console.error(`API client is out of date with openapi/openapi.yaml (${problems.length} files). Run \`npm run api:generate\`.`);
    for (const p of problems.slice(0, 20)) console.error(`  ${p}`);
    process.exitCode = 1;
  } else {
    console.log(`API client matches openapi/openapi.yaml (${a.size} files).`);
  }
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
