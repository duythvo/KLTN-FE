import { useQuery } from "@tanstack/react-query";
import { innovationApi } from "../api";
import { innovationKeys } from "./useMyInnovations";
import type { ListScope } from "../listStages";

/** Số sáng kiến của từng tab trong danh sách cấp Khoa hoặc cấp Trường. */
export function useStageCounts(scope: ListScope, filters: { roundId?: string; departmentId?: string } = {}) {
  return useQuery({
    queryKey: [...innovationKeys.all, "stage-counts", scope, filters],
    queryFn: async () =>
      (scope === "FACULTY"
        ? await innovationApi.getDepartmentStageCounts({ roundId: filters.roundId })
        : await innovationApi.getSchoolStageCounts(filters)
      ).data.result,
    staleTime: 60 * 1000,
  });
}
