import { useAuth } from "@/context/AuthContext";
import { useEffect } from "react";
import { useQuery, useMutation, useQueryClient, keepPreviousData } from "@tanstack/react-query";
import { councilApi } from "../api";
import type { CouncilScoreRequest, CouncilDecisionRequest } from "@/services/council.types";

// ─── Bộ tạo query key ────────────────────────────────────────────────────────────

/** Bộ tạo query key cho cache React Query của hội đồng. */
export const councilKeys = {
  all: ["councils"] as const,
  lists: () => [...councilKeys.all, "list"] as const,
  list: (filters: Record<string, unknown>) => [...councilKeys.lists(), filters] as const,
  myCouncils: (filters: Record<string, unknown>) => [...councilKeys.all, "my-councils", filters] as const,
  detail: (id: string) => [...councilKeys.all, "detail", id] as const,
  innovations: (id: string, filters?: Record<string, unknown>) =>
    [...councilKeys.all, "innovations", id, ...(filters ? [filters] : [])] as const,
  results: (id: string) => [...councilKeys.all, "results", id] as const,
};

// ─── Truy vấn ────────────────────────────────────────────────────────────────────────────

interface UseCouncilsOptions {
  level?: string;
  departmentId?: string;
  roundId?: string;
  status?: string;
  keyword?: string;
  active?: boolean;
  page?: number;
  size?: number;
  enabled?: boolean;
}

/** 2. Danh sách hội đồng có phân trang — GET /api/councils */
export function useCouncils({
  level,
  departmentId,
  roundId,
  status,
  keyword,
  active,
  page = 0,
  size = 10,
  enabled = true,
}: UseCouncilsOptions = {}) {
  const qc = useQueryClient();

  const { data, isLoading, isFetching, isPlaceholderData, isError, error, refetch } = useQuery({
    queryKey: councilKeys.list({ level, departmentId, roundId, status, keyword, active, page, size }),
    queryFn: async () => {
      const res = await councilApi.getAll({ level, departmentId, roundId, status, keyword, active, page, size });
      return res.data.result;
    },
    enabled,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    placeholderData: keepPreviousData,
  });

  useEffect(() => {
    if (data && data.hasNext) {
      qc.prefetchQuery({
        queryKey: councilKeys.list({ level, departmentId, roundId, status, keyword, active, page: page + 1, size }),
        queryFn: async () => {
          const res = await councilApi.getAll({
            level,
            departmentId,
            roundId,
            status,
            keyword,
            active,
            page: page + 1,
            size,
          });
          return res.data.result;
        },
        staleTime: 5 * 60 * 1000,
      });
    }
    if (page > 0) {
      qc.prefetchQuery({
        queryKey: councilKeys.list({ level, departmentId, roundId, status, keyword, active, page: page - 1, size }),
        queryFn: async () => {
          const res = await councilApi.getAll({
            level,
            departmentId,
            roundId,
            status,
            keyword,
            active,
            page: page - 1,
            size,
          });
          return res.data.result;
        },
        staleTime: 5 * 60 * 1000,
      });
    }
  }, [data, page, size, level, departmentId, roundId, status, keyword, active, qc]);

  return {
    councils: data?.content ?? [],
    totalElements: data?.totalElements ?? 0,
    totalPages: data?.totalPages ?? 0,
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

/** 3. Hội đồng của tôi — GET /api/councils/my-councils */
export function useMyCouncils({
  page = 0,
  size = 10,
  enabled = true,
  roundId,
  level,
  keyword,
  status,
}: {
  page?: number;
  size?: number;
  enabled?: boolean;
  roundId?: string;
  level?: string;
  keyword?: string;
  status?: string;
} = {}) {
  const { user } = useAuth();
  const query = useQuery({
    queryKey: councilKeys.myCouncils({ userId: user?.id, page, size, roundId, level, keyword, status }),
    queryFn: async () => (await councilApi.getMyCouncils({ page, size, roundId, level, keyword, status })).data.result,
    enabled: enabled && !!user,
    staleTime: 30000,
  });
  return {
    councils: query.data?.content ?? [],
    totalElements: query.data?.totalElements ?? 0,
    totalPages: query.data?.totalPages ?? 0,
    hasNext: query.data?.hasNext ?? false,
    hasPrevious: query.data?.hasPrevious ?? false,
    ...query,
  };
}

/** Chi tiết một hội đồng — GET /api/councils/{id} */
export function useCouncil(id: string) {
  return useQuery({
    queryKey: councilKeys.detail(id),
    queryFn: async () => {
      const res = await councilApi.getById(id);
      return res.data.result;
    },
    enabled: !!id,
    staleTime: 2 * 60 * 1000,
  });
}

/** Sáng kiến của hội đồng — GET /api/councils/{id}/innovations */
export function useCouncilInnovations(
  councilId: string,
  params?: { page?: number; size?: number; keyword?: string; status?: string },
) {
  return useQuery({
    queryKey: councilKeys.innovations(councilId, params),
    queryFn: async () => {
      const res = await councilApi.getInnovations(councilId, params);
      return res.data.result;
    },
    enabled: !!councilId,
    staleTime: 60 * 1000,
  });
}

/** Kết quả của hội đồng — GET /api/councils/{id}/results */
export function useCouncilResults(councilId: string) {
  return useQuery({
    queryKey: councilKeys.results(councilId),
    queryFn: async () => {
      const res = await councilApi.getResults(councilId);
      return res.data.result;
    },
    enabled: !!councilId,
    staleTime: 60 * 1000,
  });
}

// ─── Thay đổi dữ liệu ────────────────────────────────────────────────────────────────────

/** 4. Gán sáng kiến vào hội đồng — POST /api/councils/{councilId}/innovations/assign */
export function useAssignInnovations(councilId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (innovationIds: string[]) => councilApi.assignInnovations(councilId, { innovationIds }),
    onSuccess: () => {
      qc.invalidateQueries();
    },
  });
}

/** 5. Chấm một sáng kiến trong hội đồng — POST /api/councils/{councilId}/innovations/{innovationId}/scores */
export function useScoreInnovation(councilId: string, innovationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CouncilScoreRequest) => councilApi.scoreInnovation(councilId, innovationId, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: councilKeys.innovations(councilId) });
      qc.invalidateQueries({ queryKey: councilKeys.results(councilId) });
    },
  });
}

/** 6. Đóng hội đồng — POST /api/councils/{councilId}/complete */
export function useCompleteCouncil(councilId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => councilApi.completeCouncil(councilId),
    onSuccess: () => {
      qc.invalidateQueries();
    },
  });
}

/** 7. Chốt kết quả (APPROVED/REJECTED) — POST /api/councils/{councilId}/innovations/{innovationId}/decision */
export function useMakeCouncilDecision(councilId: string, innovationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CouncilDecisionRequest) => councilApi.makeDecision(councilId, innovationId, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: councilKeys.innovations(councilId) });
      qc.invalidateQueries({ queryKey: councilKeys.results(councilId) });
      qc.invalidateQueries({ queryKey: councilKeys.detail(councilId) });
    },
  });
}

/** 8. Thêm thành viên vào hội đồng */
export function useAddCouncilMember(councilId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { userId: string; role: string }) => councilApi.addMember(councilId, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: councilKeys.detail(councilId) });
      qc.invalidateQueries({ queryKey: councilKeys.all });
    },
  });
}

/** 9. Gỡ thành viên khỏi hội đồng */
export function useRemoveCouncilMember(councilId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => councilApi.removeMember(councilId, userId),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: councilKeys.detail(councilId) });
      qc.invalidateQueries({ queryKey: councilKeys.all });
    },
  });
}

/** 10. Lấy chi tiết các phiếu chấm của một sáng kiến trong hội đồng */
export function useCouncilInnovationScores(councilId: string, innovationId: string) {
  return useQuery({
    queryKey: ["council-innovation-scores", councilId, innovationId],
    queryFn: async () => {
      const res = await councilApi.getInnovationScores(councilId, innovationId);
      return res.data.result;
    },
    enabled: !!councilId && !!innovationId,
  });
}
