import { useQuery } from "@tanstack/react-query";

// ─── Types ────────────────────────────────────────────────────────────────────

/**
 * Shape of dashboard statistics returned from the API.
 * Extend as the backend endpoint is finalised.
 */
export interface DashboardStatistics {
  totalInitiatives: number;
  approved: number;
  pending: number;
  rejected: number;
  /** Monthly breakdown for the current year, index 0 = January */
  monthlyTrend: { month: string; count: number }[];
}

// ─── Query key factory ────────────────────────────────────────────────────────

export const dashboardKeys = {
  all: ["dashboard"] as const,
  statistics: () => [...dashboardKeys.all, "statistics"] as const,
};

// ─── API call (lives in the hook, NOT in the component) ───────────────────────

async function fetchDashboardStatistics(): Promise<DashboardStatistics> {
  // TODO: replace with actual axios call once the backend endpoint exists
  // Example: const { data } = await apiClient.get<ApiResponse<DashboardStatistics>>('/dashboard/statistics');
  // return data.result;

  // Placeholder — remove when wiring real data
  return {
    totalInitiatives: 0,
    approved: 0,
    pending: 0,
    rejected: 0,
    monthlyTrend: [],
  };
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

/**
 * Fetches and caches dashboard statistics via React Query.
 *
 * Usage:
 *   const { data, isLoading, error } = useDashboardStatisticsData();
 */
export function useDashboardStatisticsData() {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: dashboardKeys.statistics(),
    queryFn: fetchDashboardStatistics,
    // Refresh every 5 minutes — dashboard data doesn't need real-time updates
    staleTime: 5 * 60 * 1000,
    // Keep previous data visible while re-fetching (no loading flash on poll)
    placeholderData: (prev) => prev,
  });

  return {
    statistics: data,
    isLoading,
    isError,
    error,
    refetch,
  };
}
