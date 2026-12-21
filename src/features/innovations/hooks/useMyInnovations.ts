import { useEffect } from "react";
import { useQuery, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { innovationApi } from "../api";

/** Bộ tạo query key cho sáng kiến. */
export const innovationKeys = {
  all: ["innovations"] as const,
  lists: () => [...innovationKeys.all, "list"] as const,
  list: (filters: Record<string, unknown>) => [...innovationKeys.lists(), filters] as const,
  detail: (id: string) => [...innovationKeys.all, "detail", id] as const,
  statistics: () => [...innovationKeys.all, "statistics"] as const,
};

interface UseMyInnovationsOptions {
  page?: number;
  size?: number;
  status?: string;
  keyword?: string;
  roundId?: string;
  /** SCORE / NO_SCORE */
  scoreType?: string;
  enabled?: boolean;
}

/**
 * Lấy sáng kiến của người đang đăng nhập, có phân trang và lọc.
 * Gọi GET /api/innovations
 */
export function useMyInnovations({
  page = 0,
  size = 10,
  status,
  keyword,
  roundId,
  scoreType,
  enabled = true,
}: UseMyInnovationsOptions = {}) {
  const qc = useQueryClient();

  const { data, isLoading, isFetching, isPlaceholderData, isError, error, refetch } = useQuery({
    queryKey: innovationKeys.list({ page, size, status, keyword, roundId, scoreType }),
    queryFn: async () => {
      const res = await innovationApi.getMyInnovations({ page, size, status, keyword, roundId, scoreType });
      return res.data.result;
    },
    enabled,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    placeholderData: keepPreviousData,
  });

  // Tải trước trang kế và trang trước để chuyển trang tức thì
  useEffect(() => {
    if (data && data.hasNext) {
      qc.prefetchQuery({
        queryKey: innovationKeys.list({ page: page + 1, size, status, keyword, roundId, scoreType }),
        queryFn: async () => {
          const res = await innovationApi.getMyInnovations({
            page: page + 1,
            size,
            status,
            keyword,
            roundId,
            scoreType,
          });
          return res.data.result;
        },
        staleTime: 5 * 60 * 1000,
      });
    }
    if (page > 0) {
      qc.prefetchQuery({
        queryKey: innovationKeys.list({ page: page - 1, size, status, keyword, roundId, scoreType }),
        queryFn: async () => {
          const res = await innovationApi.getMyInnovations({
            page: page - 1,
            size,
            status,
            keyword,
            roundId,
            scoreType,
          });
          return res.data.result;
        },
        staleTime: 5 * 60 * 1000,
      });
    }
  }, [data, page, size, status, keyword, roundId, scoreType, qc]);

  return {
    innovations: data?.content ?? [],
    totalElements: data?.totalElements ?? 0,
    totalPages: data?.totalPages ?? 0,
    pageNumber: data?.pageNumber ?? 0,
    hasNext: data?.hasNext ?? false,
    hasPrevious: data?.hasPrevious ?? false,
    isLoading,
    isFetching,
    isPlaceholderData,
    isError,
    error,
    refetch,
  };
}
