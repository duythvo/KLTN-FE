import { useQuery } from "@tanstack/react-query";
import { innovationApi } from "@/features/innovations/api";
import type { InnovationStatisticsResult } from "@/services/innovation.types";

// ─── Bộ tạo query key ────────────────────────────────────────────────────────────

/** Bộ tạo query key cho số liệu thống kê. */
export const dashboardKeys = {
  all: ["dashboard"] as const,
  statistics: () => [...dashboardKeys.all, "statistics"] as const,
};

// ─── Hook ────────────────────────────────────────────────────────────────────────────────

/**
 * Lấy và cache số liệu thống kê qua React Query.
 * Gọi GET /api/innovations/statistics
 */
export function useDashboardStatisticsData(filters: { scope?: string; roundId?: string; departmentId?: string } = {}) {
  const { data, isLoading, isFetching, isError, error, refetch } = useQuery<InnovationStatisticsResult>({
    queryKey: [...dashboardKeys.statistics(), filters],
    queryFn: async () => {
      const res = await innovationApi.getStatistics(filters);
      return (
        res.data.result ?? {
          totalInnovations: 0,
          submitted: 0,
          waitingKhoa: 0,
          waitingTruong: 0,
          trackingOnly: 0,
          stages: [],
          faculties: [],
          approved: 0,
          pending: 0,
          rejected: 0,
          newPerMonth: [],
          byStatus: [],
        }
      );
    },
    // Làm mới mỗi 5 phút — số liệu thống kê không cần thời gian thực
    staleTime: 5 * 60 * 1000,
    // Giữ dữ liệu cũ trên màn hình trong lúc tải lại
    placeholderData: (prev) => prev,
  });

  return {
    statistics: data,
    isLoading,
    isFetching,
    isError,
    error,
    refetch,
  };
}
