import { useQuery } from "@tanstack/react-query";
import { innovationApi } from "@/features/innovations/api";
import type { InnovationStatistics } from "@/services/innovation.types";

// ─── Types ────────────────────────────────────────────────────────────────────

/**
 * Normalised shape of dashboard statistics used by UI components.
 * Built from GET /api/innovations/statistics (Map<status, count>)
 */
export interface DashboardStatistics {
  totalInitiatives: number;
  approved: number;
  pending: number;
  rejected: number;
  /** Raw map from backend for rendering full breakdowns */
  raw: InnovationStatistics;
}

// ─── Query key factory ────────────────────────────────────────────────────────

export const dashboardKeys = {
  all: ["dashboard"] as const,
  statistics: () => [...dashboardKeys.all, "statistics"] as const,
};

// ─── API call ─────────────────────────────────────────────────────────────────

async function fetchDashboardStatistics(): Promise<DashboardStatistics> {
  const { data } = await innovationApi.getStatistics();
  const raw: InnovationStatistics = data.result ?? {};

  // Compute derived totals
  const approved =
    (raw["KHOA_APPROVED"] ?? 0) +
    (raw["TRUONG_APPROVED"] ?? 0) +
    (raw["FINAL_APPROVED"] ?? 0);

  const pending =
    (raw["SUBMITTED"] ?? 0) +
    (raw["PENDING_KHOA_REVIEW"] ?? 0) +
    (raw["KHOA_REVIEWED"] ?? 0) +
    (raw["PENDING_TRUONG_REVIEW"] ?? 0) +
    (raw["TRUONG_REVIEWED"] ?? 0);

  const rejected =
    (raw["KHOA_REJECTED"] ?? 0) + (raw["TRUONG_REJECTED"] ?? 0);

  const totalInitiatives = Object.values(raw).reduce((s, v) => s + v, 0);

  return { totalInitiatives, approved, pending, rejected, raw };
}

// ─── Hook ─────────────────────────────────────────────────────────────────────

/**
 * Fetches and caches dashboard statistics via React Query.
 * Connected to GET /api/innovations/statistics
 *
 * Usage:
 *   const { statistics, isLoading } = useDashboardStatisticsData();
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
