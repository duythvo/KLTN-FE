import { useQuery } from "@tanstack/react-query";
import { partyCellApi } from "../api";

export const partyCellKeys = ["party-cells"] as const;

export function usePartyCells() {
  return useQuery({
    queryKey: partyCellKeys,
    queryFn: async () => (await partyCellApi.list()).data.result ?? [],
    staleTime: 5 * 60 * 1000,
  });
}
