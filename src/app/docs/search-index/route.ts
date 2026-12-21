/** Search index for `/docs` (UX-DOC-002): public manuals only, built once at build time. */
import { buildSearchIndex } from "@/features/docs/manuals";

export const dynamic = "force-static";

export function GET() {
  return Response.json(buildSearchIndex());
}
