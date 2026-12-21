import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { innovationApi } from "../api";
import { innovationKeys } from "./useMyInnovations";

interface UseAllInnovationsOptions {
  page?: number;
  size?: number;
  departmentId?: string;
  roundId?: string;
  status?: string;
  keyword?: string;
  enabled?: boolean;
  schoolPending?: boolean;
  /** Tab danh sách cấp Trường (xem listStages.ts); được ưu tiên hơn schoolPending / trạng thái STAGE_. */
  stage?: string;
}

/** Danh sách sáng kiến toàn trường theo tab / bộ lọc. */
export function useAllInnovations({
  page = 0,
  size = 10,
  departmentId,
  roundId,
  status,
  keyword,
  enabled = true,
  schoolPending = false,
  stage,
}: UseAllInnovationsOptions = {}) {
  const { data, isLoading, isFetching, isError, error, refetch } = useQuery({
    queryKey: [
      ...innovationKeys.all,
      "all",
      { page, size, departmentId, roundId, status, keyword, schoolPending, stage },
    ],
    queryFn: async () => {
      const res = stage
        ? await innovationApi.getAllInnovations({ page, size, departmentId, roundId, status, keyword, stage })
        : status?.startsWith("STAGE_")
          ? await innovationApi.getStatisticsRecords({
              scope: "GLOBAL",
              stage: status.slice(6),
              page,
              size,
              departmentId,
              roundId,
              keyword,
            })
          : schoolPending
            ? await innovationApi.getSchoolPending({ page, size, departmentId, roundId, keyword })
            : await innovationApi.getAllInnovations({ page, size, departmentId, roundId, status, keyword });
      return res.data.result;
    },
    enabled,
    staleTime: 5 * 60 * 1000,
    placeholderData: keepPreviousData,
  });

  return {
    innovations: data?.content ?? [],
    totalElements: data?.totalElements ?? 0,
    totalPages: data?.totalPages ?? 0,
    pageNumber: data?.pageNumber ?? 0,
    hasNext: data?.hasNext ?? false,
    hasPrevious: data?.hasPrevious ?? false,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  };
}
