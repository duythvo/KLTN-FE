import { useQuery } from "@tanstack/react-query";
import { duplicateCheckApi } from "./api";

/** Mức trùng của các sáng kiến trên một trang danh sách (1 request). */
export function useDuplicateLevels(ids: string[]) {
  return useQuery({
    queryKey: ["duplicate-levels", ids],
    queryFn: () => duplicateCheckApi.levels(ids),
    enabled: ids.length > 0,
    staleTime: 60_000,
  }).data ?? {};
}
