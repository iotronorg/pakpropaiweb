import type { ApiError } from "@/lib/api/errors";

/**
 * Backend session 51 (FBG-146): publishing refusals carry a code per field in `error_info.field_codes`. The licence
 * ones are said in the reader's language (`listings.lifecycle.licenceCode.*`); null: show the backend's sentence.
 */
const LICENCE_CODES = ["licence.permit_required", "licence.agent_required", "licence.agency_required", "licence.agent_format", "licence.org_format", "licence.permit_format"];

export function licenceCodeKey(error: ApiError, field: string): string | null {
  const code = error.fieldCodes[field];
  return code && LICENCE_CODES.includes(code) ? `licenceCode.${code.slice("licence.".length)}` : null;
}
