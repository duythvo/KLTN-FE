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
}

export function useAllInnovations({
  page = 0,
  size = 10,
  departmentId,
  roundId,
  status,
  keyword,
  enabled = true,
}: UseAllInnovationsOptions = {}) {
  const { data, isLoading, isFetching, isError, error, refetch } = useQuery({
    queryKey: [...innovationKeys.all, "all", { page, size, departmentId, roundId, status, keyword }],
    queryFn: async () => {
      const res = await innovationApi.getAllInnovations({ page, size, departmentId, roundId, status, keyword });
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
