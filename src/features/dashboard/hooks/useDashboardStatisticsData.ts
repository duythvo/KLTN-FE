import { useQuery } from "@tanstack/react-query";
import { innovationApi } from "@/features/innovations/api";
import type { InnovationStatisticsResult } from "@/services/innovation.types";

// ─── Query key factory ────────────────────────────────────────────────────────

export const dashboardKeys = {
  all: ["dashboard"] as const,
  statistics: () => [...dashboardKeys.all, "statistics"] as const,
};

// ─── Hook ─────────────────────────────────────────────────────────────────────

/**
 * Fetches and caches dashboard statistics via React Query.
 * Connected to GET /api/innovations/statistics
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
    // Refresh every 5 minutes — dashboard data doesn't need real-time updates
    staleTime: 5 * 60 * 1000,
    // Keep previous data visible while re-fetching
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
