/**
 * Input fixes applied before generation (the snapshot stays exactly as the backend exports it).
 *
 * FBG-093: `DELETE me/preferences/{id}/` declares an extra path parameter `pk` (drf-spectacular
 * renames the URL's `pk` to `{id}`, and the view also lists `pk` explicitly). A path parameter
 * that is not in its path is invalid OpenAPI and stops orval; it is dropped here. Every drop is
 * printed so a new one is noticed.
 */
module.exports = (spec) => {
  for (const [path, item] of Object.entries(spec.paths ?? {})) {
    const inPath = new Set([...path.matchAll(/\{([^}]+)\}/g)].map((m) => m[1]));
    for (const [method, op] of Object.entries(item)) {
      if (!op || typeof op !== "object" || !Array.isArray(op.parameters)) continue;
      op.parameters = op.parameters.filter((p) => {
        const stray = p && p.in === "path" && !inPath.has(p.name);
        if (stray) console.warn(`[openapi/transform] dropped path parameter "${p.name}" from ${method.toUpperCase()} ${path}`);
        return !stray;
      });
    }
  }
  return spec;
};
