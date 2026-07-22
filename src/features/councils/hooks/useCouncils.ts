import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { councilApi } from "../api";
import type { CouncilCreateRequest, CouncilScoreRequest } from "@/services/council.types";

// ─── Query key factory ────────────────────────────────────────────────────────

export const councilKeys = {
  all: ["councils"] as const,
  lists: () => [...councilKeys.all, "list"] as const,
  list: (filters: Record<string, unknown>) =>
    [...councilKeys.lists(), filters] as const,
  detail: (id: string) => [...councilKeys.all, "detail", id] as const,
  innovations: (id: string, filters?: Record<string, unknown>) =>
    [...councilKeys.all, "innovations", id, ...(filters ? [filters] : [])] as const,
  results: (id: string) => [...councilKeys.all, "results", id] as const,
};

// ─── Queries ──────────────────────────────────────────────────────────────────

interface UseCouncilsOptions {
  level?: string;
  departmentId?: string;
  keyword?: string;
  active?: boolean;
  page?: number;
  size?: number;
  enabled?: boolean;
}

/** Paginated council list — GET /api/councils */
export function useCouncils({
  level,
  departmentId,
  keyword,
  active,
  page = 0,
  size = 10,
  enabled = true,
}: UseCouncilsOptions = {}) {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: councilKeys.list({ level, departmentId, keyword, active, page, size }),
    queryFn: async () => {
      const res = await councilApi.getAll({ level, departmentId, keyword, active, page, size });
      return res.data.result;
    },
    enabled,
    staleTime: 2 * 60 * 1000,
    placeholderData: (prev) => prev,
  });

  return {
    councils: data?.content ?? [],
    totalElements: data?.totalElements ?? 0,
    totalPages: data?.totalPages ?? 0,
    hasNext: data?.hasNext ?? false,
    isLoading,
    isError,
    error,
    refetch,
  };
}

/** Single council detail — GET /api/councils/{id} */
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

/** Council innovations — GET /api/councils/{id}/innovations */
export function useCouncilInnovations(
  councilId: string,
  params?: { page?: number; size?: number; keyword?: string }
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

/** Council results — GET /api/councils/{id}/results */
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

// ─── Mutations ────────────────────────────────────────────────────────────────

/** Create department council — POST /api/councils/department */
export function useCreateDeptCouncil() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CouncilCreateRequest) => councilApi.createDepartment(body),
    onSuccess: () => qc.invalidateQueries({ queryKey: councilKeys.lists() }),
  });
}

/** Create university council — POST /api/councils/university */
export function useCreateUniversityCouncil() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CouncilCreateRequest) => councilApi.createUniversity(body),
    onSuccess: () => qc.invalidateQueries({ queryKey: councilKeys.lists() }),
  });
}

/** Add member to council */
export function useAddCouncilMember(councilId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => councilApi.addMember(councilId, { userId }),
    onSuccess: () => qc.invalidateQueries({ queryKey: councilKeys.detail(councilId) }),
  });
}

/** Remove member from council */
export function useRemoveCouncilMember(councilId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (userId: string) => councilApi.removeMember(councilId, userId),
    onSuccess: () => qc.invalidateQueries({ queryKey: councilKeys.detail(councilId) }),
  });
}

/** Score an innovation in a council */
export function useScoreInnovation(councilId: string, innovationId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: CouncilScoreRequest) =>
      councilApi.scoreInnovation(councilId, innovationId, body),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: councilKeys.innovations(councilId) });
      qc.invalidateQueries({ queryKey: councilKeys.results(councilId) });
    },
  });
}
