"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { meKey } from "@/lib/api/query-keys";
import type { ApiAvailability } from "./model";

/** The caller's own hours (not per organization: they belong to the agent profile). */
export const availabilityKey = meKey("availability");

export function useAvailability(enabled: boolean) {
  return useQuery<ApiAvailability>({
    queryKey: availabilityKey,
    queryFn: ({ signal }) => api.get<ApiAvailability>("/availability/", { signal }).then((r) => r.data),
    enabled,
    staleTime: 60_000,
  });
}

/** PUT replaces all rules and exceptions; booked viewings are not affected. */
export function useSaveAvailability() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: ApiAvailability) => api.put<ApiAvailability>("/availability/", body).then((r) => r.data),
    onSuccess: (data) => qc.setQueryData(availabilityKey, data),
  });
}
