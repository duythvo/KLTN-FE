import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { innovationApi } from "../api";
import { innovationKeys } from "./useMyInnovations";

interface UseDepartmentInnovationsOptions {
  page?: number;
  size?: number;
  roundId?: string;
  status?: string;
  keyword?: string;
  enabled?: boolean;
}

export function useDepartmentInnovations({
  page = 0,
  size = 10,
  roundId,
  status,
  keyword,
  enabled = true,
}: UseDepartmentInnovationsOptions = {}) {
  const { data, isLoading, isFetching, isError, error, refetch } = useQuery({
    queryKey: [...innovationKeys.all, "department", { page, size, roundId, status, keyword }],
    queryFn: async () => {
      const res = status?.startsWith("STAGE_")
        ? await innovationApi.getStatisticsRecords({ scope: "FACULTY", stage: status.slice(6), page, size, roundId, keyword })
        : await innovationApi.getDepartmentInnovations({ page, size, roundId, status, keyword });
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
